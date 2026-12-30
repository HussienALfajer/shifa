// The appointment's detail and its changes (spec A-04 criteria 15, 17, 20, 34, 35; slice A-04-05
// part 1): `GET /appointments/:id`, confirm, cancel and reschedule. Who: the detail reads with
// `appointments.view` (a doctor their own: another doctor's answers 404, OD-155; every other role
// every doctor's, another branch's read-only); a change needs `appointments.manage` in the
// appointment's branch (403 `branch_not_held` in another; a doctor their own calendar, 404 for
// another's). A change locks the row (`SELECT … FOR UPDATE`), then answers 409
// `appointment_cancelled`, 409 `stale` (who and when), and 409 `appointment_past` or `conflict`
// from the table of allowed moves (lifecycle.ts), in that order. A reschedule keeps the id: the row
// is updated in place through the booking's placement, so the exclusion constraints free the old
// range and check the new one in one statement; a queue move takes the next number of its new
// occurrence (the old one is never given again), and another type in its own shift keeps it. Each
// change writes one history row and one audit row (codes, ids and instants only).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AppointmentAllowed,
  type AppointmentDetail,
  type CancelAppointmentRequest,
  type CancelledAppointment,
  type ConfirmAppointmentRequest,
  type FreedPlace,
  type RescheduleAppointmentRequest,
  timeOf,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  appointmentTold,
  assertAnswers,
  sameForPatient,
  settleReplies,
} from '../messaging/index.ts';
import {
  chartForDetail,
  type DetailChart,
  isActiveDoctor,
  joinTreatingDoctor,
} from '../patients/index.ts';
import {
  appointmentBranch,
  bookingType,
  DEFAULT_TIME_ZONE,
  memberOfUser,
  typeListsRooms,
} from '../scheduling/index.ts';
import { type AppointmentRow, findAppointment } from './appointment-store.ts';
import { isWaiting } from './approval.ts';
import { endAskedMove, turnToEndMove } from './asked-move.ts';
import {
  assertCalendar,
  assertOverbook,
  bookingReach,
  manageReachOrNull,
  overbookReach,
  rolesIn,
  viewReach,
} from './booking-access.ts';
import { isDeadlock, isDoubleBooking, isMergedChart, withDeadlockRetry } from './db-errors.ts';
import { allowedMoves, hasPassed, type LifecycleAction, refusalOf } from './lifecycle.ts';
import {
  applyChange,
  assertFresh,
  type Change,
  cancelColumns,
  confirmColumns,
  detailOf,
  lockAppointment,
} from './lifecycle-store.ts';
import { onlineOf, similarSeen } from './online-detail.ts';
import { invalid, ofLength, type Place, type Placed, placeQueue, placeSlot } from './placement.ts';
import { queueDayOf } from './queue-day.ts';
import { TODAY_CHANGES_PORT, type TodayChangesPort } from './today-port.ts';

const NONE: AppointmentAllowed = {
  confirm: false,
  reschedule: false,
  cancel: false,
  arrive: false,
  noShow: false,
};

