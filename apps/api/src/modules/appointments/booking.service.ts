// `POST /appointments` (spec A-04 criteria 10–14, 26, 31; slice A-04-04): a chart booked into a
// slot or the next number of a queue occurrence, in one transaction with its history, audit and
// the doctor joining the chart's treating doctors. Order of checks: a replay of the id first (the
// same body by the same member answers the stored appointment; anything else 409
// `appointment_id_taken`), then the branch (404), the calendar (404 for another doctor's, OD-155),
// the chart (404 when hidden or not active), the type (400 `not_offered`), the time (400 `past`,
// 409 `outside_hours`), the room (400 `room_not_of_type`). The database decides a double booking:
// the exclusion constraints answer 409 `slot_taken`, and the counter row serialises queue numbers
// (409 `shift_full` past capacity). An overbook (`appointments.overbook`) is tried as a normal
// booking first; only a conflict or a full shift makes it an overbooking, counted against the
// doctor's cap for that occurrence under the doctor's lock (409 `overbook_limit`).
import { createHash } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type AppointmentCard, type CreateAppointmentRequest, timeOf } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { chartToBook, isActiveDoctor, joinTreatingDoctor } from '../patients/index.ts';
import {
  type BookingType,
  bookingBranch,
  bookingType,
  lockDoctor,
  overbookLimitOf,
  type ResolvedShift,
  shiftsOf,
  typeListsRooms,
  wallClockOf,
} from '../scheduling/index.ts';
import {
  APPOINTMENT_KEY,
  type AppointmentRow,
  cardsOf,
  DOCTOR_EXCLUSION,
  findAppointment,
  insertAppointment,
  type NewAppointment,
  overbookedIn,
  ROOM_EXCLUSION,
  roomBusy,
  takeNumber,
} from './appointment-store.ts';
import {
  assertCalendar,
  assertOverbook,
  type BookingReach,
  bookingReach,
  overbookReach,
  rolesIn,
} from './booking-access.ts';
import { expectedAt, slotShiftAt } from './free-time.ts';

const MINUTE = 60_000;
/** The merged-chart guard's constraint name (A-03-08). */
const MERGED_CHART = 'patient_merged_read_only';

/** SHA-256 of the request as parsed, keys sorted. */
function requestHash(input: CreateAppointmentRequest): string {
  const sorted = (value: unknown): unknown =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, sorted((value as Record<string, unknown>)[key])]),
        )
      : value;
  return createHash('sha256')
    .update(JSON.stringify(sorted(input)))
    .digest('hex');
}

/** A database error of `codes` (on `constraint` when given): the error or its cause. */
function violates(err: unknown, codes: readonly string[], constraint?: string): boolean {
  for (let e: unknown = err, depth = 0; e && depth < 3; depth += 1) {
    const c = e as { code?: unknown; constraint?: unknown; cause?: unknown };
    const onIt = constraint === undefined || c.constraint === constraint;
    if (typeof c.code === 'string' && codes.includes(c.code) && onIt) return true;
    e = c.cause;
  }
  return false;
}

const isDoubleBooking = (err: unknown) =>
  violates(err, ['23P01'], DOCTOR_EXCLUSION) || violates(err, ['23P01'], ROOM_EXCLUSION);

/** A refusal a concurrent save of the same id may explain (then its replay answers). */
const CONFLICTS = new Set(['slot_taken', 'shift_full', 'overbook_limit']);
const isConflict = (err: unknown): boolean =>
  isDoubleBooking(err) ||
  violates(err, ['23505'], APPOINTMENT_KEY) ||
  violates(err, ['40P01']) ||
  (err instanceof ApiError && CONFLICTS.has(err.code));

/** Runs of one booking at most (a deadlock is run again). */
const RETRIES = 3;

const invalid = (path: string, reason?: 'past' | 'not_offered' | 'room_not_of_type') =>
  new RequestValidationError([{ path, code: 'custom', ...(reason ? { reason } : {}) }]);

/** Who books: the scope, their reach and their roles in the booking's branch. */
interface Access {
  scope: RequestScope;
  reach: BookingReach;
  roles: readonly string[];
}

/** What a booking writes besides its time. */
interface Booking {
  scope: RequestScope;
  input: CreateAppointmentRequest;
  hash: string;
  type: BookingType;
  /** The type lists rooms (maybe none usable in this branch: then no room is free). */
  needsRoom: boolean;
  overbook: boolean;
  requestId: string;
}

