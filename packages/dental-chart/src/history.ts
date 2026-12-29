// What happened over time (spec B-01b criteria 2 and 3): the history of one tooth, the days that
// have something, and why an old day looks bare. On an old day it is asked of that day's mouth
// (`mouthOn`), so nothing that came later is told.

import { mouthOn } from './day.ts';
import {
  type DiagnosisValues,
  type Held,
  inForce,
  isValue,
  isWaiting,
  left,
  type NoteValues,
  type ToothEvent,
  type ToothValues,
} from './events.ts';
import type { Item } from './items.ts';
import { type Mouth, standing, type ToothHeld } from './mouth.ts';
import { isMilk, sharesPlace } from './teeth.ts';

/** `there`: a treatment that was in the mouth already, when it was done or by whom not said here. */
export type HistoryTone = 'found' | 'there' | 'plan' | 'done' | 'wrong' | 'words';
/**
 * How it stopped being so: `done`, a plan carried out; `treated`, what was found; `lost`, with the
 * tooth; `replaced`, by another of its kind; `over`, a gap that was filled; `wrong`, by mistake.
 */
export type HistoryUntil = 'done' | 'treated' | 'lost' | 'replaced' | 'over' | 'wrong';
type Subject = 'tooth' | 'note' | 'diagnosis';
export interface HistoryEntry<E extends ToothEvent = ToothEvent> {
  readonly id: string;
  readonly day: string;
  readonly tone: HistoryTone;
  readonly record: Held<Subject, E>;
  /** As it was said then, with the surfaces this entry is about. */
  readonly values: ToothValues | NoteValues | DiagnosisValues;
  /** The event that says who and when. */
  readonly event: E;
  readonly until: { readonly on: string; readonly how: HistoryUntil } | null;
  /** Of a mistake: why, as the dentist wrote it; `null`: two people wrote, and it was not chosen. */
  readonly reason: string | null;
}

const GONE: readonly Item[] = ['extracted', 'missing', 'implant'];
const isGap = (item: Item) => item === 'extracted' || item === 'missing';

function howOf(
  mouth: Mouth,
  v: ToothValues,
  { how, byRecordId }: { how: string; byRecordId: string | null },
): HistoryUntil {
  if (how === 'wrong') return 'wrong';
  if (how === 'done') return 'done';
  if (v.status === 'planned') return 'replaced';
  if (isGap(v.item)) return 'over';
  const by = mouth.records.find((r) => r.id === byRecordId)?.values.item;
  if (by !== undefined && by !== v.item && GONE.includes(by)) return 'lost';
  return v.status === 'finding' ? 'treated' : 'replaced';
}

const TONE = {
  finding: 'found',
  planned: 'plan',
  done_here: 'done',
  existing: 'there',
  here_before: 'there',
  elsewhere: 'there',
} as const satisfies Record<ToothValues['status'], HistoryTone>;
/** A tooth that is not there is found so, not «there». */
const toneOf = (v: ToothValues): HistoryTone =>
  v.status === 'existing' && v.item === 'extracted' ? 'found' : TONE[v.status];

interface Said<E> {
  readonly event: E;
  readonly day: string;
  readonly values: ToothValues;
}
/** A record of a tooth: each thing it was in turn, and each part of it that ended before the rest. */
function toothEntries<E extends ToothEvent>(
  mouth: Mouth<E>,
  record: ToothHeld<E>,
): HistoryEntry<E>[] {
  const kept = inForce(record.events);
  const entries: HistoryEntry<E>[] = [];
  let now = null as Said<E> | null;
  const close = (values: ToothValues, until: HistoryEntry['until']) => {
    if (!now) return;
    const { event, day } = now;
    const id = `${event.id} ${values.surfaces.join('')}`;
    entries.push({ id, day, tone: toneOf(values), record, values, event, until, reason: null });
  };
  for (const e of record.events) {
    if (!kept.has(e.id)) continue;
    if (isValue(e) && e.subject === 'tooth') {
      const goesOn: boolean = now !== null && now.values.status === e.values.status;
      if (now && !goesOn && now.values.status === 'planned') {
        close(now.values, { on: e.day, how: 'done' });
      }
      // What was found or planned stands since it was first said; a treatment since its last said day.
      now = goesOn && now && isWaiting(e) ? { ...now, values: e.values } : asNow(e, e.values);
    } else if (e.kind === 'ended' && now && e.end.surfaces !== null) {
      const rest = left(now.values.surfaces, e.end.surfaces);
      if (rest.length === 0 || rest.length === now.values.surfaces.length) continue;
      const lost: ToothValues = {
        ...now.values,
        surfaces: now.values.surfaces.filter((s) => !rest.includes(s)),
      };
      close(lost, { on: e.day, how: howOf(mouth, lost, e.end) });
      now = { ...now, values: { ...now.values, surfaces: rest } };
    }
  }
  const { ended, values } = record;
  close(values, ended && { on: ended.on, how: howOf(mouth, values, ended) });
  return entries.toReversed();
}
const asNow = <E extends ToothEvent>(event: E, values: ToothValues) => ({
  event,
  day: event.day,
  values,
});

