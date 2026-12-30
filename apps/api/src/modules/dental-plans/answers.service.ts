// What the patient says of an offer at the clinic (spec B-02a criteria 7, 10–13, 24; slice B-02-02):
// yes, no or not yet, for each treatment named, signed on the tablet or said and confirmed by the
// member who heard it. An answer is of the latest offer and of what the member saw: another answer
// that came first, or a treatment taken off, refuses it. Accepted prices hold from here on.
import { HttpException, Inject, Injectable } from '@nestjs/common';
import type { AnswerPlanRequest, PlanAnswered } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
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
import { answersNow, countsOf, writeAnswer } from './plan-answering.ts';
import { conflict, invalid } from './plan-checks.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { deskPlan, planOne } from './plan-views.ts';
import { PlanWrites } from './plan-writes.ts';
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
    const { row } = now.kept;
    const { guardian, how } = body;
    if (guardian === null && isMinor(chart, now.today)) {
      throw invalid('body.guardian', 'guardian_needed');
    }
    const answers = answersNow(now, body.items);
    const { answersVersion, held } = await writeAnswer(tx, all, now, answers, {
      ...{ at, how, guardian, recordedBy: userId, signatureFileId: fileId },
    });
    const then = await all.again(id);
    if (held.length > 0) {
      // Which plan is of who reads the notes: it may be a draft (criterion 22).
      throw conflict('record_held', mayRead(who, row.branchId) ? { held } : {});
    }
    await this.writes.keep(tx, who, body.commandId, id, hash);
    await this.writes.audit({ tx, who, at, requestId, chart }, id, {
      event: 'dental.plan_answered',
      data: {
        ...{ version: row.version + 1, answersVersion, offer: offer.version, how },
        ...{ ...countsOf(answers), guardian: guardian !== null },
      },
    });
    return this.#view(tx, who, chart, then);
  }

  /** The whole plan for who reads the notes in its branch, else what reception reads. */
  async #view(tx: Tx, who: ClinicalWho, chart: ClinicalChart, now: PlanNow): Promise<PlanAnswered> {
    const member = await planMember(tx, who, this.writes.clock.now());
    return mayRead(who, now.kept.row.branchId)
      ? { plan: await planOne(tx, member, chart, now), desk: null }
      : { plan: null, desk: await deskPlan(tx, member, chart, now) };
  }
}
