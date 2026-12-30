// «ردود جديدة من التطبيق» (spec B-02a criteria 20, 25; slice B-02-04): what patients answered from the app
// and no member followed up yet, one entry for each plan with the last word on each treatment. One that
// took back a treatment whose appointment stands comes first, the nearest appointment first.
import type { AnswerPlanRequest } from '@shifa/contracts';
import {
  type DentalAnswerName,
  dentalAnswer,
  dentalAnswerItem,
  dentalAppAnswer,
  dentalPlan,
  dentalPlanItem,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { bookingsOf, type Standing } from './plan-bookings.ts';

/** Of these charts, those the member sees. */
export type Visible = (patientIds: readonly string[]) => Promise<ReadonlySet<string>>;

export interface WaitingAnswer {
  /** Of the latest answer, which following up closes with those before it. */
  readonly id: string;
  readonly at: Date;
  readonly planId: string;
  readonly patientId: string;
  readonly branchId: string;
  readonly guardian: AnswerPlanRequest['guardian'];
  /** The last word on each treatment it is of. */
  readonly said: ReadonlyMap<string, DentalAnswerName>;
  readonly takesBack: Standing | null;
  /** The treatment `takesBack` is booked for. */
  readonly takenBackId: string | null;
}

const inOrder = (a: WaitingAnswer, b: WaitingAnswer): number => {
  if (a.takesBack && b.takesBack) return a.takesBack.startsAt.localeCompare(b.takesBack.startsAt);
  if (a.takesBack || b.takesBack) return a.takesBack ? -1 : 1;
  return a.at.getTime() - b.at.getTime() || (a.id < b.id ? -1 : 1);
};

/** Of the patients the member sees, in the order of the list. */
export async function waitingAnswers(
  tx: Tx,
  branchIds: readonly string[],
  visible: Visible,
): Promise<WaitingAnswer[]> {
  if (branchIds.length === 0) return [];
  const { patientId, branchId } = dentalPlan;
  const { itemId, answer: word } = dentalAnswerItem;
  const { planId: ofPlan, answersVersion } = dentalAnswer;
  // The last word on each treatment, however often it changed, with its answer in one read: following
  // it up meanwhile takes both or neither.
  const rows = await tx
    .selectDistinctOn([ofPlan, itemId], { answer: dentalAnswer, patientId, branchId, itemId, word })
    .from(dentalAppAnswer)
    .innerJoin(dentalAnswer, eq(dentalAnswer.id, dentalAppAnswer.answerId))
    .innerJoin(dentalAnswerItem, eq(dentalAnswerItem.answerId, dentalAppAnswer.answerId))
    .innerJoin(dentalPlan, eq(dentalPlan.id, dentalAppAnswer.planId))
    .where(and(isNull(dentalAppAnswer.handledAt), inArray(branchId, [...branchIds])))
    .orderBy(ofPlan, itemId, desc(answersVersion));
  const seen = await visible(rows.map((r) => r.patientId));
  const theirs = rows.filter((r) => seen.has(r.patientId));
  if (theirs.length === 0) return [];
  const plans = Map.groupBy(theirs, (r) => r.answer.planId);
  const planIds = [...plans.keys()];
  const bookings = await bookingsOf(tx, planIds);
  // Said yes to at the clinic since: its appointment is wanted.
  const accepted = new Set(
    (
      await tx
        .select({ id: dentalPlanItem.id })
        .from(dentalPlanItem)
        .where(and(inArray(dentalPlanItem.planId, planIds), eq(dentalPlanItem.answer, 'yes')))
    ).map((i) => i.id),
  );
  return [...plans.values()]
    .flatMap((of) => {
      const last = of.reduce((a, b) => (a.answer.answersVersion > b.answer.answersVersion ? a : b));
      const words = new Map(of.map((r) => [r.itemId, r.word]));
      const [back] = [...words]
        .flatMap(([itemId, said]) => {
          const standing = bookings.get(itemId)?.appointment;
          return said === 'yes' || accepted.has(itemId) || !standing ? [] : [{ itemId, standing }];
        })
        .toSorted((a, b) => a.standing.startsAt.localeCompare(b.standing.startsAt));
      const { id, recordedAt: at, planId, guardianName: name, guardianRelation } = last.answer;
      return [
        {
          ...{ id, at, planId, patientId: last.patientId, branchId: last.branchId, said: words },
          guardian:
            name === null || guardianRelation === null
              ? null
              : { name, relation: guardianRelation },
          takesBack: back?.standing ?? null,
          takenBackId: back?.itemId ?? null,
        },
      ];
    })
    .toSorted(inOrder);
}
