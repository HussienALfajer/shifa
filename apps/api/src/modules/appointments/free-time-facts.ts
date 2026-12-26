// One computation of a doctor's free time in a branch for a type (slices A-04-04, A-11a-02): the
// shifts of some dates, every start free or taken, and the queue counters. Members' free time
// reads it as it is; the public page reads it under the clinic's online rules (A-11a criterion 14).
// It names no patient. Read in the caller's transaction.
import type { Tx } from '@shifa/db';
import {
  type BookingType,
  type ResolvedShift,
  shiftsOf,
  typeListsRooms,
} from '../scheduling/index.ts';
import {
  activeByOccurrence,
  doctorBusy,
  lastNumbers,
  occurrenceKey,
  roomBusy,
} from './appointment-store.ts';
import { type SlotStart, slotStarts } from './free-time.ts';
import { keptQueues } from './queue-shifts.ts';

/** What one computation needs besides the dates. */
export interface FreeTimeContext {
  tx: Tx;
  doctorId: string;
  branchId: string;
  zone: string;
  type: BookingType;
  needsRoom: boolean;
  now: Date;
  /** The appointment that moves: its own time is free to it (A-11a-04). */
  moving?: string;
}

export interface FreeTimeFacts {
  shifts: ResolvedShift[];
  slots: SlotStart[];
  /** The last number given per occurrence. */
  counters: Map<string, number>;
  /** Places taken per occurrence: active, not overbooked bookings (OD-161). */
  places: Map<string, number>;
}

export async function freeTimeContext(
  at: Omit<FreeTimeContext, 'needsRoom'>,
): Promise<FreeTimeContext> {
  const { tx, type } = at;
  return { ...at, needsRoom: type.roomIds.length > 0 || (await typeListsRooms(tx, type.id)) };
}

/** A queue occurrence still open (not ended) and not full. */
export const openQueue = (s: ResolvedShift, places: Map<string, number>, now: Date): boolean =>
  s.mode === 'queue' &&
  s.end.getTime() > now.getTime() &&
  (places.get(occurrenceKey(s.date, s.startMinute)) ?? 0) < (s.capacity ?? 0);

/** Shifts, starts (free or taken) and queue counters of `dates`. */
export async function freeTimeFacts(
  { tx, doctorId, branchId, zone, type, needsRoom, now, moving }: FreeTimeContext,
  dates: readonly string[],
): Promise<FreeTimeFacts> {
  const shifts = await shiftsOf(tx, doctorId, branchId, zone, dates);
  const first = shifts[0];
  if (!first) return { shifts, slots: [], counters: new Map(), places: new Map() };
  const from = first.start;
  const to = new Date(Math.max(...shifts.map((s) => s.end.getTime())));
  const starts = slotStarts({
    shifts,
    durationMinutes: type.durationMinutes,
    bufferMinutes: type.bufferMinutes,
    roomIds: type.roomIds,
    doctorBusy: await doctorBusy(tx, doctorId, from, to, moving),
    roomBusy: await roomBusy(tx, type.roomIds, from, to, moving),
    now,
  });
  // A type whose rooms are all elsewhere or archived has no free room here.
  const slots = starts.map((s) => ({
    ...s,
    free: s.free && (!needsRoom || s.freeRoomIds.length > 0),
  }));
  const counters = await lastNumbers(tx, doctorId, branchId, dates);
  // Hours that go on in a queue somebody is in go on with its numbers (audit C-1).
  const queues = shifts.filter((s) => s.mode === 'queue');
  const kept = await keptQueues(
    tx,
    { memberId: doctorId, branchId },
    zone,
    queues.map((s) => ({ ...s, shiftStart: s.startMinute })),
  );
  for (const [key, queue] of kept) {
    counters.set(key, counters.get(occurrenceKey(queue.queueDate, queue.shiftStart)) ?? 0);
  }
  const places = await activeByOccurrence(tx, doctorId, branchId, dates);
  return { shifts, slots, counters, places };
}
