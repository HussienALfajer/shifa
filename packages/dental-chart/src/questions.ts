// What two merged charts of one patient say of a tooth (spec B-01a, Edge cases; slice B-01-03). The
// question is computed from the events and the merges each time, never kept: a tooth has one while
// something stands there from both sides since before the merge, of one kind, and no answer in force
// was given on it.
import { type Held, isOf, recordsOf, type Subject, type ToothEvent, versionKey } from './events.ts';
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
const isAcross = ({ kept, other }: Merge, a: Held, b: Held) =>
  (kept.has(a.visitId) && other.has(b.visitId)) || (other.has(a.visitId) && kept.has(b.visitId));

/** A dentist's answer in force, and what its command did to the records. */
interface Answer {
  readonly record: Held;
  /** The place of its command's first event. */
  readonly from: number;
  /** What it dropped, and what it wrote on at all. */
  readonly dropped: ReadonlySet<string>;
  readonly touched: ReadonlySet<string>;
}
/** What answers say of the records of a mouth. */
interface Answers {
  /** The last answer about every one of these records since `before`; undefined: none. */
  readonly on: (records: readonly Held[], before: number) => Answer | undefined;
  /** Whether the dentist let it stand: it did before the answer, and was not dropped. */
  readonly isKeptBy: (answer: Answer, record: Held) => boolean;
}
function answersIn(mouth: Mouth, order: Order): Answers {
  const all = standing(mouth.settlements).map((record): Answer => {
    const by = record.events[0]?.commandId;
    const own = mouth.events.filter((e) => e.commandId === by);
    return {
      record,
      from: order.get(own[0]?.id ?? '') ?? Infinity,
      touched: new Set(own.map((e) => e.recordId)),
      dropped: new Set(
        own.flatMap((e) => (e.kind === 'ended' && e.end.byRecordId === null ? [e.recordId] : [])),
      ),
    };
  });
  const stood = ({ from }: Answer, r: Held) => {
    const before = r.events.filter((e) => (order.get(e.id) ?? Infinity) < from);
    return recordsOf(before).some((then) => then.ended === null);
  };
  /** In two charts when it was given: one of them was merged only later. */
  const isApart = ({ record }: Answer, r: Held) =>
    mouth.merges.some((merge) => {
      const last = order.get(merge.last) ?? -1;
      return isAcross(merge, record, r) && [record, r].every((x) => addedAt(order, x) <= last);
    });
  const isAbout = (answer: Answer, r: Held) =>
    versionKey(answer.record) === versionKey(r) &&
    !isApart(answer, r) &&
    (answer.touched.has(r.id) || stood(answer, r));
  return {
    on: (records, before) =>
      all.findLast((a) => a.from > before && records.every((r) => isAbout(a, r))),
    isKeptBy: (answer, r) => !answer.dropped.has(r.id) && stood(answer, r),
  };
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
  readonly merge: Merge;
  readonly tooth: number;
  readonly same: boolean;
  readonly records: readonly Held[];
}
function askedBy(mouth: Mouth, merge: Merge, order: Order, answers: Answers): Asked[] {
  const sides = sidesOf(mouth, merge, order);
  const before = order.get(merge.last) ?? -1;
  const placeOf = (r: Held) => `${String(versionKey(r))} ${String(kindOf(r))}`;
  const theirs = Map.groupBy(sides.other, placeOf);
  const both = [...Map.groupBy(sides.kept, placeOf)].flatMap(([place, ours]): Asked[] => {
    const [first] = ours;
    const others = theirs.get(place);
    if (!first || !others || kindOf(first) === null) return [];
    const same = said(ours) === said(others);
    return [{ merge, tooth: versionKey(first), same, records: [...ours, ...others] }];
  });
  const now = conflicts(mouth.records, mouth.teeth);
  const made = [...madeBy(mouth, sides)].filter((key) => {
    const problem = now.get(key);
    return problem !== undefined && problem.reason !== 'already_recorded';
  });
  const outOfPlace = [...sides.kept, ...sides.other]
    .filter((r) => made.some((key) => key.startsWith(`${r.id}:`)))
    .map((r) => ({ merge, tooth: versionKey(r), same: false, records: [r] }));
  return [...both, ...outOfPlace].filter((a) => !answers.on(a.records, before));
}
const ALL_ASKED = new WeakMap<Mouth, readonly Asked[]>();
/** Kept for the mouth: one command about it asks once for each merged chart. */
function allAsked(mouth: Mouth, order: Order): readonly Asked[] {
  const known = ALL_ASKED.get(mouth);
  if (known) return known;
  const answers = answersIn(mouth, order);
  const asked = mouth.merges.flatMap((merge) => askedBy(mouth, merge, order, answers));
  ALL_ASKED.set(mouth, asked);
  return asked;
}
/** One chart is the visits that no merge tells apart; what came after a merge is the kept one's. */
const chartOf = (mouth: Mouth) => (r: Held) =>
  mouth.merges
    .map((m) => (m.other.has(r.visitId) ? 'b' : 'a'))
    .toReversed()
    .join('');

