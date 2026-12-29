// Which part of a mouth is shown (spec B-01b criterion 1), and its marks once everything planned is
// done (criterion 8): the explanation shows the mouth now and after.
import type { Item } from './items.ts';
import { type Marks, type MouthMarks, NO_MARKS } from './marks.ts';
import { isPlanned, standing, type ToothHeld } from './mouth.ts';
import type { Surface } from './teeth.ts';

export const SHOWN = ['all', 'existing', 'planned', 'here'] as const;
export type Shown = (typeof SHOWN)[number];

/** What gives a tooth its shape, or its place none: without it a plan would stand on an untouched tooth. */
const SHAPES: readonly Item[] = [
  'crown',
  'steel_crown',
  'bridge',
  'implant',
  'missing',
  'extracted',
];
const GAPS: readonly Item[] = ['missing', 'extracted'];
const SHOWS: Readonly<Record<Shown, (r: ToothHeld) => boolean>> = {
  all: () => true,
  existing: ({ values }) => !isPlanned(values),
  planned: ({ values }) => isPlanned(values) || SHAPES.includes(values.item),
  here: ({ values: v }) =>
    v.status === 'done_here' ||
    v.status === 'here_before' ||
    (!isPlanned(v) && GAPS.includes(v.item)),
};
/** Of the records that stand, those the filter shows. */
export const shownOf = <R extends ToothHeld>(records: readonly R[], shown: Shown): R[] =>
  (standing(records) as R[]).filter(SHOWS[shown]);

const without = (all: readonly Surface[], gone: readonly Surface[]) =>
  all.filter((s) => !gone.includes(s));

function treated(m: Marks): Marks {
  const bridge = m.bridge === null ? null : ('existing' as const);
  const hung = { pontic: m.pontic, bridge };
  if (m.implantPlan) {
    return { ...NO_MARKS, ...hung, implant: true, crown: m.crownPlan || bridge !== null };
  }
  if (m.out) return { ...NO_MARKS, ...hung, crown: bridge !== null, gone: 'extracted' };
  const covered = m.crownPlan;
  return {
    ...m,
    ...hung,
    fill: covered ? [] : [...m.fill, ...without(m.planFill, m.fill)],
    caries: covered ? [] : without(m.caries, m.planFill),
    planFill: [],
    crown: m.crown || m.crownPlan,
    crownPlan: false,
    canal: m.canal || m.canalPlan,
    canalPlan: false,
  };
}
/** The same mouth with nothing planned left: all of it is done. */
export const treatedMarks = (marks: MouthMarks): MouthMarks =>
  Object.fromEntries(Object.entries(marks).map(([n, m]) => [n, treated(m)]));
