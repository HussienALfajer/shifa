// What two merged charts of one patient say of a tooth (spec B-01a, Edge cases; slice B-01-03). The
// question is computed from the events and the merges each time, never kept: a tooth has one while
// something stands there from both sides since before the merge, of one kind, and no answer in force
// came after it.
import { type Held, isOf, type Subject, type ToothEvent, versionKey } from './events.ts';
import { type Merge, type Mouth, mouthOf, standing } from './mouth.ts';
import { conflicts } from './refuse.ts';

export interface Question {
  /** `0`: the kind of teeth, and dentures. */
  readonly tooth: number;
  /** What stands of what is asked about, by the chart it came from, the kept one's first. */
  readonly charts: readonly (readonly string[])[];
  /** The charts say the same: nothing to ask, though one of the two may go. */
  readonly same: boolean;
}

/** What is compared with one another; null: said side by side without a question. */
function kindOf(record: Held): string | null {
  if (record.subject !== 'tooth') return record.subject;
  const { item } = (record as Held<'tooth'>).values;
  if (record.tooth !== null) return record.beside ? 'beside' : 'tooth';
  return item === 'scaling' ? null : `${item} ${String(record.area)}`;
}
/** What a record says, whichever bridge it is of. */
function saying({ values }: Held): string {
  const all = Object.entries({ ...values, groupId: null }).map(
    ([key, value]): [string, unknown] => [key, Array.isArray(value) ? value.toSorted() : value],
  );
  return JSON.stringify(all.toSorted(([a], [b]) => (a < b ? -1 : 1)));
}
const said = (all: readonly Held[]) => [...new Set(all.map(saying))].toSorted().join('\n');

/** All that stands, whatever it is of. */
export const standingIn = (mouth: Mouth): Held[] =>
  standing<Subject, ToothEvent>([
    ...mouth.records,
    ...mouth.notes,
    ...mouth.diagnoses,
    ...mouth.dentitions,
  ]);

type Order = ReadonlyMap<string, number>;
const orderIn = (mouth: Mouth): Order => new Map(mouth.events.map((e, i) => [e.id, i]));
const addedAt = (order: Order, record: Held) => order.get(record.events[0]?.id ?? '') ?? Infinity;

interface Sides {
  readonly kept: readonly Held[];
  readonly other: readonly Held[];
}
/** What stands from each side of a merge since before it. */
function sidesOf(mouth: Mouth, merge: Merge, order: Order): Sides {
  const before = order.get(merge.last) ?? -1;
  const old = standingIn(mouth).filter((r) => addedAt(order, r) <= before);
  // Of the kind of teeth the last that each said counts.
  const saidAt = (r: Held) => order.get(r.said?.id ?? '') ?? -1;
  const last = (all: Held[]) => {
    const teeth = all.filter(isOf('dentition')).toSorted((a, b) => saidAt(a) - saidAt(b));
    return all.filter((r) => r.subject !== 'dentition' || r === teeth.at(-1));
  };
  return {
    kept: last(old.filter((r) => merge.kept.has(r.visitId))),
    other: last(old.filter((r) => merge.other.has(r.visitId))),
  };
}
/** The teeth a dentist answered about since the merge. */
function answeredSince(mouth: Mouth, merge: Merge, order: Order): Set<number> {
  const before = order.get(merge.last) ?? -1;
  const since = standing(mouth.settlements).filter((s) => addedAt(order, s) > before);
  return new Set(since.map(versionKey));
}

/** What could not be if these records were all there is: the keys of `conflicts`. */
function problemsAmong(mouth: Mouth, records: readonly Held[]): Set<string> {
  const ids = new Set(records.map((r) => r.id));
  const { records: own, teeth } = mouthOf(
    mouth.events.filter((e) => ids.has(e.recordId)),
    mouth.age,
  );
  return new Set(conflicts(own, teeth).keys());
}
/** What each side could hold alone and they cannot together. */
function madeBy(mouth: Mouth, { kept, other }: Sides): Set<string> {
  if (kept.length === 0 || other.length === 0) return new Set();
  const [mine, theirs] = [problemsAmong(mouth, kept), problemsAmong(mouth, other)];
  const all = problemsAmong(mouth, [...kept, ...other]);
  return new Set([...all].filter((key) => !mine.has(key) && !theirs.has(key)));
}
/** The conflicts the merges made, as `conflicts` names them: no write is refused for those. */
export function mergeProblems(mouth: Mouth): Set<string> {
  if (mouth.merges.length === 0) return new Set();
  const order = orderIn(mouth);
  return new Set(mouth.merges.flatMap((m) => [...madeBy(mouth, sidesOf(mouth, m, order))]));
}

