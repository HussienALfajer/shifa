// Where a booking or a reschedule lands (spec A-04 criteria 8–14, 26, 31; OD-161; slices A-04-04,
// A-04-05): one path for both, so a moved appointment meets every check a new one does. A slot:
// not past (400 `past`), on a slot shift's step with its buffer inside the shift (409
// `outside_hours`), the room sent (400 `room_not_of_type`) or the first free one of the type; the
// exclusion constraints decide a double booking (409 `slot_taken`). A queue number: the
// occurrence's counter row taken first (it serialises the occurrence's bookings), then the place
// counted among the active, not overbooked bookings there (OD-161: a cancelled one frees its
// place, never its number; 409 `shift_full`). An overbook (`appointments.overbook`) is placed
// normally when it can (a savepoint); only a conflict or a full shift makes it overbooked, within
// the doctor's cap for the occurrence under the doctor's lock (409 `overbook_limit`). A moved
// appointment (`moving`) does not count against itself: its own range, place and overbooking.
import { NotFoundException } from '@nestjs/common';
import { timeOf } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { sql } from 'drizzle-orm';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type BookingType,
  bookingBranch,
  lockDoctor,
  overbookLimitOf,
  type ResolvedShift,
  shiftsOf,
  wallClockOf,
} from '../scheduling/index.ts';
import {
  type AppointmentRow,
  activeInQueue,
  occurrenceKey,
  overbookedIn,
  roomBusy,
  takeNumber,
} from './appointment-store.ts';
import { isDoubleBooking } from './db-errors.ts';
import { expectedAt, slotShiftAt } from './free-time.ts';
import { keptQueues } from './queue-shifts.ts';

const MINUTE = 60_000;

export const invalid = (path: string, reason?: 'past' | 'not_offered' | 'room_not_of_type') =>
  new RequestValidationError([{ path, code: 'custom', ...(reason ? { reason } : {}) }]);

/** A type with the length an appointment has of its own (B-02-04); its rooms and buffer stay. */
export const ofLength = (type: BookingType, minutes: number | null | undefined): BookingType =>
  minutes === null || minutes === undefined ? type : { ...type, durationMinutes: minutes };

/** What a placement needs to know. */
export interface Place {
  tx: Tx;
  tenantId: string;
  now: Date;
  doctorId: string;
  branchId: string;
  type: BookingType;
  /** The type lists rooms (maybe none usable in this branch: then no room is free). */
  needsRoom: boolean;
  roomId: string | null;
  overbook: boolean;
  /** The appointment being moved, or null for a new booking. */
  moving: string | null;
}

/** The time fields of a placed appointment. */
export interface Placed {
  roomId: string | null;
  startsAt: Date;
  endsAt: Date;
  bufferUntil: Date;
  overbooked: boolean;
  queueDate: string | null;
  queueShiftStart: number | null;
  queueNumber: number | null;
  queueExpectedAt: Date | null;
}

/** Writes the placed appointment (an insert, or the moved row's update) in `tx`. */
export type Write = (tx: Tx, placed: Placed) => Promise<AppointmentRow>;

/** The doctor's shifts in the branch on the date `date(zone)`, and the branch's zone. */
async function shiftsOn(
  p: Place,
  date: (zone: string) => string,
): Promise<{ zone: string; shifts: ResolvedShift[] }> {
  const branch = await bookingBranch(p.tx, p.branchId);
  if (!branch) throw new NotFoundException();
  const zone = branch.timeZone;
  return { zone, shifts: await shiftsOf(p.tx, p.doctorId, p.branchId, zone, [date(zone)]) };
}

/** 409 `overbook_limit` when the doctor's overbookings in the occurrence reached the cap. */
async function withinCap(p: Place, shift: ResolvedShift, lock = true): Promise<void> {
  if (lock) await lockDoctor(p.tx, p.tenantId, p.doctorId);
  const limit = await overbookLimitOf(p.tx, p.doctorId, p.branchId);
  const used = await overbookedIn(p.tx, p.doctorId, p.branchId, shift, p.moving);
  if (used >= limit) throw new ApiError(409, 'overbook_limit');
}

/**
 * The bookings of a doctor's time, and of a room's, written one at a time until the end of the
 * transaction. The exclusion constraints alone keep a time from being given twice, but writes of
 * one time that meet inside their check wait for each other: three at once deadlocked seven times
 * and took 5 s, a full pool answered 503 to the losers. In turn, the next one reads the row that
 * won and is refused at once.
 *
 * Whoever frees a time and then writes another (a move that ends the move asked for) takes the
 * turns of both before the first of the two writes: a booking that has the turn and reads the row
 * being freed waits for its transaction. The order is the account, the appointment's row, the online
 * holds, then the turn: doctors before rooms, each in the order of their ids, within one call only.
 * A move that ends the move asked for calls twice: it holds the asked room's turn
 * (`turnToEndMove`) before it takes the new room's in `placeSlot`. Two such moves with their rooms
 * crossed can wait for each other: the database ends one, and `withDeadlockRetry` runs it again.
 */
