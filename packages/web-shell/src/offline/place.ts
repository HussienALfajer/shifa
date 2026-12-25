// Where an entry goes on the offline day (slice A-05-13; spec A-05 criteria 5–8): the state the
// handlers of `apply.ts` change, finding and taking an entry off its card, and the device's best
// guess of a place (criterion 24: the server's order replaces it at sync). An arrival goes by its
// slot time, or by arrival when more than 10 min late, or by queue number; a walk-in by the
// doctor's rule counted on the visible list. Expected times are the last read's, shifted by each
// change by the type's duration.
import type { Schemas } from '@shifa/api-client-ts';
import type { StoredAppointment, StoredCard, StoredPatient, StoredSettings } from './store.ts';

export type Entry = Schemas['QueueEntry'];

export const MINUTE = 60_000;
export const LATE_MINUTES = 10;

export interface DayState {
  cards: Map<string, StoredCard>;
  appointments: Map<string, StoredAppointment>;
  patients: Map<string, StoredPatient>;
  types: Map<string, Schemas['OfflineType']>;
  rooms: Map<string, Schemas['OfflineRoom']>;
  settings: StoredSettings;
  /** `register_patient` command id → the chart it registers. */
  registered: Map<string, Entry['patient']>;
  pending: Set<string>;
  provisionalTickets: Map<string, number>;
  provisionalFiles: Map<string, number>;
}

export type Place = 'inRoom' | 'waiting' | 'notArrived' | 'exits' | 'none';

export interface Taken {
  card: StoredCard;
  entry: Entry;
  from: Place;
}

export const ms = (stamp: string | null | undefined) => (stamp ? Date.parse(stamp) : Number.NaN);
export const stampOf = (time: number) => new Date(time).toISOString();

export function patientOf(p: StoredPatient): Entry['patient'] {
  return {
    id: p.id,
    displayName: p.displayName,
    fileNumber: p.fileNumber,
    ageYears: p.ageYears,
    noShowCount: p.noShowCount,
  };
}

/** An appointment of today as an entry, from the store's rows (one not shown on its card). */
export function entryOf(state: DayState, id: string): Entry | null {
  const a = state.appointments.get(id);
  const patient = a ? state.patients.get(a.patientId) : undefined;
  if (!a || !patient) return null;
  const card = a.queueId ? state.cards.get(a.queueId) : undefined;
  return {
    appointmentId: a.id,
    ticketNumber: a.ticketNumber,
    status: a.status,
    source: a.source,
    // A copy kept before the update has none.
    approval: a.approval ?? null,
    patient: patientOf(patient),
    type: { id: a.typeId, name: state.types.get(a.typeId)?.name ?? '' },
    slotStart: card?.occurrence.mode === 'queue' ? null : a.startsAt,
    arrivedAt: null,
    arrivedBy: null,
    calledAt: null,
    inRoomSince: null,
    expectedAt: null,
    ahead: null,
    marks: [],
    emergencyReason: null,
    recallCount: 0,
    noShowBy: null,
    noShowAt: null,
    // The day's store keeps neither: the live board shows them again.
    reply: null,
    confirmedVia: null,
  };
}

export const durationOf = (state: DayState, e: Entry) =>
  (state.types.get(e.type.id)?.durationMinutes ?? 15) * MINUTE;

/** Moves the expected times of the waiting from index `from` on by `by` ms. */
export function shiftFrom(card: StoredCard, from: number, by: number) {
  for (let i = from; i < card.waiting.length; i += 1) {
    const e = card.waiting[i];
    if (e?.expectedAt) e.expectedAt = stampOf(ms(e.expectedAt) + by);
  }
}

/** The places ahead and the waiting count after the list changed. */
export function recount(card: StoredCard) {
  card.waiting.forEach((e, i) => {
    e.ahead = i;
  });
  card.counts = { ...card.counts, waiting: card.waiting.length };
}

/** Takes an entry out of the waiting at `index` (those after it move up by its length). */
export function removeWaiting(state: DayState, card: StoredCard, index: number): Entry | null {
  const [entry] = card.waiting.splice(index, 1);
  if (!entry) return null;
  shiftFrom(card, index, -durationOf(state, entry));
  recount(card);
  return entry;
}