@Injectable()
export class BookingService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(
    scope: RequestScope,
    permissions: PermissionCheck,
    principal: Principal,
    input: CreateAppointmentRequest,
    requestId: string,
  ): Promise<AppointmentCard> {
    const reach = bookingReach(permissions, principal, input.branchId);
    // Overbooking in the booking's branch, whatever the active one (security review M1).
    const overbook = input.overbook
      ? overbookReach(permissions, principal, input.branchId, reach)
      : null;
    const access: Access = { scope, reach, roles: rolesIn(principal, input.branchId) };
    const hash = requestHash(input);
    const attempt = () =>
      this.tenants.run(scope, async (tx) => {
        const stored = await findAppointment(tx, input.id);
        if (stored) return this.#replay(tx, access, stored, hash);
        if (!(await bookingBranch(tx, input.branchId))) throw new NotFoundException();
        await assertCalendar(tx, reach, scope.userId, input.doctorId);
        if (overbook) await assertOverbook(tx, overbook, scope.userId, input.doctorId);
        const chart = await chartToBook(tx, scope, access.roles, input.patientId);
        if (!chart) throw new NotFoundException();
        const type = await bookingType(tx, input.typeId, input.doctorId, input.branchId);
        if (!type?.offered) throw invalid('body.typeId', 'not_offered');
        if (!(await isActiveDoctor(tx, input.doctorId))) {
          throw new ApiError(400, 'doctor_not_member');
        }
        const booking: Booking = {
          scope,
          input,
          hash,
          type,
          needsRoom: type.roomIds.length > 0 || (await typeListsRooms(tx, type.id)),
          overbook: input.overbook,
          requestId,
        };
        const row =
          input.start !== null
            ? await this.#slot(tx, booking, new Date(input.start))
            : await this.#queue(tx, booking);
        await joinTreatingDoctor(tx, scope, chart.id, input.doctorId, requestId);
        return this.#card(tx, row);
      });
    for (let tries = 1; ; tries += 1) {
      try {
        return await attempt();
      } catch (err) {
        // Two overlapping inserts can wait on each other inside the exclusion check; the database
        // aborts one (40P01): run it again, it then meets the other's row (review B1).
        if (violates(err, ['40P01']) && tries < RETRIES) continue;
        // A save of the same id at the same moment won, or took the time or number this retry
        // wanted: answer as a replay of it (review N1).
        if (isConflict(err)) {
          const replayed = await this.tenants.run(scope, async (tx) => {
            const stored = await findAppointment(tx, input.id);
            return stored ? this.#replay(tx, access, stored, hash) : null;
          });
          if (replayed) return replayed;
        }
        if (isDoubleBooking(err) || violates(err, ['40P01'])) throw new ApiError(409, 'slot_taken');
        // A chart merged while this booking waited for it (the merged-chart guard): gone.
        if (violates(err, ['23514'], MERGED_CHART)) throw new NotFoundException();
        throw err;
      }
    }
  }

  /**
   * The stored appointment for the same body by the same member, while they may still book that
   * calendar and see that chart (security review L1: else 404); anything else 409.
   */
  async #replay(
    tx: Tx,
    access: Access,
    stored: AppointmentRow,
    hash: string,
  ): Promise<AppointmentCard> {
    const { scope } = access;
    if (stored.createdBy !== scope.userId || stored.createHash !== hash) {
      throw new ApiError(409, 'appointment_id_taken');
    }
    await assertCalendar(tx, access.reach, scope.userId, stored.memberId);
    if (!(await chartToBook(tx, scope, access.roles, stored.patientId))) {
      throw new NotFoundException();
    }
    return this.#card(tx, stored);
  }

  async #card(tx: Tx, row: AppointmentRow): Promise<AppointmentCard> {
    const [card] = await cardsOf(tx, [row]);
    if (!card) throw new Error('appointment card not built');
    return card;
  }

  /** The doctor's shifts in the branch on `date`, and the branch's zone. */
  async #shiftsOn(
    tx: Tx,
    input: CreateAppointmentRequest,
    date: (zone: string) => string,
  ): Promise<ResolvedShift[]> {
    const branch = await bookingBranch(tx, input.branchId);
    if (!branch) throw new NotFoundException();
    const day = date(branch.timeZone);
    return shiftsOf(tx, input.doctorId, input.branchId, branch.timeZone, [day]);
  }

  async #slot(tx: Tx, booking: Booking, start: Date): Promise<AppointmentRow> {
    const { input, type, scope, requestId } = booking;
    if (start.getTime() <= this.clock.now().getTime()) throw invalid('body.start', 'past');
    const shifts = await this.#shiftsOn(tx, input, (zone) => wallClockOf(start, zone).date);
    const shift = slotShiftAt(shifts, start, type.durationMinutes, type.bufferMinutes);
    if (!shift) throw new ApiError(409, 'outside_hours');
    const endsAt = new Date(start.getTime() + type.durationMinutes * MINUTE);
    const bufferUntil = new Date(endsAt.getTime() + type.bufferMinutes * MINUTE);
    const values = (roomId: string | null, overbooked: boolean): NewAppointment => ({
      ...this.#base(booking),
      roomId,
      startsAt: start,
      endsAt,
      bufferUntil,
      overbooked,
    });
    let roomId = input.roomId;
    if (roomId !== null && !type.roomIds.includes(roomId)) {
      throw invalid('body.roomId', 'room_not_of_type');
    }
    if (roomId === null && type.roomIds.length > 0) {
      const busy = await roomBusy(tx, type.roomIds, start, bufferUntil);
      roomId = type.roomIds.find((id) => (busy.get(id) ?? []).length === 0) ?? null;
    }
    // A type listing rooms none of which is usable here has no free room (as free time shows).
    const roomFound = roomId !== null || !booking.needsRoom;
    // No usable room at all: not even an overbook can place it.
    if (booking.needsRoom && type.roomIds.length === 0) throw new ApiError(409, 'slot_taken');
    if (!booking.overbook) {
      if (!roomFound) throw new ApiError(409, 'slot_taken');
      return insertAppointment(tx, scope, values(roomId, false), requestId);
    }
    // An overbook books normally when it can (a savepoint keeps the transaction usable).
    if (roomFound) {
      try {
        // The savepoint runs on the same connection and transaction (as inTenantContext of @shifa/db).
        return await tx.transaction((sp) =>
          insertAppointment(sp as unknown as Tx, scope, values(roomId, false), requestId),
        );
      } catch (err) {
        if (!isDoubleBooking(err)) throw err;
      }
    }
    await this.#withinCap(tx, booking, shift);
    return insertAppointment(tx, scope, values(roomId ?? type.roomIds[0] ?? null, true), requestId);
  }

  async #queue(tx: Tx, booking: Booking): Promise<AppointmentRow> {
    const { input, scope } = booking;
    const choice = input.queue;
    if (!choice) throw invalid('body.queue');
    if (input.roomId !== null) throw invalid('body.roomId');
    const shifts = await this.#shiftsOn(tx, input, () => choice.date);
    const shift = shifts.find(
      (s) => s.mode === 'queue' && timeOf(s.startMinute) === choice.shiftId,
    );
    if (!shift) throw new ApiError(409, 'outside_hours');
    if (shift.end.getTime() <= this.clock.now().getTime()) throw invalid('body.queue', 'past');
    // An overbook holds the doctor's lock before the counter, as every overbook does.
    if (booking.overbook) await lockDoctor(tx, scope.tenantId, input.doctorId);
    const capacity = shift.capacity ?? 0;
    const number = await takeNumber(
      tx,
      scope.tenantId,
      input.doctorId,
      input.branchId,
      shift.date,
      shift.startMinute,
    );
    const overbooked = number > capacity;
    if (overbooked && !booking.overbook) throw new ApiError(409, 'shift_full');
    if (overbooked) await this.#withinCap(tx, booking, shift, false);
    return insertAppointment(
      tx,
      scope,
      {
        ...this.#base(booking),
        roomId: null,
        startsAt: shift.start,
        endsAt: shift.end,
        bufferUntil: shift.end,
        overbooked,
        queueDate: shift.date,
        queueShiftStart: shift.startMinute,
        queueNumber: number,
        queueExpectedAt: expectedAt(shift, capacity, number),
      },
      booking.requestId,
    );
  }

  /** 409 `overbook_limit` when the doctor's overbookings in the occurrence reached the cap. */
  async #withinCap(tx: Tx, booking: Booking, shift: ResolvedShift, lock = true): Promise<void> {
    const { input, scope } = booking;
    if (lock) await lockDoctor(tx, scope.tenantId, input.doctorId);
    const limit = await overbookLimitOf(tx, input.doctorId, input.branchId);
    const used = await overbookedIn(tx, input.doctorId, input.branchId, shift);
    if (used >= limit) throw new ApiError(409, 'overbook_limit');
  }

  #base(booking: Booking) {
    const { input, scope, hash } = booking;
    return {
      tenantId: scope.tenantId,
      id: input.id,
      patientId: input.patientId,
      memberId: input.doctorId,
      branchId: input.branchId,
      typeId: input.typeId,
      source: input.source,
      note: input.note === null || input.note === '' ? null : input.note,
      createHash: hash,
      createdBy: scope.userId,
      updatedBy: scope.userId,
    };
  }
}
