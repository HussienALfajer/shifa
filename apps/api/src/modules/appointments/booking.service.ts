// `POST /appointments` (spec A-04 criteria 10–14, 26, 31; slice A-04-04): a chart booked into a
// slot or the next number of a queue occurrence, in one transaction with its history, audit and
// the doctor joining the chart's treating doctors. Order of checks: a replay of the id first (the
// same body by the same member answers the stored appointment; anything else 409
// `appointment_id_taken`), then the branch (404), the calendar (404 for another doctor's, OD-155),
// the chart (404 when hidden or not active), the type (400 `not_offered`), then the placement
// (placement.ts, shared with A-04-05's reschedule): the time, the room, the database's exclusion
// constraints (409 `slot_taken`), the queue's places (409 `shift_full`, OD-161) and the
// overbooking cap (409 `overbook_limit`).
import { createHash } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AppointmentCard, CreateAppointmentRequest } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { appointmentTold } from '../messaging/index.ts';
import { chartToBook, isActiveDoctor, joinTreatingDoctor } from '../patients/index.ts';
import { bookingBranch, bookingType, typeListsRooms } from '../scheduling/index.ts';
import {
  type AppointmentRow,
  cardsOf,
  findAppointment,
  insertAppointment,
} from './appointment-store.ts';
import {
  assertCalendar,
  assertOverbook,
  type BookingReach,
  bookingReach,
  overbookReach,
  rolesIn,
} from './booking-access.ts';
import {
  isDeadlock,
  isDoubleBooking,
  isIdTaken,
  isMergedChart,
  withDeadlockRetry,
} from './db-errors.ts';
import { FOLLOW_UP_PORT, type FollowUpPort } from './follow-up-port.ts';
import { invalid, ofLength, type Place, type Placed, placeQueue, placeSlot } from './placement.ts';
import { PLAN_BOOKING_PORT, type PlanBookingPort } from './plan-booking-port.ts';
import { TODAY_CHANGES_PORT, type TodayChangesPort } from './today-port.ts';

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

/** A refusal a concurrent save of the same id may explain (then its replay answers). */
const CONFLICTS = new Set(['slot_taken', 'shift_full', 'overbook_limit', 'item_booked']);
const isConflict = (err: unknown): boolean =>
  isDoubleBooking(err) ||
  isIdTaken(err) ||
  isDeadlock(err) ||
  (err instanceof ApiError && CONFLICTS.has(err.code));

/** Who books: the scope, their reach and their roles in the booking's branch. */
interface Access {
  scope: RequestScope;
  reach: BookingReach;
  roles: readonly string[];
}

@Injectable()
export class BookingService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort,
    @Inject(FOLLOW_UP_PORT) private readonly followUps: FollowUpPort,
    @Inject(PLAN_BOOKING_PORT) private readonly plans: PlanBookingPort,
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
    /** The row this request wrote (none for a replay), for the board after commit. */
    let written: AppointmentRow[] = [];
    const attempt = () =>
      this.tenants.run(scope, async (tx) => {
        written = [];
        const stored = await findAppointment(tx, input.id);
        if (stored) return this.#replay(tx, access, stored, hash);
        if (!(await bookingBranch(tx, input.branchId))) throw new NotFoundException();
        await assertCalendar(tx, reach, scope.userId, input.doctorId);
        if (overbook) await assertOverbook(tx, overbook, scope.userId, input.doctorId);
        const chart = await chartToBook(tx, scope, access.roles, input.patientId);
        if (!chart) throw new NotFoundException();
        // «موعد متابعة» of one's own visit (A-07 criterion 18; slice A-07-06).
        const who = { scope, permissions, principal };
        const visitId = input.followUpOfVisitId;
        if (visitId !== undefined) {
          await this.followUps.assertBookable(tx, who, { visitId, patientId: chart.id });
        }
        // «حجز من الخطة» (B-02a criterion 23): their plans are held before the doctor's time is.
        const itemIds = input.planItemIds;
        if (itemIds !== undefined) {
          await this.plans.assertBookable(tx, who, { itemIds, patientId: chart.id });
        }
        const type = await bookingType(tx, input.typeId, input.doctorId, input.branchId);
        if (!type?.offered) throw invalid('body.typeId', 'not_offered');
        if (!(await isActiveDoctor(tx, input.doctorId))) {
          throw new ApiError(400, 'doctor_not_member');
        }
        const place: Place = {
          tx,
          tenantId: scope.tenantId,
          now: this.clock.now(),
          doctorId: input.doctorId,
          branchId: input.branchId,
          type: ofLength(type, input.durationMinutes),
          needsRoom: type.roomIds.length > 0 || (await typeListsRooms(tx, type.id)),
          roomId: input.roomId,
          overbook: input.overbook,
          moving: null,
        };
        const write = (into: Tx, placed: Placed) =>
          insertAppointment(
            into,
            scope,
            { ...this.#base(scope, input, hash), ...placed },
            requestId,
          );
        const row =
          input.start !== null
            ? await placeSlot(place, new Date(input.start), write)
            : await placeQueue(place, input.queue ?? { date: '', shiftId: '' }, write);
        await joinTreatingDoctor(tx, scope, chart.id, input.doctorId, requestId);
        if (visitId !== undefined) {
          await this.followUps.booked(tx, who, { visitId, appointmentId: row.id }, requestId);
        }
        if (itemIds !== undefined) {
          await this.plans.booked(tx, who, { itemIds, appointmentId: row.id });
        }
        // A-09-03: the confirmation and the reminders wait with the booking, or not at all.
        await appointmentTold(tx, 'booked', { row, now: this.clock.now() });
        written = [row];
        return this.#card(tx, row);
      });
    try {
      const card = await withDeadlockRetry(attempt);
      // A-05-05: a booking of today moves its occurrence's version (and signals), after commit.
      await this.today.changed(scope, written);
      return card;
    } catch (err) {
      // A save of the same id at the same moment won, or took the time or number this retry
      // wanted: answer as a replay of it (review N1).
      if (isConflict(err)) {
        const replayed = await this.tenants.run(scope, async (tx) => {
          const stored = await findAppointment(tx, input.id);
          return stored ? this.#replay(tx, access, stored, hash) : null;
        });
        if (replayed) return replayed;
      }
      if (isDoubleBooking(err) || isDeadlock(err)) throw new ApiError(409, 'slot_taken');
      // A chart merged while this booking waited for it (the merged-chart guard): gone.
      if (isMergedChart(err)) throw new NotFoundException();
      throw err;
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

  #base(scope: RequestScope, input: CreateAppointmentRequest, hash: string) {
    return {
      tenantId: scope.tenantId,
      id: input.id,
      patientId: input.patientId,
      memberId: input.doctorId,
      branchId: input.branchId,
      typeId: input.typeId,
      source: input.source,
      durationMinutes: input.durationMinutes ?? null,
      note: input.note === null || input.note === '' ? null : input.note,
      createHash: hash,
      createdBy: scope.userId,
      updatedBy: scope.userId,
    };
  }
}
