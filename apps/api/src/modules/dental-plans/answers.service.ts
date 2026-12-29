// What the patient says of an offer at the clinic (spec B-02a criteria 7, 10–13, 24; slice B-02-02):
// yes, no or not yet, for each treatment named, signed on the tablet or said and confirmed by the
// member who heard it. An answer is of the latest offer and of what the member saw: another answer
// that came first, or a treatment taken off, refuses it. Accepted prices hold from here on.
import { randomUUID } from 'node:crypto';
import { HttpException, Inject, Injectable } from '@nestjs/common';
import type { AnswerPlanRequest, PlanAnswered } from '@shifa/contracts';
import { type DentalAnswerName, dentalAnswer, dentalAnswerItem, type Tx } from '@shifa/db';
import { isOver } from '@shifa/dental-plans';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { holdCurrencies } from '../billing/index.ts';
import {
  type ClinicalWho,
  heldCommand,
  mayRead,
  plansViewRow,
  writeView,
} from '../clinical/index.ts';
import { StoredFiles } from '../files/index.ts';
import { type ClinicalChart, isMinor, MemberLimit } from '../patients/index.ts';
import { planMember, planToAnswer } from './plan-access.ts';
import { conflict, invalid } from './plan-checks.ts';
import { reconciled } from './plan-lines.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { deskPlan, planOne } from './plan-views.ts';
import { PlanWrites } from './plan-writes.ts';
import { changeItems, changePlan, type KeptItem } from './plans-store.ts';
import { isSigned, signatureImage } from './signature-image.ts';

/** Of one member: a desk asks one patient at a time. */
const ANSWERS_PER_MINUTE = 30;

interface Request {
  readonly who: ClinicalWho;
  readonly id: string;
  readonly body: AnswerPlanRequest;
  readonly requestId: string;
  readonly hash: string;
}

/** What each treatment is answered now: as asked, and a no to the other choices of a yes. */
function answersNow(
  now: PlanNow,
  said: AnswerPlanRequest['items'],
): Map<KeptItem, DentalAnswerName> {
  const items = now.kept.items.filter((i) => i.droppedAt === null);
  const answers = new Map<KeptItem, DentalAnswerName>();
  const done: string[] = [];
  said.forEach(({ id, answer }, i) => {
    const item = items.find((k) => k.id === id);
    if (!item) {
      const path = `body.items.${String(i)}.id`;
      throw new RequestValidationError([{ path, code: 'invalid_value' }]);
    }
    if (item.cancelledAt !== null) throw new ApiError(409, 'stale');
    if (item.doneOn !== null) done.push(id);
    answers.set(item, answer);
  });
  const others = [...answers].flatMap(([item, answer]) =>
    answer === 'yes' && item.terms.choiceId !== null
      ? items.filter((o) => o !== item && o.terms.choiceId === item.terms.choiceId)
      : [],
  );
  if (others.some((o) => answers.get(o) === 'yes')) throw invalid('body.items', 'one_of_choice');
  const left = others.filter((o) => o.cancelledAt === null);
  done.push(...left.filter((o) => o.doneOn !== null).map((o) => o.id));
  if (done.length > 0) throw conflict('item_done', { itemIds: [...new Set(done)] });
  const { today, lines } = now;
  for (const [{ id, validUntil }, answer] of answers) {
    if (isOver({ validUntil, today })) throw new ApiError(409, 'offer_expired');
    const gone = lines.some((l) => l.id === id && l.state === 'impossible');
    // One accepted before, whose tooth was extracted since, is not accepted again.
    if (answer === 'yes' && gone) throw new ApiError(409, 'stale');
  }
  for (const other of left) answers.set(other, 'no');
  return answers;
}

@Injectable()
export class AnswersService {
  readonly #limit: MemberLimit;

  constructor(
    @Inject(PlanWrites) private readonly writes: PlanWrites,
    @Inject(StoredFiles) private readonly files: StoredFiles,
  ) {
    this.#limit = new MemberLimit({ max: ANSWERS_PER_MINUTE, windowMs: 60_000 }, writes.clock);
  }

