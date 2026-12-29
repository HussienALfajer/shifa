// The events of a mouth and what they say together (spec B-01a criteria 3, 4). A record is never
// changed: each write adds an event to it, and an `undone` event takes one back. Everything the
// screens and the server know of a mouth is computed here from the events, in the order written.
import type { DiagnosisKind, Item, Status } from './items.ts';
import type { Area, Dentition, Surface } from './teeth.ts';

export const EVENT_KINDS = ['added', 'changed', 'marked_done', 'ended', 'undone'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
/** `settled`: a dentist's answer to what two merged charts disagree on. */
export const SUBJECTS = ['tooth', 'note', 'diagnosis', 'dentition', 'settled'] as const;
export type Subject = (typeof SUBJECTS)[number];
export const COMMAND_KINDS = [
  'add',
  'change',
  'remove',
  'mark_done',
  'mark_wrong',
  'note',
  'diagnosis',
  'dentition',
  'undo',
  /** `remove`, of what was not chosen when two people wrote on one tooth. */
  'set_aside',
  'settle',
] as const;
export type CommandKind = (typeof COMMAND_KINDS)[number];
/**
 * `replaced`: something else took its place or treated it; `done`: a plan that another record carried
 * out; `wrong`: recorded by mistake; `undone`: taken off in the visit that recorded it.
 */
export const END_KINDS = ['replaced', 'done', 'wrong', 'undone'] as const;
export type EndKind = (typeof END_KINDS)[number];
export const ROLES = ['abutment', 'pontic', 'cantilever'] as const;
export type Role = (typeof ROLES)[number];

/** Where a record is: a tooth, an extra tooth beside it, or an area; none of them: the mouth. */
export interface Place {
  readonly tooth: number | null;
  readonly beside: boolean;
  readonly area: Area | null;
}
export interface ToothValues {
  readonly item: Item;
  readonly status: Status;
  readonly surfaces: readonly Surface[];
  /** A key of the item's list, or typed. */
  readonly detail: string | null;
  readonly detailText: string | null;
  /** Why a tooth is to be extracted: a key, or typed. */
  readonly reason: string | null;
  readonly reasonText: string | null;
  readonly referred: boolean;
  /** The bridge it is a unit of. */
  readonly groupId: string | null;
  readonly role: Role | null;
  /** The calendar day a treatment was done, where it is known. */
  readonly doneOn: string | null;
}
export interface NoteValues {
  readonly text: string;
}
export interface DiagnosisValues {
  readonly kind: DiagnosisKind;
  /** Typed, or the item's name in the list. */
  readonly text: string;
  /** The item of the list `dental_diagnoses` and the version it was picked from; null: typed. */
  readonly code: string | null;
  readonly listVersion: string | null;
}
export interface DentitionValues {
  readonly dentition: Dentition;
  readonly milkTeeth: readonly number[];
}
export interface ValuesOf {
  tooth: ToothValues;
  note: NoteValues;
  diagnosis: DiagnosisValues;
  dentition: DentitionValues;
  settled: Readonly<Record<string, never>>;
}

export interface EventEnd {
  readonly how: Exclude<EndKind, 'undone'>;
  readonly reason: string | null;
  /** The surfaces it took, all that were left or some; null: the whole record. */
  readonly surfaces: readonly Surface[] | null;
  readonly byRecordId: string | null;
}
interface EventBase extends Place {
  readonly id: string;
  readonly commandId: string;
  readonly command: CommandKind;
  readonly visitId: string;
  readonly recordId: string;
  /** 1, 2, … on its record. */
  readonly version: number;
  /** The calendar day it counts from in the mouth. */
  readonly day: string;
}
type Said<S extends Subject> = {
  [K in S]: { readonly subject: K; readonly values: ValuesOf[K] };
}[S];
export type ToothEvent = EventBase &
  (
    | (Said<Subject> & { readonly kind: 'added' | 'changed' | 'marked_done' })
    | { readonly subject: Subject; readonly kind: 'ended'; readonly end: EventEnd }
    /** `undoes`: the event it takes back. */
    | { readonly subject: Subject; readonly kind: 'undone'; readonly undoes: string }
  );
export type EndedEvent = Extract<ToothEvent, { kind: 'ended' }>;

/** A record as its events leave it. */
export interface Held<S extends Subject = Subject, E extends ToothEvent = ToothEvent>
  extends Place {
  readonly id: string;
  readonly subject: S;
  /** How many events it has. */
  readonly version: number;
  /** As last written; the surfaces that are left, or those it had when it ended. */
  readonly values: ValuesOf[S];
  /** The visit that added it. */
  readonly visitId: string;
  /** The day it counts from: a treatment's last said day, what was found or planned the first. */
  readonly since: string;
  readonly ended: {
    readonly how: EndKind;
    readonly on: string;
    readonly reason: string | null;
    readonly byRecordId: string | null;
    /** The event that ended it. */
    readonly eventId: string;
  } | null;
  /** Every event, the oldest first. */
  readonly events: readonly E[];
  /** The event that last said what it is; null: all of them are taken back. */
  readonly said: E | null;
}

/** The ids of the events no later event in force takes back; `events` in the order written. */
export function inForce(
  events: readonly {
    readonly id: string;
    readonly kind: EventKind;
    readonly undoes?: string | null;
  }[],
): Set<string> {
  const taken = new Set<string>();
  const kept = new Set<string>();
  for (const e of events.toReversed()) {
    if (taken.has(e.id)) continue;
    kept.add(e.id);
    if (e.kind === 'undone' && e.undoes) taken.add(e.undoes);
  }
  return kept;
}

type ValueEvent = Extract<ToothEvent, { readonly values: unknown }>;
export const isValue = <E extends ToothEvent>(e: E): e is E & ValueEvent =>
  e.kind === 'added' || e.kind === 'changed' || e.kind === 'marked_done';

/** Of a finding or a plan: it stands since it was first said, whatever was said of it later. */
export const isWaiting = (e: ValueEvent) =>
  e.subject === 'tooth' && (e.values.status === 'finding' || e.values.status === 'planned');

export const left = (all: readonly Surface[] | null, gone: readonly Surface[]): Surface[] =>
  (all ?? []).filter((s) => !gone.includes(s));

/** One record of its events; null when none of them added it. */
function heldOf<E extends ToothEvent>(
  events: readonly E[],
  kept: ReadonlySet<string>,
): Held<Subject, E> | null {
  const [added] = events;
  if (!added || !isValue(added) || added.kind !== 'added') return null;
  const standing = events.filter((e) => kept.has(e.id));
  const said = standing.filter(isValue);
  const last = said.at(-1);
  // Taken back altogether: what it said stays readable.
  const shown = last ?? events.filter(isValue).at(-1) ?? added;
  let values: ValuesOf[Subject] = shown.values;
  let ended: Held['ended'] = null;
  if (!last) {
    const by = events.findLast((e) => e.kind === 'undone' && e.undoes === added.id);
    ended = by
      ? { how: 'undone', on: by.day, reason: null, byRecordId: null, eventId: by.id }
      : null;
  }
  for (const e of last ? standing : []) {
    // Recorded by mistake, whatever else had taken its place.
    if (e.kind !== 'ended' || (ended && e.end.how !== 'wrong')) continue;
    const { surfaces, ...how } = e.end;
    if (surfaces !== null && shown.subject === 'tooth') {
      const own = values as ToothValues;
      const rest = left(own.surfaces, surfaces);
      if (rest.length > 0) {
        values = { ...own, surfaces: rest };
        continue;
      }
    }
    ended = {
      how: how.how,
      on: e.day,
      reason: how.reason,
      byRecordId: how.byRecordId,
      eventId: e.id,
    };
  }
  const waits = isWaiting(shown);
  return {
    id: added.recordId,
    subject: added.subject,
    tooth: added.tooth,
    beside: added.beside,
    area: added.area,
    version: events.length,
    values,
    visitId: added.visitId,
    since: (waits ? added : (last ?? added)).day,
    ended,
    events,
    said: last ?? null,
  };
}

/** The records of these events, in the order they were added. */
export function recordsOf<E extends ToothEvent>(events: readonly E[]): Held<Subject, E>[] {
  const kept = inForce(events);
  return [...Map.groupBy(events, (e) => e.recordId).values()].flatMap((own) => {
    const held = heldOf(own, kept);
    return held ? [held] : [];
  });
}
export const isOf =
  <S extends Subject>(subject: S) =>
  <E extends ToothEvent>(record: Held<Subject, E>): record is Held<S, E> =>
    record.subject === subject;

/** The key of a tooth's version: areas and the dentition count for the whole mouth, `0`. */
export const versionKey = (at: Pick<Place, 'tooth'>) => at.tooth ?? 0;
/** How many events each tooth has. */
export function versionsOf(events: readonly Place[]): Map<number, number> {
  const all = new Map<number, number>();
  for (const e of events) all.set(versionKey(e), (all.get(versionKey(e)) ?? 0) + 1);
  return all;
}