/** Puts an entry into the waiting at `index`, expected after the one before it (or at `made`). */
export function insertWaiting(
  state: DayState,
  card: StoredCard,
  index: number,
  entry: Entry,
  made: number,
) {
  const before = card.waiting[index - 1];
  entry.expectedAt = before?.expectedAt
    ? stampOf(ms(before.expectedAt) + durationOf(state, before))
    : stampOf(Number.isNaN(made) ? Date.now() : made);
  card.waiting.splice(index, 0, entry);
  shiftFrom(card, index + 1, durationOf(state, entry));
  recount(card);
}

/** Finds an appointment on its card and takes it off whatever list holds it. */
export function take(state: DayState, id: string): Taken | null {
  for (const card of state.cards.values()) {
    if (card.inRoom?.appointmentId === id) {
      const entry = card.inRoom;
      card.inRoom = null;
      return { card, entry, from: 'inRoom' };
    }
    const waiting = card.waiting.findIndex((e) => e.appointmentId === id);
    if (waiting >= 0) {
      const entry = removeWaiting(state, card, waiting);
      return entry ? { card, entry, from: 'waiting' } : null;
    }
    for (const list of ['notArrived', 'exits'] as const) {
      const i = card[list].findIndex((e) => e.appointmentId === id);
      const [entry] = i >= 0 ? card[list].splice(i, 1) : [];
      if (entry) return { card, entry, from: list };
    }
  }
  const queueId = state.appointments.get(id)?.queueId;
  const card = queueId ? state.cards.get(queueId) : undefined;
  const entry = entryOf(state, id);
  return card && entry ? { card, entry, from: 'none' } : null;
}

/** Puts back what `take` took, when the command does not apply. */
export function putBack(state: DayState, { card, entry, from }: Taken) {
  if (from === 'inRoom') card.inRoom = entry;
  else if (from === 'waiting') insertWaiting(state, card, 0, entry, ms(entry.expectedAt));
  else if (from === 'notArrived') card.notArrived.push(entry);
  else if (from === 'exits') card.exits.push(entry);
}

export const isWalkIn = (e: Entry) => e.source === 'walk_in' || e.marks.includes('walk_in');

/** The time a slot entry waits by: its slot, or its arrival (late, or a walk-in). */
function slotKey(e: Entry): number {
  if (isWalkIn(e) || e.marks.includes('late_arrival') || !e.slotStart) return ms(e.arrivedAt);
  return ms(e.slotStart);
}

/** The arrival's place: behind every emergency and everyone due before it. */
export function arrivalPlace(card: StoredCard, entry: Entry): number {
  const byNumber = card.occurrence.mode === 'queue';
  const key = (e: Entry) => (byNumber ? (e.ticketNumber ?? Number.MAX_SAFE_INTEGER) : slotKey(e));
  const mine = key(entry);
  const i = card.waiting.findIndex((e) => !e.marks.includes('emergency') && key(e) > mine);
  return i < 0 ? card.waiting.length : i;
}

/** The walk-in's place: after every N booked since the last walk-in, else last. */
export function walkInPlace(state: DayState, card: StoredCard): number {
  if (card.occurrence.mode === 'queue') return card.waiting.length;
  const rule = state.settings.doctors.find((d) => d.memberId === card.doctor.memberId);
  if (!rule || rule.walkInRule === 'arrival') return card.waiting.length;
  let last = -1;
  card.waiting.forEach((e, i) => {
    if (isWalkIn(e)) last = i;
  });
  let booked = 0;
  for (let i = last + 1; i < card.waiting.length; i += 1) {
    const e = card.waiting[i];
    if (e && !isWalkIn(e)) booked += 1;
    if (booked === rule.n) return i + 1;
  }
  return card.waiting.length;
}

export function touch(state: DayState, ...ids: (string | null | undefined)[]) {
  for (const id of ids) if (id) state.pending.add(id);
}

/** The card holding a waiting entry. */
export const cardWaiting = (state: DayState, id: string | null | undefined) =>
  [...state.cards.values()].find((c) => c.waiting.some((e) => e.appointmentId === id));