export async function takeTurns(
  tx: Tx,
  tenantId: string,
  of: { doctors: readonly string[]; rooms: readonly (string | null)[] },
): Promise<void> {
  const inOrder = (kind: string, ids: readonly string[]) =>
    [...new Set(ids)].sort().map((id) => `booking:${tenantId}:${kind}:${id}`);
  const rooms = of.rooms.filter((id) => id !== null);
  for (const key of [...inOrder('doctor', of.doctors), ...inOrder('room', rooms)]) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
  }
}

const NO_QUEUE = {
  queueDate: null,
  queueShiftStart: null,
  queueNumber: null,
  queueExpectedAt: null,
} as const;

export async function placeSlot(p: Place, start: Date, write: Write): Promise<AppointmentRow> {
  const { tx, type } = p;
  if (start.getTime() <= p.now.getTime()) throw invalid('body.start', 'past');
  const { shifts } = await shiftsOn(p, (zone) => wallClockOf(start, zone).date);
  const shift = slotShiftAt(shifts, start, type.durationMinutes, type.bufferMinutes);
  if (!shift) throw new ApiError(409, 'outside_hours');
  const endsAt = new Date(start.getTime() + type.durationMinutes * MINUTE);
  const bufferUntil = new Date(endsAt.getTime() + type.bufferMinutes * MINUTE);
  const placed = (roomId: string | null, overbooked: boolean): Placed => ({
    roomId,
    startsAt: start,
    endsAt,
    bufferUntil,
    overbooked,
    ...NO_QUEUE,
  });
  let roomId = p.roomId;
  if (roomId !== null && !type.roomIds.includes(roomId)) {
    throw invalid('body.roomId', 'room_not_of_type');
  }
  if (roomId === null && type.roomIds.length > 0) {
    const busy = await roomBusy(tx, type.roomIds, start, bufferUntil, p.moving);
    roomId = type.roomIds.find((id) => (busy.get(id) ?? []).length === 0) ?? null;
  }
  // A type listing rooms none of which is usable here has no free room (as free time shows).
  const roomFound = roomId !== null || !p.needsRoom;
  // No usable room at all: not even an overbook can place it.
  if (p.needsRoom && type.roomIds.length === 0) throw new ApiError(409, 'slot_taken');
  const writeInTurn = async (into: Tx) => {
    await takeTurns(into, p.tenantId, { doctors: [p.doctorId], rooms: [roomId] });
    return write(into, placed(roomId, false));
  };
  if (!p.overbook) {
    if (!roomFound) throw new ApiError(409, 'slot_taken');
    return writeInTurn(tx);
  }
  // An overbook is placed normally when it can (a savepoint keeps the transaction usable).
  if (roomFound) {
    try {
      // The savepoint runs on the same connection and transaction (as inTenantContext of @shifa/db).
      // Undone with it, the turn is given back before the doctor's own lock is asked for.
      return await tx.transaction((sp) => writeInTurn(sp as unknown as Tx));
    } catch (err) {
      if (!isDoubleBooking(err)) throw err;
    }
  }
  await withinCap(p, shift);
  return write(tx, placed(roomId ?? type.roomIds[0] ?? null, true));
}

export async function placeQueue(
  p: Place,
  choice: { date: string; shiftId: string },
  write: Write,
): Promise<AppointmentRow> {
  const { tx } = p;
  if (p.roomId !== null) throw invalid('body.roomId');
  const { zone, shifts } = await shiftsOn(p, () => choice.date);
  const shift = shifts.find((s) => s.mode === 'queue' && timeOf(s.startMinute) === choice.shiftId);
  if (!shift) throw new ApiError(409, 'outside_hours');
  if (shift.end.getTime() <= p.now.getTime()) throw invalid('body.queue', 'past');
  // An overbook holds the doctor's lock before the counter, as every overbook does.
  if (p.overbook) await lockDoctor(tx, p.tenantId, p.doctorId);
  const capacity = shift.capacity ?? 0;
  // Hours changed while somebody is in the queue go on with its numbers (audit C-1).
  const { startMinute, date } = shift;
  const kept = await keptQueues(tx, { memberId: p.doctorId, branchId: p.branchId }, zone, [
    { ...shift, shiftStart: startMinute },
  ]);
  const number = await takeNumber(
    tx,
    p.tenantId,
    p.doctorId,
    p.branchId,
    date,
    kept.get(occurrenceKey(date, startMinute))?.shiftStart ?? startMinute,
  );
  // The counter row is held now: the count sees every booking of the occurrence that committed.
  const active = await activeInQueue(
    tx,
    p.doctorId,
    p.branchId,
    shift.date,
    shift.startMinute,
    p.moving,
  );
  const overbooked = active >= capacity;
  if (overbooked && !p.overbook) throw new ApiError(409, 'shift_full');
  if (overbooked) await withinCap(p, shift, false);
  return write(tx, {
    roomId: null,
    startsAt: shift.start,
    endsAt: shift.end,
    bufferUntil: shift.end,
    overbooked,
    queueDate: shift.date,
    queueShiftStart: shift.startMinute,
    queueNumber: number,
    // The expected time of its place in the queue (the active bookings before it).
    queueExpectedAt: expectedAt(shift, capacity, active + 1),
  });
}
