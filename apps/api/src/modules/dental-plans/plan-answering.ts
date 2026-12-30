// What an answer to an offer does, whoever gives it: at the clinic (B-02-02) or from the patient's app
// (B-02-04). Which treatments it is of, with a no to the other choices of a yes, and its rows; accepted
// prices hold from here on. Who may answer, and that the offer is still what they saw, is asked before.
import { randomUUID } from 'node:crypto';
import type { AnswerPlanRequest, HeldRecord } from '@shifa/contracts';
import {
  type DentalAnswerName,
  type DentalAnswerWay,
  dentalAnswer,
  dentalAnswerItem,
  type Tx,
} from '@shifa/db';
import { isOver } from '@shifa/dental-plans';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { holdCurrencies } from '../billing/index.ts';
import { conflict, invalid } from './plan-checks.ts';
import { reconciled } from './plan-lines.ts';
import type { ChartPlans, PlanNow } from './plan-state.ts';
import { changeItems, changePlan, type KeptItem } from './plans-store.ts';

export type Answers = Map<KeptItem, DentalAnswerName>;

/** What each treatment is answered now: as asked, and a no to the other choices of a yes. */
export function answersNow(now: PlanNow, said: AnswerPlanRequest['items']): Answers {
  const items = now.kept.items.filter((i) => i.droppedAt === null);
  const answers = new Map() as Answers;
  const done: string[] = [];
  /** Agreed in installments, or done once and on an invoice still (B-02-07). */
  const charged: string[] = [];
  said.forEach(({ id, answer }, i) => {
    const item = items.find((k) => k.id === id);
    if (!item) {
      const path = `body.items.${String(i)}.id`;
      throw new RequestValidationError([{ path, code: 'invalid_value' }]);
    }
    if (item.cancelledAt !== null) throw new ApiError(409, 'stale');
    if (item.doneOn !== null) done.push(id);
    // One that is on an invoice may be sent with the others as it stands: nothing is said of it.
    else if (item.charged && answer === item.answer) return;
    else if (item.charged) charged.push(id);
    answers.set(item, answer);
  });
  if (answers.size === 0) throw conflict('item_charged', { itemIds: said.map((s) => s.id) });
  const others = [...answers].flatMap(([item, answer]) =>
    answer === 'yes' && item.terms.choiceId !== null
      ? items.filter((o) => o !== item && o.terms.choiceId === item.terms.choiceId)
      : [],
  );
  if (others.some((o) => answers.get(o) === 'yes')) throw invalid('body.items', 'one_of_choice');
  const left = others.filter((o) => o.cancelledAt === null);
  done.push(...left.filter((o) => o.doneOn !== null).map((o) => o.id));
  if (done.length > 0) throw conflict('item_done', { itemIds: [...new Set(done)] });
  charged.push(...left.filter((o) => o.charged !== null).map((o) => o.id));
  if (charged.length > 0) throw conflict('item_charged', { itemIds: [...new Set(charged)] });
  const { today, lines } = now;
  for (const [{ id, validUntil, answer: before }, answer] of answers) {
    if (isOver({ validUntil, today })) throw new ApiError(409, 'offer_expired');
    // Its tooth was extracted, or other work carried it out: a no, or a yes taken back, is all that
    // is left to say of it.
    const gone = lines.some((l) => l.id === id && l.isOver);
    const waits = answer === 'yes' || (answer === 'open' && before === 'no');
    if (gone && waits) throw new ApiError(409, 'stale');
  }
  for (const other of left) answers.set(other, 'no');
  return answers;
}

export interface AnswerBy {
  readonly at: Date;
  readonly how: DentalAnswerWay;
  readonly guardian: AnswerPlanRequest['guardian'];
  readonly recordedBy: string;
  readonly signatureFileId: string | null;
}
export interface AnswerWritten {
  readonly answerId: string;
  readonly answersVersion: number;
  /** What another plan has by now of a treatment that was refused and is taken back: refuse it. */
  readonly held: HeldRecord[];
}

/** 409 `currency_off` for a yes in a currency its branch no longer takes. The plan is held. */
export async function writeAnswer(
  tx: Tx,
  all: ChartPlans,
  now: PlanNow,
  answers: Answers,
  { at, how, guardian, recordedBy, signatureFileId }: AnswerBy,
): Promise<AnswerWritten> {
  const { row, items, draft, offer } = now.kept;
  const { tenantId, id: planId } = row;
  if (!offer) throw new Error('an answer to a plan that was never offered');
  const taken = await holdCurrencies(tx, tenantId, row.branchId);
  const off = [...answers].some(
    ([i, answer]) => answer === 'yes' && i.answer !== 'yes' && !taken.has(i.terms.currency),
  );
  if (off) throw new ApiError(409, 'currency_off');
  const answersVersion = row.answersVersion + 1;
  const answerId = randomUUID();
  await tx.insert(dentalAnswer).values({
    ...{ tenantId, id: answerId, planId, offerId: offer.id, answersVersion, how },
    ...{ recordedBy, recordedAt: at, signatureFileId },
    guardianName: guardian?.name ?? null,
    guardianRelation: guardian?.relation ?? null,
  });
  await tx.insert(dentalAnswerItem).values(
    [...answers].map(([{ id: itemId, offerItemId }, answer]) => ({
      ...{ tenantId, answerId, planId, itemId, offerItemId, answer },
    })),
  );
  for (const [item, answer] of answers) {
    if (item.answer !== answer) await changeItems(tx, planId, [item.id], { answer });
  }
  const after = items.map((i) => ({ ...i, answer: answers.get(i) ?? i.answer }));
  await changePlan(tx, row, at, { draft: reconciled(draft, items, after) }, { answers: true });
  // A treatment refused long ago may be taken back while another plan has its tooth.
  const back = [...answers].filter(([i, answer]) => i.answer === 'no' && answer !== 'no');
  const held = all.heldElsewhere(
    back.flatMap(([i]) => i.terms.recordIds),
    planId,
  );
  return { answerId, answersVersion, held };
}

/** How many treatments it accepted, refused and left open, for its audit row. */
export function countsOf(answers: Answers): Record<DentalAnswerName, number> {
  const count = (of: DentalAnswerName) => [...answers.values()].filter((a) => a === of).length;
  return { yes: count('yes'), no: count('no'), open: count('open') };
}
