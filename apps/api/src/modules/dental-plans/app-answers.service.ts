// What the patient says of a plan from the app (spec B-02a criteria 17 to 19; slice B-02-04), in the
// clinic, once the app's side has said whose paper it is and that they may answer it. Of the offer
// that was sent, while it is the latest and stands; the clinic's own answer that came first refuses
// it. Nothing is charged, booked or cancelled by it. A refusal carries the plan as it is now.
import { Inject, Injectable } from '@nestjs/common';
import type {
  AnswerPaperRequest,
  AnswerPlanRequest,
  ErrorCode,
  PaperAnswered,
  PlanCopy,
} from '@shifa/contracts';
import {
  type DentalAnswerName,
  dentalAnswer,
  dentalAnswerItem,
  dentalAppAnswer,
  type Tx,
} from '@shifa/db';
import { and, count, eq, gt, inArray, sql } from 'drizzle-orm';
import { NO_PERSON } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { auditVisit, findRelease, type ReleaseRow, shownOffers } from '../clinical/index.ts';
import { chartOfPatient, signsFrom } from '../patients/index.ts';
import { holdPlan } from './plan-access.ts';
import { type Answers, answersNow, countsOf, writeAnswer } from './plan-answering.ts';
import { bookingsOf, type Standing } from './plan-bookings.ts';
import { conflict } from './plan-checks.ts';
import { copiedPlan, planCopy } from './plan-copy.ts';
import { ChartPlans } from './plan-state.ts';
import { PlanWrites } from './plan-writes.ts';

/** The paper is read again with these: the plan is not what the patient saw. */
const WITH_COPY: ReadonlySet<ErrorCode> = new Set([
  'stale',
  'offer_changed',
  'newer_not_sent',
  'offer_expired',
  'plan_stopped',
  'item_done',
  'item_charged',
]);

/** Ids alone: whose account, for whom of it, from which phone. */
export interface AppAnswerer {
  readonly accountId: string;
  readonly personId: string;
  readonly sessionId: string;
}
export interface AppAnswering {
  readonly tenantId: string;
  readonly requestId: string;
  readonly planId: string;
  readonly by: AppAnswerer;
  readonly guardian: AnswerPlanRequest['guardian'];
  readonly body: AnswerPaperRequest;
  /** Throws unless this chart's file is still open to them; holds it so. */
  readonly assertOpen: (tx: Tx, patientId: string) => Promise<void>;
  /** Every answer and refusal that shows the plan is a reading of it, kept with it. */
  readonly read: (tx: Tx, release: ReleaseRow) => Promise<void>;
}
type Run = <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>;

/** Whether each of these stands as it was said; «not yet» is a word too, the first time. */
async function isSaid(tx: Tx, planId: string, answers: Answers): Promise<boolean> {
  if ([...answers].some(([item, answer]) => item.answer !== answer)) return false;
  const terms = [...answers.keys()].map((i) => i.offerItemId);
  const { offerItemId } = dentalAnswerItem;
  const said = await tx
    .selectDistinct({ offerItemId })
    .from(dentalAnswerItem)
    .innerJoin(dentalAnswer, eq(dentalAnswer.id, dentalAnswerItem.answerId))
    .where(and(eq(dentalAnswer.planId, planId), inArray(offerItemId, terms)));
  return said.length === terms.length;
}

/** Of one plan in a day: far more than a family changes its mind, far less than a script could send. */
const ANSWERS_PER_DAY = 50;
const DAY_MS = 86_400_000;

/** The plan is held: two at once are counted one after the other. */
async function assertNotTooMany(tx: Tx, planId: string, now: Date): Promise<void> {
  const [row] = await tx
    .select({ n: count() })
    .from(dentalAnswer)
    .where(
      and(
        eq(dentalAnswer.planId, planId),
        eq(dentalAnswer.how, 'app'),
        gt(dentalAnswer.recordedAt, new Date(now.getTime() - DAY_MS)),
      ),
    );
  if ((row?.n ?? 0) >= ANSWERS_PER_DAY) throw new ApiError(429, 'rate_limited');
}

@Injectable()
export class AppAnswers {
  constructor(@Inject(PlanWrites) private readonly writes: PlanWrites) {}