/** A note or a diagnosis, as last written on each day it was written. */
function wordEntries<E extends ToothEvent>(
  record: Held<'note' | 'diagnosis', E>,
): HistoryEntry<E>[] {
  const kept = inForce(record.events);
  const days = new Map<string, HistoryEntry<E>>();
  for (const e of record.events) {
    if (!kept.has(e.id) || !isValue(e)) continue;
    const values = e.values as NoteValues | DiagnosisValues;
    const { day, id } = e;
    days.set(day, { id, day, tone: 'words', record, values, event: e, until: null, reason: null });
  }
  const all = [...days.values()].toReversed();
  const { ended } = record;
  const [last, ...before] = all;
  if (!last || ended?.how !== 'wrong') return all;
  return [{ ...last, until: { on: ended.on, how: 'wrong' } }, ...before];
}

/** What a mistake adds: the day somebody ended it. */
function mistake<E extends ToothEvent>(record: Held<Subject, E>): HistoryEntry<E>[] {
  const { ended } = record;
  const event = record.events.find((e) => e.id === ended?.eventId);
  if (!ended || !event) return [];
  // Taken off in its own visit it never was; of two at once, the one that was not chosen is told.
  const unchosen = ended.how === 'undone' && event.command === 'set_aside';
  if (ended.how !== 'wrong' && !unchosen) return [];
  const { on: day, reason } = ended;
  const { values } = record as Held<Subject> as { values: HistoryEntry['values'] };
  return [{ id: event.id, day, tone: 'wrong', record, values, event, until: null, reason }];
}

/** Everything known of a place in the mouth, its milk tooth too, the newest first. */
export function historyOf<E extends ToothEvent>(mouth: Mouth<E>, n: number): HistoryEntry<E>[] {
  const teeth = [n, sharesPlace(n)];
  const here = <R extends Held<Subject, E>>(all: readonly R[]) =>
    all.filter((r) => r.tooth !== null && teeth.includes(r.tooth));
  const stood = (r: Held<Subject, E>) => r.ended?.how !== 'undone';
  const tooth = here(mouth.records);
  const words = here<Held<'note' | 'diagnosis', E>>([...mouth.notes, ...mouth.diagnoses]);
  const order = new Map(mouth.events.map((e, i) => [e.id, i]));
  const at = (e: HistoryEntry<E>) => order.get(e.event.id) ?? -1;
  return [
    ...tooth.filter(stood).flatMap((r) => toothEntries(mouth, r)),
    ...words.filter(stood).flatMap(wordEntries),
    ...[...tooth, ...words].flatMap((r) => mistake<E>(r)),
  ].toSorted(
    (a, b) =>
      b.day.localeCompare(a.day) ||
      Number(isMilk(a.record.tooth ?? 0)) - Number(isMilk(b.record.tooth ?? 0)) ||
      at(b) - at(a),
  );
}

/** The days from which something on the teeth counts, or until which it did, the newest first. */
export function recordedDays(mouth: Mouth): string[] {
  const all: readonly Held[] = [...mouth.records, ...mouth.notes, ...mouth.diagnoses];
  const days = all.flatMap((r) => {
    const kept = inForce(r.events);
    const own = r.events.filter((e) => kept.has(e.id) && e.kind !== 'undone');
    // A treatment counts from the day last said of it alone.
    const last = own.findLast(isValue)?.id;
    return own.flatMap((e) =>
      isValue(e) && e.subject === 'tooth' && !isWaiting(e) && e.id !== last ? [] : [e.day],
    );
  });
  return [...new Set(days)].toSorted((a, b) => b.localeCompare(a));
}

/** What was on the mouth that day and was found, later, to be recorded by mistake. */
export const wrongSince = (mouth: Mouth, day: string): ToothHeld[] =>
  mouth.records.filter((r) => r.ended?.how === 'wrong' && r.since <= day && r.ended.on > day);

/** Why nothing is on the mouth of a day: before the first record, or nothing stood; else null. */
export function whyBare(mouth: Mouth, day: string): 'before' | 'nothing' | null {
  if (standing(mouthOn(mouth, day).records).length > 0) return null;
  const first = recordedDays(mouth).at(-1);
  return first === undefined || day < first ? 'before' : 'nothing';
}
