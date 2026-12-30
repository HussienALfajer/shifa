// What the patient is asked and what they said (slice B-02-03; spec B-02a criteria 7, 13–16), apart from
// React: a treatment by itself, or one of several for its place, of which one is taken.
import type { Schemas } from '@shifa/api-client-ts';
import { groupsIn } from '@shifa/dental-plans';
import type { Plan, PlanItem } from './draft.ts';

type Answer = Schemas['PlanItemAnswer'];
/** One treatment, or the ways for one place. */
export type Group = readonly PlanItem[];

/** What an answer can still be about, by phase, in the plan's order. */
export function askedPhases(plan: Plan): { name: string | null; at: number; groups: Group[] }[] {
  const items = plan.items.filter((i) => i.allowed.includes('answer'));
  return plan.phases
    .map(({ name }, at) => ({ name, at, groups: groupsIn(items, at) }))
    .filter((p) => p.groups.length > 0);
}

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
/** Whether any of it is not what is recorded already. */
export const saysAnything = (groups: readonly Group[], answers: readonly Answer[]): boolean => {
  const states = new Map(groups.flat().map((i) => [i.id, i.state]));
  return answers.some(({ id, answer }) => {
    const state = states.get(id);
    return answer === 'yes'
      ? state !== 'accepted'
      : answer === 'no'
        ? state !== 'declined'
        : state !== 'offered';
  });
};