  /** `run` opens a transaction in the clinic, as the patient. */
  async answer(run: Run, asked: AppAnswering): Promise<PaperAnswered> {
    try {
      return await run((tx) => this.#answerIn(tx, asked));
    } catch (err) {
      if (!(err instanceof ApiError) || !WITH_COPY.has(err.code)) throw err;
      const planCopy = await run(async (tx) => {
        const { all, sent, release } = await this.#open(tx, asked);
        await asked.read(tx, release);
        return this.#copied(tx, all, asked.planId, sent);
      });
      err.figures = { ...err.figures, planCopy };
      throw err;
    }
  }

  /** The plan held, still shown to them. */
  async #open(tx: Tx, { planId, assertOpen }: AppAnswering) {
    const { patientId } = await holdPlan(tx, planId);
    const release = await findRelease(tx, { planId });
    if (release?.state !== 'shown') throw new ApiError(410, 'withdrawn');
    await assertOpen(tx, patientId);
    const sent = (await shownOffers(tx, [release])).get(release.id) ?? [];
    return { all: await this.#plans(tx, patientId), sent, release };
  }

  async #answerIn(tx: Tx, asked: AppAnswering): Promise<PaperAnswered> {
    const { tenantId, requestId, planId, by, guardian, body } = asked;
    const { commandId, offerNumber, answersVersion: seen, items } = body;
    const { accountId } = by;
    const hash = this.writes.hashOf(['app_answer', planId, { ...body, commandId: null }]);
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${accountId}), hashtext(${commandId}))`,
    );
    const { all, sent, release } = await this.#open(tx, asked);
    await asked.read(tx, release);
    const { chart } = all;
    const [before] = await tx
      .select()
      .from(dentalAppAnswer)
      .where(
        and(eq(dentalAppAnswer.accountId, accountId), eq(dentalAppAnswer.commandId, commandId)),
      );
    if (before) {
      if (before.body !== hash) throw new ApiError(409, 'command_id_taken');
      const { itemId, answer } = dentalAnswerItem;
      const said = await tx
        .select({ itemId, answer })
        .from(dentalAnswerItem)
        .where(eq(dentalAnswerItem.answerId, before.answerId));
      return this.#answered(tx, asked, chart.id, sent, said);
    }
    const now = all.of(planId);
    const { row, offer } = now.kept;
    if (row.stoppedAt !== null || chart.state !== 'active') throw new ApiError(409, 'plan_stopped');
    const copied = await copiedPlan(tx, all, planId, sent, null);
    if (copied.offer.number !== offerNumber) throw new ApiError(409, 'offer_changed');
    if (offer?.id !== copied.offer.id) throw new ApiError(409, 'newer_not_sent');
    if (row.answersVersion !== seen) throw new ApiError(409, 'stale');
    if (guardian === null && now.today < signsFrom(chart))
      throw new ApiError(403, 'guardian_needed');
    const answers = answersNow(now, items);
    const said = [...answers].map(([{ id: itemId }, answer]) => ({ itemId, answer }));
    // Said already: nothing to keep, nor for the clinic to follow up.
    if (await isSaid(tx, planId, answers)) {
      return this.#answered(tx, asked, chart.id, sent, said);
    }
    const at = this.writes.clock.now();
    await assertNotTooMany(tx, planId, at);
    const { answerId, answersVersion, held } = await writeAnswer(tx, all, now, answers, {
      ...{ at, how: 'app', guardian, recordedBy: NO_PERSON, signatureFileId: null },
    });
    // The clinic has to look at it: which plan has the tooth is not the patient's to sort out.
    if (held.length > 0) throw conflict('record_held', {});
    const lock = body.lockProven === true ? 'proven' : 'off';
    await tx.insert(dentalAppAnswer).values({
      ...{ tenantId, answerId, planId, commandId, body: hash, lock, ...by },
    });
    await auditVisit(tx, { tenantId, userId: null, requestId }, 'dental.plan_answered', planId, {
      ...{ patientId: chart.id, actor: 'patient', ...by, lock },
      ...{ version: row.version + 1, answersVersion, offer: offer.version, how: 'app' },
      ...{ ...countsOf(answers), guardian: guardian !== null },
    });
    return this.#answered(tx, asked, chart.id, sent, said);
  }

  /** The plan as it is now, and the appointments that stand for what `said` took back. */
  async #answered(
    tx: Tx,
    { planId }: AppAnswering,
    patientId: string,
    sent: readonly string[],
    said: readonly { itemId: string; answer: DentalAnswerName }[],
  ): Promise<PaperAnswered> {
    const plan = await this.#copied(tx, await this.#plans(tx, patientId), planId, sent);
    const bookings = await bookingsOf(tx, [planId]);
    const kept = new Map<string, { appointment: Standing; itemIds: string[] }>();
    for (const { itemId: id, answer: of } of said) {
      const appointment = of === 'yes' ? null : (bookings.get(id)?.appointment ?? null);
      if (!appointment) continue;
      const one = kept.get(appointment.id) ?? { appointment, itemIds: [] };
      one.itemIds.push(id);
      kept.set(appointment.id, one);
    }
    const stillBooked = [...kept.values()].toSorted((a, b) =>
      a.appointment.startsAt.localeCompare(b.appointment.startsAt),
    );
    return { plan, stillBooked };
  }

  /** For who may answer it: whoever may not was refused before. */
  async #copied(
    tx: Tx,
    all: ChartPlans,
    planId: string,
    sent: readonly string[],
  ): Promise<PlanCopy> {
    return planCopy(tx, all, await copiedPlan(tx, all, planId, sent, null));
  }

  async #plans(tx: Tx, patientId: string): Promise<ChartPlans> {
    const chart = await chartOfPatient(tx, patientId);
    if (!chart) throw new Error('a plan without its chart');
    return ChartPlans.read(tx, this.writes.clock, chart);
  }
}