  async answer(
    who: ClinicalWho,
    id: string,
    body: AnswerPlanRequest,
    requestId: string,
  ): Promise<PlanAnswered> {
    if (!this.#limit.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const said = { ...body, commandId: null };
    const asked = { who, id, body, requestId, hash: this.writes.hashOf(['answer', id, said]) };
    const { tenants } = this.writes;
    const repeat = () => tenants.run(who.scope, (tx) => this.#repeated(tx, asked));
    const before = await repeat();
    if (before) return before;
    const { signature } = body;
    if (signature === null) {
      const made = await tenants.run(who.scope, (tx) => this.#answerIn(tx, asked, null));
      return made ?? this.#sure(await repeat());
    }
    if (!isSigned(signature)) throw invalid('body.signature', 'signature_short');
    // Drawing and storing it costs more than all the rest: not for a plan that will not take it.
    const meanwhile = await tenants.run(who.scope, async (tx) => {
      if (await heldCommand(tx, who.scope.tenantId, body.commandId)) return true;
      await this.#asked(tx, asked);
      return false;
    });
    if (meanwhile) return this.#sure(await repeat());
    const bytes = await signatureImage(signature);
    const done: { made?: PlanAnswered | null; refused?: HttpException } = {};
    // The file is written first and belongs to the answer from its transaction on: a refused answer
    // leaves neither.
    await this.files.keepSignature(
      who.scope,
      { bytes, createdBy: who.scope.userId },
      async (tx, fileId) => {
        try {
          done.made = await this.#answerIn(tx, asked, fileId);
          return done.made !== null;
        } catch (err) {
          if (!(err instanceof HttpException)) throw err;
          done.refused = err;
          return false;
        }
      },
    );
    if (done.refused) throw done.refused;
    return done.made ?? this.#sure(await repeat());
  }

  /** The same command that came at the same moment was first: it is there now. */
  #sure(answer: PlanAnswered | null): PlanAnswered {
    if (!answer) throw new Error('an answer neither made nor found');
    return answer;
  }

  /** The plan as it is now, for a command answered before; null when it was not. */
  async #repeated(tx: Tx, asked: Request): Promise<PlanAnswered | null> {
    const { who, id, body, requestId, hash } = asked;
    const command = await heldCommand(tx, who.scope.tenantId, body.commandId);
    if (!command) return null;
    const { chart } = await planToAnswer(tx, who, id);
    this.writes.assertSame(who, command, hash, id);
    await writeView(tx, who, plansViewRow(who, chart.id, requestId, id));
    const all = await ChartPlans.read(tx, this.writes.clock, chart);
    return this.#view(tx, who, chart, all.of(id));
  }

  /** The plan held, if it is still what the member saw. */
  async #asked(tx: Tx, { who, id, body }: Request) {
    const { row, chart } = await planToAnswer(tx, who, id);
    if (row.stoppedAt !== null) throw new ApiError(409, 'plan_stopped');
    const all = await ChartPlans.read(tx, this.writes.clock, chart);
    const now = all.of(id);
    const { offer } = now.kept;
    // One never offered is the dentist's alone (criterion 22).
    if (!offer) throw new ApiError(404, 'not_found');
    if (offer.number !== body.offerNumber) throw new ApiError(409, 'offer_changed');
    if (row.answersVersion !== body.answersVersion) throw new ApiError(409, 'stale');
    return { all, now, offer };
  }

  /** Null, and nothing written, when the command is answered already. */
  async #answerIn(tx: Tx, asked: Request, fileId: string | null): Promise<PlanAnswered | null> {
    const { who, id, body, requestId, hash } = asked;
    const { tenantId, userId } = who.scope;
    const at = this.writes.clock.now();
    if (await heldCommand(tx, tenantId, body.commandId)) return null;
    const { all, now, offer } = await this.#asked(tx, asked);
    const { chart } = all;
    const { row, items, draft } = now.kept;
    const { guardian, how } = body;
    if (guardian === null && isMinor(chart, now.today)) {
      throw invalid('body.guardian', 'guardian_needed');
    }
    const answers = answersNow(now, body.items);
    const taken = await holdCurrencies(tx, tenantId, row.branchId);
    const off = [...answers].some(
      ([i, answer]) => answer === 'yes' && i.answer !== 'yes' && !taken.has(i.terms.currency),
    );
    if (off) throw new ApiError(409, 'currency_off');
    const answersVersion = row.answersVersion + 1;
    const answerId = randomUUID();
    await tx.insert(dentalAnswer).values({
      ...{ tenantId, id: answerId, planId: id, offerId: offer.id, answersVersion, how },
      ...{ recordedBy: userId, recordedAt: at, signatureFileId: fileId },
      guardianName: guardian?.name ?? null,
      guardianRelation: guardian?.relation ?? null,
    });
    await tx.insert(dentalAnswerItem).values(
      [...answers].map(([{ id: itemId, offerItemId }, answer]) => ({
        ...{ tenantId, answerId, planId: id, itemId, offerItemId, answer },
      })),
    );
    for (const [item, answer] of answers) {
      if (item.answer !== answer) await changeItems(tx, id, [item.id], { answer });
    }
    const after = items.map((i) => ({ ...i, answer: answers.get(i) ?? i.answer }));
    await changePlan(tx, row, at, { draft: reconciled(draft, items, after) }, { answers: true });
    const then = await all.again(id);
    // A treatment refused long ago may be taken back while another plan has its tooth.
    const back = [...answers].filter(([i, answer]) => i.answer === 'no' && answer !== 'no');
    const held = all.heldElsewhere(
      back.flatMap(([i]) => i.terms.recordIds),
      id,
    );
    if (held.length > 0) {
      // Which plan is of who reads the notes: it may be a draft (criterion 22).
      throw conflict('record_held', mayRead(who, row.branchId) ? { held } : {});
    }
    await this.writes.keep(tx, who, body.commandId, id, hash);
    const count = (of: DentalAnswerName) => [...answers.values()].filter((a) => a === of).length;
    await this.writes.audit({ tx, who, at, requestId, chart }, id, {
      event: 'dental.plan_answered',
      data: {
        ...{ version: row.version + 1, answersVersion, offer: offer.version, how },
        ...{ yes: count('yes'), no: count('no'), open: count('open'), guardian: guardian !== null },
      },
    });
    return this.#view(tx, who, chart, then);
  }

  /** The whole plan for who reads the notes in its branch, else what reception reads. */
  async #view(tx: Tx, who: ClinicalWho, chart: ClinicalChart, now: PlanNow): Promise<PlanAnswered> {
    const member = await planMember(tx, who, this.writes.clock.now());
    return mayRead(who, now.kept.row.branchId)
      ? { plan: await planOne(tx, member, chart, now), desk: null }
      : { plan: null, desk: await deskPlan(tx, member, now) };
  }
}