const ASKED = new WeakMap<Mouth, readonly Question[]>();
/** The teeth on which merged charts both have something, in the order of their numbers. */
export function questionsOf(mouth: Mouth): readonly Question[] {
  if (mouth.merges.length === 0) return [];
  // A request asks one mouth many times.
  const known = ASKED.get(mouth) ?? questionsIn(mouth);
  ASKED.set(mouth, known);
  return known;
}
function questionsIn(mouth: Mouth): Question[] {
  const order = orderIn(mouth);
  return [...Map.groupBy(allAsked(mouth, order), (a) => a.tooth)]
    .toSorted(([a], [b]) => a - b)
    .map(([tooth, asked]) => {
      const records = [...new Set(asked.flatMap((a) => a.records))];
      const charts = [...Map.groupBy(records, chartOf(mouth))].toSorted(([a], [b]) =>
        a < b ? -1 : 1,
      );
      return {
        tooth,
        same: asked.every((a) => a.same),
        charts: charts.map(([, own]) => own.map((r) => r.id)),
      };
    });
}

/**
 * With what a chart said of the kind of teeth goes what its side of the merge had said before, else
 * that would count again; but nothing that is kept, nor what the chart of a kept one said before it.
 */
export function saidBefore(mouth: Mouth, dropped: Held, keep: ReadonlySet<string>): Held[] {
  const order = orderIn(mouth);
  const saidAt = (r: Held) => order.get(r.said?.id ?? '') ?? -1;
  const chart = chartOf(mouth);
  const all = standing(mouth.dentitions);
  const kept = all.filter((k) => keep.has(k.id));
  const isUnder = (d: Held) => kept.some((k) => chart(k) === chart(d) && saidAt(d) < saidAt(k));
  const sides = allAsked(mouth, order)
    .filter((a) => a.records.includes(dropped))
    .map(({ merge }) => ({
      visits: merge.kept.has(dropped.visitId) ? merge.kept : merge.other,
      before: order.get(merge.last) ?? -1,
    }));
  return all.filter(
    (d) =>
      saidAt(d) < saidAt(dropped) &&
      !keep.has(d.id) &&
      !isUnder(d) &&
      sides.some((side) => side.visits.has(d.visitId) && addedAt(order, d) <= side.before),
  );
}

/**
 * Whether a record given back stays beside one that came from the other chart: no dentist answered
 * about the two yet, or the answer kept it, whatever else that answer let stand or gave back.
 */
export function apartIn(mouth: Mouth): (given: Held, other: Held) => boolean {
  if (mouth.merges.length === 0) return () => false;
  const order = orderIn(mouth);
  const answers = answersIn(mouth, order);
  return (given, other) =>
    mouth.merges.some((merge) => {
      const before = order.get(merge.last) ?? -1;
      const isOld = [given, other].every((r) => addedAt(order, r) <= before);
      if (!isOld || !isAcross(merge, given, other)) return false;
      const answer = answers.on([given, other], before);
      return !answer || answers.isKeptBy(answer, given);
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