interface Asked {
  readonly tooth: number;
  readonly same: boolean;
  readonly records: readonly Held[];
}
function askedBy(mouth: Mouth, merge: Merge, order: Order): Asked[] {
  const sides = sidesOf(mouth, merge, order);
  const answered = answeredSince(mouth, merge, order);
  const placeOf = (r: Held) => `${String(versionKey(r))} ${String(kindOf(r))}`;
  const theirs = Map.groupBy(sides.other, placeOf);
  const both = [...Map.groupBy(sides.kept, placeOf)].flatMap(([place, ours]): Asked[] => {
    const [first] = ours;
    const others = theirs.get(place);
    if (!first || !others || kindOf(first) === null) return [];
    const same = said(ours) === said(others);
    return [{ tooth: versionKey(first), same, records: [...ours, ...others] }];
  });
  const now = conflicts(mouth.records, mouth.teeth);
  const made = [...madeBy(mouth, sides)].filter((key) => {
    const problem = now.get(key);
    return problem !== undefined && problem.reason !== 'already_recorded';
  });
  const outOfPlace = [...sides.kept, ...sides.other]
    .filter((r) => made.some((key) => key.startsWith(`${r.id}:`)))
    .map((r) => ({ tooth: versionKey(r), same: false, records: [r] }));
  return [...both, ...outOfPlace].filter((a) => !answered.has(a.tooth));
}

/** The teeth on which merged charts both have something, in the order of their numbers. */
export function questionsOf(mouth: Mouth): Question[] {
  if (mouth.merges.length === 0) return [];
  const order = orderIn(mouth);
  // One chart is the visits that no merge tells apart.
  const chartOf = (r: Held) =>
    mouth.merges
      .map((m) => (m.kept.has(r.visitId) ? 'a' : 'b'))
      .toReversed()
      .join('');
  const all = mouth.merges.flatMap((merge) => askedBy(mouth, merge, order));
  return [...Map.groupBy(all, (a) => a.tooth)]
    .toSorted(([a], [b]) => a - b)
    .map(([tooth, asked]) => {
      const records = [...new Set(asked.flatMap((a) => a.records))];
      const charts = [...Map.groupBy(records, chartOf)].toSorted(([a], [b]) => (a < b ? -1 : 1));
      return {
        tooth,
        same: asked.every((a) => a.same),
        charts: charts.map(([, own]) => own.map((r) => r.id)),
      };
    });
}

/**
 * Whether two records came from two charts and no dentist answered yet: neither ended the other, and
 * neither does when it is given back.
 */
export function apartIn(mouth: Mouth): (a: Held, b: Held) => boolean {
  if (mouth.merges.length === 0) return () => false;
  const order = orderIn(mouth);
  const all = mouth.merges.map((merge) => ({
    merge,
    before: order.get(merge.last) ?? -1,
    answered: answeredSince(mouth, merge, order),
  }));
  return (a, b) =>
    all.some(({ merge: { kept, other }, before, answered }) => {
      const across =
        (kept.has(a.visitId) && other.has(b.visitId)) ||
        (other.has(a.visitId) && kept.has(b.visitId));
      const old = [a, b].every((r) => addedAt(order, r) <= before);
      return across && old && !answered.has(versionKey(a));
    });
}

/** Whether a merge brought the other chart's events to a tooth after this one of its own. */
export function isMergedSince(mouth: Mouth, tooth: number, event: ToothEvent): boolean {
  if (mouth.merges.length === 0) return false;
  const order = orderIn(mouth);
  const at = order.get(event.id) ?? -1;
  return mouth.merges.some((merge) => {
    const before = order.get(merge.last) ?? -1;
    if (at > before) return false;
    const other = merge.kept.has(event.visitId) ? merge.other : merge.kept;
    return mouth.events
      .slice(0, before + 1)
      .some((e) => versionKey(e) === tooth && other.has(e.visitId));
  });
}