/** Who acts: the scope, the principal and the permission check. */
interface Actor {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** What each change makes of a reply that waited. */
const OUTCOME = { confirm: 'confirmed', cancel: 'cancelled', reschedule: 'moved' } as const;

/** The doctor's time a cancellation gives back, for another patient (A-09 criterion 55). */
function freedBy(row: AppointmentRow, now: Date): FreedPlace | null {
  const held = row.queueNumber === null && !row.overbooked && row.source !== 'walk_in';
  if (!held || hasPassed(row, now)) return null;
  return {
    doctorId: row.memberId,
    startsAt: row.startsAt.toISOString(),
    minutes: Math.round((row.endsAt.getTime() - row.startsAt.getTime()) / 60_000),
  };
}

/** A queue booking sent back to the doctor and shift it is in already (audit SCH-07). */
const inOwnShift = (row: AppointmentRow, input: RescheduleAppointmentRequest): boolean =>
  input.queue !== null &&
  input.roomId === null &&
  input.doctorId === row.memberId &&
  input.queue.date === row.queueDate &&
  row.queueShiftStart !== null &&
  input.queue.shiftId === timeOf(row.queueShiftStart);

/** A change once the row is locked and its checks passed: what it writes. */
type Plan = (tx: Tx, row: AppointmentRow) => Promise<AppointmentRow>;

@Injectable()
export class LifecycleService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort,
  ) {}

  detail(actor: Actor, id: string): Promise<AppointmentDetail> {
    const reach = viewReach(actor.permissions, actor.principal);
    return this.tenants.run(actor.scope, async (tx) => {
      const row = await findAppointment(tx, id);
      if (!row) throw new NotFoundException();
      await assertCalendar(tx, reach, actor.scope.userId, row.memberId);
      return this.#detail(tx, actor, row, await this.#chart(tx, actor, row));
    });
  }

  confirm(actor: Actor, id: string, input: ConfirmAppointmentRequest, requestId: string) {
    return this.#change(actor, id, 'confirm', { ...input, requestId }, (tx, row) =>
      applyChange(
        tx,
        actor.scope,
        row.id,
        {
          set: confirmColumns(input.channel),
          kind: 'confirmed',
          event: 'appointment.confirmed',
          data: { channel: input.channel },
        },
        requestId,
      ),
    );
  }

  async cancel(
    actor: Actor,
    id: string,
    input: CancelAppointmentRequest,
    requestId: string,
  ): Promise<CancelledAppointment> {
    let freed: FreedPlace | null = null;
    const detail = await this.#change(actor, id, 'cancel', { ...input, requestId }, (tx, row) => {
      freed = freedBy(row, this.clock.now());
      return applyChange(
        tx,
        actor.scope,
        row.id,
        {
          set: cancelColumns(input.reason, actor.scope),
          kind: 'cancelled',
          event: 'appointment.cancelled',
          data: { reason: input.reason },
        },
        requestId,
      );
    });
    return { ...detail, freed };
  }

  reschedule(actor: Actor, id: string, input: RescheduleAppointmentRequest, requestId: string) {
    return this.#change(actor, id, 'reschedule', { ...input, requestId }, (tx, row) =>
      this.#move(tx, actor, row, input, requestId),
    );
  }

  /** The row locked and checked, the change written, the detail answered (a deadlock retried). */
  async #change(
    actor: Actor,
    id: string,
    action: LifecycleAction,
    {
      expectedUpdatedAt,
      replyId,
      requestId,
      doctorId: toDoctor,
    }: {
      expectedUpdatedAt: string;
      replyId?: string | undefined;
      requestId: string;
      /** Whom a reschedule goes to. */
      doctorId?: string;
    },
    plan: Plan,
  ): Promise<AppointmentDetail> {
    const view = viewReach(actor.permissions, actor.principal);
    /** The states before and after, for the board after commit. */
    let changed: AppointmentRow[] = [];
    const attempt = () =>
      this.tenants.run(actor.scope, async (tx) => {
        changed = [];
        const row = await lockAppointment(tx, id);
        if (!row) throw new NotFoundException();
        await assertCalendar(tx, view, actor.scope.userId, row.memberId);
        const reach = bookingReach(actor.permissions, actor.principal, row.branchId);
        await assertCalendar(tx, reach, actor.scope.userId, row.memberId);
        const chart = await this.#chart(tx, actor, row);
        // A-09-04: two members on one request: the second hears who was first, whatever changed.
        if (replyId !== undefined) {
          await assertAnswers(tx, actor, { replyId, appointmentId: id, branchId: row.branchId });
        }
        if (row.status === 'cancelled') throw new ApiError(409, 'appointment_cancelled');
        await assertFresh(tx, row, expectedUpdatedAt);
        const refusal = refusalOf(row.status, action, hasPassed(row, this.clock.now()));
        if (refusal) throw new ApiError(409, refusal);
        // A-11a-04: a request is accepted or declined, nothing else; and a move the patient asked for
        // ends here, before the plan, which may want that very time.
        if (isWaiting(row)) throw new ApiError(409, 'conflict');
        if (action !== 'confirm') {
          await turnToEndMove(tx, actor.scope.tenantId, { originalId: id, toDoctor });
          await endAskedMove(tx, actor.scope.tenantId, id, requestId);
        }
        const written = await plan(tx, row);
        const now = this.clock.now();
        // Another room or type alone decides nothing of what the patient asked.
        if (action !== 'reschedule' || !sameForPatient(row, written)) {
          await settleReplies(tx, {
            tenantId: actor.scope.tenantId,
            appointmentId: id,
            outcome: OUTCOME[action],
            userId: actor.scope.userId,
            now,
          });
        }
        // A-09-03: what still waited of the old state goes, and the patient hears of the new one.
        if (action !== 'confirm') {
          const event = action === 'cancel' ? 'cancelled' : 'moved';
          await appointmentTold(tx, event, { row: written, before: row, now });
        }
        changed = [row, written];
        return this.#detail(tx, actor, written, chart);
      });
    try {
      const detail = await withDeadlockRetry(attempt);
      // A-05-05: today's board moves (and signals) for the old and the new day's occurrence,
      // after commit.
      await this.today.changed(actor.scope, changed);
      return detail;
    } catch (err) {
      if (isDoubleBooking(err) || isDeadlock(err)) throw new ApiError(409, 'slot_taken');
      if (isMergedChart(err)) throw new NotFoundException();
      throw err;
    }
  }

  /** The reschedule: the new doctor and type checked, then placed with the row as `moving`. */
  async #move(
    tx: Tx,
    actor: Actor,
    row: AppointmentRow,
    input: RescheduleAppointmentRequest,
    requestId: string,
  ): Promise<AppointmentRow> {
    const { scope, permissions, principal } = actor;
    const reach = bookingReach(permissions, principal, row.branchId);
    await assertCalendar(tx, reach, scope.userId, input.doctorId);
    if (input.overbook) {
      const overbook = overbookReach(permissions, principal, row.branchId, reach);
      await assertOverbook(tx, overbook, scope.userId, input.doctorId);
    }
    const type = await bookingType(tx, input.typeId, input.doctorId, row.branchId);
    if (!type?.offered) throw invalid('body.typeId', 'not_offered');
    if (!(await isActiveDoctor(tx, input.doctorId))) throw new ApiError(400, 'doctor_not_member');
    const place: Place = {
      tx,
      tenantId: scope.tenantId,
      now: this.clock.now(),
      doctorId: input.doctorId,
      branchId: row.branchId,
      // Its own length goes with it, whatever type it has now.
      type: ofLength(type, row.durationMinutes),
      needsRoom: type.roomIds.length > 0 || (await typeListsRooms(tx, type.id)),
      roomId: input.roomId,
      overbook: input.overbook,
      moving: row.id,
    };
    const write = (into: Tx, placed: Placed) =>
      applyChange(into, scope, row.id, this.#moved(row, input, placed), requestId);
    // Its own shift again is no move: the number the patient was told stays theirs (criterion 34).
    if (inOwnShift(row, input)) {
      return applyChange(tx, scope, row.id, this.#retyped(row, input.typeId), requestId);
    }
    const moved =
      input.start !== null
        ? await placeSlot(place, new Date(input.start), write)
        : await placeQueue(place, input.queue ?? { date: '', shiftId: '' }, write);
    if (input.doctorId !== row.memberId) {
      await joinTreatingDoctor(tx, scope, row.patientId, input.doctorId, requestId);
    }
    return moved;
  }

  /**
   * The reschedule's columns, history and audit data (where it came from; numbers; ids). A
   * confirmed appointment returns to `booked` (OD-162): the patient confirmed the old time; its
   * confirmation stays in the history and the channel is cleared with the status here (the
   * A-04-05 CHECK would allow a booked row to keep one: this code is what clears it).
   */
  #moved(row: AppointmentRow, input: RescheduleAppointmentRequest, placed: Placed): Change {
    const wasConfirmed = row.status === 'confirmed';
    const data: Record<string, string | number | boolean | null> = {
      from: row.startsAt.toISOString(),
      ...(wasConfirmed ? { fromStatus: 'confirmed' } : {}),
      overbooked: placed.overbooked,
      ...(row.queueNumber === null ? {} : { fromQueueNumber: row.queueNumber }),
      ...(placed.queueNumber === null ? {} : { queueNumber: placed.queueNumber }),
      ...(input.doctorId === row.memberId ? {} : { doctorId: input.doctorId }),
      ...(input.typeId === row.typeId ? {} : { typeId: input.typeId }),
    };
    return {
      set: {
        ...placed,
        memberId: input.doctorId,
        typeId: input.typeId,
        ...(wasConfirmed ? { status: 'booked' as const, confirmedChannel: null } : {}),
      },
      kind: 'rescheduled',
      event: 'appointment.rescheduled',
      data,
    };
  }

  /** Another type in the same queue shift: number, expected time and confirmation stay. */
  #retyped(row: AppointmentRow, typeId: string): Change {
    return {
      set: { typeId },
      kind: 'rescheduled',
      event: 'appointment.rescheduled',
      data: {
        from: row.startsAt.toISOString(),
        overbooked: row.overbooked,
        fromQueueNumber: row.queueNumber,
        queueNumber: row.queueNumber,
        ...(typeId === row.typeId ? {} : { typeId }),
      },
    };
  }

  /** The chart when the member may see it ("my patients only"), else 404. */
  async #chart(tx: Tx, actor: Actor, row: AppointmentRow): Promise<DetailChart> {
    const chart = await chartForDetail(
      tx,
      actor.scope,
      // The roles in the appointment's branch, as A-03's reads of a chart (review N1).
      rolesIn(actor.principal, row.branchId),
      row.patientId,
    );
    if (!chart) throw new NotFoundException();
    return chart;
  }

  async #detail(
    tx: Tx,
    actor: Actor,
    row: AppointmentRow,
    chart: DetailChart,
  ): Promise<AppointmentDetail> {
    const branch = await appointmentBranch(tx, row.branchId);
    const manages = await this.#manages(tx, actor, row);
    const now = this.clock.now();
    const day = await queueDayOf(tx, row, branch?.timeZone ?? DEFAULT_TIME_ZONE, now);
    const queue = await this.#managesQueue(tx, actor, row);
    const allowed = {
      ...(manages && !isWaiting(row) ? allowedMoves(row.status, hasPassed(row, now)) : NONE),
      arrive: queue && day.arrive,
      noShow: queue && day.noShow,
    };
    // The phone is for those who call about the appointment: who manages it (security review
    // L2); the accountant, a support session and another branch's reader get none.
    const shown = manages ? chart : { ...chart, contactPhone: null };
    return detailOf(tx, row, shown, allowed, branch?.phone ?? null, {
      ...day,
      online: await onlineOf(tx, row, { named: actor.principal.support === undefined }),
      similar: await this.#similar(tx, actor, row),
      now,
    });
  }

  /** «ملف مشابه» (A-11a-04): for who answers requests here and may see that chart too. */
  async #similar(tx: Tx, actor: Actor, row: AppointmentRow): Promise<AppointmentDetail['similar']> {
    const found = await similarSeen(tx, actor, row.branchId, [row.patientId]);
    return found.get(row.patientId) ?? null;
  }

  /** Whether the member may move this appointment in the queue (`queue.manage`, A-05). */
  async #managesQueue(tx: Tx, actor: Actor, row: AppointmentRow): Promise<boolean> {
    if (actor.principal.support) return false;
    const { here } = actor.permissions.rolesGranting(actor.principal, 'queue.manage', row.branchId);
    if (here.length === 0) return false;
    if (!here.every((role) => role === 'doctor')) return true;
    return (await memberOfUser(tx, actor.scope.userId)) === row.memberId;
  }

  /** Whether the member may change this appointment: their reach in its branch and calendar. */
  async #manages(tx: Tx, actor: Actor, row: AppointmentRow): Promise<boolean> {
    const reach = manageReachOrNull(actor.permissions, actor.principal, row.branchId);
    if (reach === null) return false;
    return reach === 'all' || (await memberOfUser(tx, actor.scope.userId)) === row.memberId;
  }
}
