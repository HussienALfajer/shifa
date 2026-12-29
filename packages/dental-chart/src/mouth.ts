// A mouth made of its events, and the questions asked of it. `mouthOf` is the mouth now; `mouthOn`
// (./day.ts) the same on an earlier day.
import {
  type Held,
  isOf,
  type Place,
  recordsOf,
  type Subject,
  type ToothEvent,
  type ToothValues,
  versionsOf,
} from './events.ts';
import {
  type Dentition,
  dentitionOf,
  isMilk,
  isTooth,
  MILK_TEETH,
  sharesPlace,
  startingTeeth,
  type Teeth,
} from './teeth.ts';

/**
 * Another chart of the patient that was merged into this one: the visits that had written on the
 * teeth of each, and the last event of either before it.
 */
export interface Merge {
  readonly kept: ReadonlySet<string>;
  readonly other: ReadonlySet<string>;
  readonly last: string;
}
export type ToothHeld<E extends ToothEvent = ToothEvent> = Held<'tooth', E>;

export interface Mouth<E extends ToothEvent = ToothEvent> {
  /** The teeth that stand now. */
  readonly teeth: Teeth;
  /** Whether the dentist said so, or the age. */
  readonly teethBy: 'age' | 'dentist';
  /** All of them, the ended ones too, in the order they were added. */
  readonly records: readonly ToothHeld<E>[];
  readonly notes: readonly Held<'note', E>[];
  readonly diagnoses: readonly Held<'diagnosis', E>[];
  readonly dentitions: readonly Held<'dentition', E>[];
  readonly settlements: readonly Held<'settled', E>[];
  /** The oldest first. */
  readonly merges: readonly Merge[];
  /** Events by tooth; `0`: the whole mouth. */
  readonly versions: ReadonlyMap<number, number>;
  readonly events: readonly E[];
  /** The patient's age in whole years; null: not known. */
  readonly age: number | null;
}

export const standing = <S extends Subject, E extends ToothEvent>(
  records: readonly Held<S, E>[],
): Held<S, E>[] => records.filter((r) => r.ended === null);

export const isPlanned = (values: Pick<ToothValues, 'status'>) => values.status === 'planned';
export const isBridge = (values: Pick<ToothValues, 'item'>) => values.item === 'bridge';

export const samePlace = (a: Place, b: Place) =>
  a.tooth === b.tooth && a.beside === b.beside && a.area === b.area;

/** What stands on a place. */
export const on = (records: readonly ToothHeld[], place: Place): ToothHeld[] =>
  records.filter((r) => r.ended === null && samePlace(r, place));

export const unitsWith = (records: readonly ToothHeld[], record: ToothHeld): ToothHeld[] =>
  record.values.groupId === null
    ? [record]
    : records.filter((r) => r.values.groupId === record.values.groupId);
/** The units of a bridge, by its id or by one unit's; else the record alone. */
export const groupOf = (records: readonly ToothHeld[], id: string): ToothHeld[] => {
  const one = records.find((r) => r.id === id || r.values.groupId === id);
  return one ? unitsWith(records, one) : [];
};

/** Neither in the mouth nor hidden: extracted, or not there. */
export const isGone = (at: readonly ToothHeld[]) =>
  at.some(
    ({ values }) =>
      values.item === 'missing' || (values.item === 'extracted' && !isPlanned(values)),
  );

/** What is on a milk tooth keeps its place: the tooth, or once it is lost what its gap waits for. */
const holdsPlace = (at: readonly ToothHeld[]) =>
  !isGone(at) || at.some(({ values: v }) => isPlanned(v) || v.item === 'space_maintainer');

/** By the age, but a tooth with something standing on it keeps its place until the dentist speaks. */
function teethByAge(records: readonly ToothHeld[], age: number | null): Teeth {
  const held = new Map<number, ToothHeld[]>();
  for (const r of standing(records)) {
    if (r.tooth !== null) held.set(r.tooth, [...(held.get(r.tooth) ?? []), r]);
  }
  const started = startingTeeth(dentitionOf(age));
  const permanent = [...held.keys()].filter((n) => isTooth(n) && !isMilk(n));
  const kept = [...held].flatMap(([n, at]) => (isMilk(n) && holdsPlace(at) ? [n] : []));
  let { dentition } = started;
  if (permanent.length > 0 && dentition === 'primary') dentition = 'mixed';
  if (permanent.some((n) => n % 10 === 8)) dentition = 'permanent';
  if (dentition === 'primary') return started;
  const milk = started.dentition === 'primary' ? MILK_TEETH : started.milkTeeth;
  const through = new Set(permanent.map(sharesPlace));
  return {
    dentition,
    milkTeeth: MILK_TEETH.filter((n) => (milk.includes(n) || kept.includes(n)) && !through.has(n)),
  };
}

/** The mouth its events make; `events` in the order they were written. */
export function mouthOf<E extends ToothEvent>(
  events: readonly E[],
  age: number | null,
  merges: readonly Merge[] = [],
): Mouth<E> {
  const all = recordsOf(events);
  const records = all.filter(isOf('tooth'));
  const dentitions = all.filter(isOf('dentition'));
  const orderOf = new Map(events.map((e, i) => [e.id, i]));
  const place = (r: Held<'dentition', E>) => orderOf.get(r.said?.id ?? '') ?? -1;
  const said = standing(dentitions)
    .toSorted((a, b) => place(a) - place(b))
    .at(-1);
  return {
    teeth: said ? said.values : teethByAge(records, age),
    teethBy: said ? 'dentist' : 'age',
    records,
    notes: all.filter(isOf('note')),
    diagnoses: all.filter(isOf('diagnosis')),
    dentitions,
    settlements: all.filter(isOf('settled')),
    merges,
    versions: versionsOf(events),
    events,
    age,
  };
}

/** The teeth as a member of another kind of dentition would have them. */
export const teethAs = (dentition: Dentition, milkTeeth: readonly number[]): Teeth => ({
  dentition,
  milkTeeth: dentition === 'primary' ? [] : MILK_TEETH.filter((n) => milkTeeth.includes(n)),
});
