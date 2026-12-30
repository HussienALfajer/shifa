// What the patient is asked and what they said (slice B-02-03; spec B-02a criteria 7, 13–16), apart from
// React: a treatment by itself, or one of several for its place, of which one is taken.
import type { Schemas } from '@shifa/api-client-ts';
import type { AnyItem, DeskPlan, Plan } from './draft.ts';

type Answer = Schemas['PlanItemAnswer'];
/** One treatment, or the ways for one place. */
export type Group = readonly AnyItem[];

/** An offer as the patient is asked about it, with the dentist or at reception. */
export interface Asked {
  readonly id: string;
  readonly offerNumber: string;
  readonly answersVersion: number;
  readonly validUntil: string;
  readonly phases: readonly { readonly name: string | null }[];
  /** What an answer can still be about. */
  readonly items: readonly AnyItem[];
  /**
   * Reception is not told which treatment was offered earlier, and may have a last day behind it: what
   * was said of it before is not said again, or the whole answer would be refused.
   */
  readonly isDesk: boolean;
}
export const askedOf = (plan: Plan, offer: NonNullable<Plan['offer']>): Asked => ({
  ...{ id: plan.id, offerNumber: offer.number, answersVersion: plan.answersVersion },
  ...{ validUntil: offer.validUntil, phases: plan.phases, isDesk: false },
  items: plan.items.filter((i) => i.allowed.includes('answer')),
});
const ANSWERED: readonly AnyItem['state'][] = ['offered', 'accepted', 'declined'];
export const askedAtDesk = (plan: DeskPlan): Asked => {
  // One that was done or is on an invoice settled its place: no other way of it can be taken now.
  const settled = new Set(
    plan.items.flatMap((i) => (i.charged || i.state === 'done' ? (i.choice?.groupId ?? []) : [])),
  );
  return {
    ...{ id: plan.id, offerNumber: plan.offerNumber, answersVersion: plan.answersVersion },
    ...{ validUntil: plan.validUntil, phases: plan.phases, isDesk: true },
    items: plan.items.filter(
      (i) => ANSWERED.includes(i.state) && !i.charged && !settled.has(i.choice?.groupId ?? ''),
    ),
  };
};

export const takenIn = (groups: readonly Group[]): string[] =>
  groups.flatMap((g) => g.filter((i) => i.state === 'accepted').map((i) => i.id));
/** Of several ways the recommended one: what «قبل الخطة كلها» takes. */
export const wholeOf = (groups: readonly Group[]): string[] =>
  groups.flatMap((g) => {
    const one = g.find((i) => i.choice?.recommended) ?? g[0];
    return one ? [one.id] : [];
  });
const isTaken = (group: Group, taken: readonly string[]) => group.some((i) => taken.includes(i.id));
/** Not taken, and not refused before: what is asked about at the end. */
export const leftOf = (groups: readonly Group[], taken: readonly string[]): Group[] =>
  groups.filter((g) => !isTaken(g, taken) && g.some((i) => i.state !== 'declined'));

/** One answer for each treatment that has one now; what was refused before stays so by itself. */
export function answersOf(
  groups: readonly Group[],
  taken: readonly string[],
  /** What was not taken: refused, or still thought about. */
  refuses: boolean,
): Answer[] {
  return groups.flatMap((g) =>
    g.flatMap((i): Answer[] => {
      if (taken.includes(i.id)) return [{ id: i.id, answer: 'yes' }];
      if (isTaken(g, taken)) return i.state === 'declined' ? [] : [{ id: i.id, answer: 'no' }];
      if (i.state === 'declined') return [];
      return [{ id: i.id, answer: refuses ? 'no' : 'open' }];
    }),
  );
}
/** What of it is not recorded already. */
export const newIn = (groups: readonly Group[], answers: readonly Answer[]): Answer[] => {
  const states = new Map(groups.flat().map((i) => [i.id, i.state]));
  return answers.filter(({ id, answer }) => {
    const state = states.get(id);
    return answer === 'yes'
      ? state !== 'accepted'
      : answer === 'no'
        ? state !== 'declined'
        : state !== 'offered';
  });
};
