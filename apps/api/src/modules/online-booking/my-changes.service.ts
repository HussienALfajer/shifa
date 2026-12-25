// What a patient changes of their own booking (spec A-11a criteria 24, 37, 38, 53, 64; OD-266; slice
// A-11a-04): cancelled at once, or moved to another free time of the same doctor and type; where the
// doctor approves, the move is a request of its own that holds the new time while the old one stays.
// The account is locked, then the appointment, then the doctor's online times, as a booking does.
// A command sent again answers what the first one did.
import { createHash } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type CancelMyAppointmentRequest,
  type MoveMyAppointmentRequest,
  type MyAppointment,
  type NextFree,
  PATIENT_BOOKING_RULES,
} from '@shifa/contracts';
import { appointmentEvent, onlineBooking, type Tx } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import {
  type PatientPrincipal,
  patientScope,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  applyChange,
  assertFresh,
  cancelColumns,
  endAskedMove,
  findAppointment,
  hasPassed,
  insertAppointment,
  isIdTaken,
  isWaiting,
  lockAppointment,
  lockAskedMove,
  type Placed,
  TODAY_CHANGES_PORT,
  type TodayChangesPort,
  withDeadlockRetry,
} from '../appointments/index.ts';
import { addNotice, appointmentTold, settleReplies } from '../messaging/index.ts';
import { PatientAccounts } from '../patient-account/index.ts';
import {
  type FoundClinic,
  PublicSiteLimiter,
  PublicTimes,
  PublishedCopies,
} from '../public-page/index.ts';
import { signal } from '../realtime/index.ts';
import { assertChartBooks, assertDayFree, lockAccount } from './booked-chart.ts';
import { lockHolds } from './hold-store.ts';
import { MyPlaces } from './my-places.ts';
import { minesOf, myViews, type OnlineBookingRow } from './my-view.ts';
import { type Free, type OnlineChoice, onlineChoice, onlinePlace } from './online-choice.ts';
import { answerTo, placeFree, TimeGone } from './placing.ts';
import { changeUntil, decideBy } from './terms.ts';

/** Who changes what: the account's own appointment, found under its own role. */
export interface MyChange {
  patient: PatientPrincipal;
  id: string;
  source: 'web' | 'app';
  requestId: string;
}

interface Target {
  tx: Tx;
  scope: RequestScope;
  found: FoundClinic | null;
  row: AppointmentRow;
  booking: OnlineBookingRow;
  change: MyChange;
  now: Date;
}
/** The states an appointment went through, for the clinic's board after commit. */
type Changed = AppointmentRow[];

@Injectable()
export class MyChanges {
  readonly #limits = new PublicSiteLimiter();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(PublicTimes) private readonly times: PublicTimes,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort,
  ) {}

  cancel(change: MyChange, input: CancelMyAppointmentRequest): Promise<MyAppointment> {
    return this.#change(change, input.commandId, input.expectedUpdatedAt, (of) =>
      this.#cancel(of, input.commandId),
    );
  }

  async move(change: MyChange, input: MoveMyAppointmentRequest): Promise<MyAppointment> {
    try {
      return await this.#change(change, input.id, input.expectedUpdatedAt, (of) =>
        this.#move(of, input),
      );
    } catch (err) {
      if (isIdTaken(err)) throw new ApiError(409, 'appointment_id_taken');
      const nearest = () => this.#nearest(change, new Date(input.startsAt));
      throw await answerTo(err, { queue: false, nearest });
    }
  }

  async #change(
    change: MyChange,
    commandId: string,
    expectedUpdatedAt: string,
    work: (of: Target) => Promise<Changed>,
  ): Promise<MyAppointment> {
    const { patient, id } = change;
    const { accountId } = patient;
    this.#limits.take('holds', accountId, this.clock.now());
    const clinicId = await this.places.clinicOf(accountId, id);
    if (clinicId === null) throw new NotFoundException();
    const found = await this.copies.ofClinic(clinicId);
    const persons = await this.accounts.byId(accountId);
    // The clinic of an appointment the patient's own role found for this account.
    const scope = patientScope({ tenantId: clinicId, actor: 'patient' });
    let changed: Changed = [];
    const attempt = () =>
      this.tenants.run(scope, async (tx) => {
        changed = [];
        await lockAccount(tx, accountId);
        const row = await lockAppointment(tx, id);
        const [mine] = await minesOf(tx, accountId, [id]);
        if (!row || !mine) throw new NotFoundException();
        const now = this.clock.now();
        if (!(await isDone(tx, id, commandId))) {
          await assertFresh(tx, row, expectedUpdatedAt);
          changed = await work({ tx, scope, found, row, booking: mine.booking, change, now });
        }
        const mines = await minesOf(tx, accountId, [id]);
        const [view] = await myViews(tx, { found, mines, persons, now });
        if (!view) throw new Error('an appointment changed and not read');
        return view;
      });
    const view = await withDeadlockRetry(attempt);
    await this.today.changed(scope, changed);
    return view;
  }

  async #cancel(of: Target, commandId: string): Promise<Changed> {
    const { tx, scope, row, booking, change, now } = of;
    const { tenantId } = scope;
    const asked = isWaiting(row);
    if (row.status === 'cancelled' || row.status === 'done' || row.status === 'no_show') {
      throw new ApiError(409, 'too_late');
    }
    if (row.status !== 'booked' && row.status !== 'confirmed') {
      // In the clinic, reception changes it for everyone; called or not, the answer is true.
      const called = row.status === 'in_room' && row.queueNumber !== null;
      throw new ApiError(409, called ? 'already_called' : 'too_late');
    }
    const late = row.queueNumber === null && now > changeUntil(row.startsAt, booking.deadlineHours);
    // A request may be taken back for as long as it waits.
    if (hasPassed(row, now) || (late && !asked)) throw new ApiError(409, 'too_late');
    const ask = await endAskedMove(tx, tenantId, row.id, change.requestId);
    const written = await applyChange(
      tx,
      scope,
      row.id,
      {
        set: cancelColumns('patient_request', scope),
        kind: 'cancelled',
        event: 'appointment.cancelled',
        data: { reason: 'patient_request', source: change.source, commandId },
      },
      change.requestId,
    );
    await this.#settle(of, 'cancelled');
    if (asked) await signal(tx, tenantId, row.branchId, { kind: 'booking.requests' });
    else await appointmentTold(tx, 'cancelled', { row: written, before: row, now });
    await this.#notice(of, 'online_cancel');
    return [row, written, ...(ask ? [ask] : [])];
  }

  async #move(of: Target, input: MoveMyAppointmentRequest): Promise<Changed> {
    const { tx, scope, row, booking, change, now } = of;
    const startsAt = new Date(input.startsAt);
    if (await findAppointment(tx, input.id)) throw new ApiError(409, 'appointment_id_taken');
    if (row.queueNumber !== null) throw new ApiError(409, 'not_movable');
    if (row.status !== 'booked' && row.status !== 'confirmed') throw new ApiError(409, 'too_late');
    if (isWaiting(row) || (await lockAskedMove(tx, row.id))) {
      throw new ApiError(409, 'move_waiting');
    }
    if (booking.moves >= PATIENT_BOOKING_RULES.moves) throw new ApiError(409, 'moves_used');
    if (now > changeUntil(row.startsAt, booking.deadlineHours) || hasPassed(row, now)) {
      throw new ApiError(409, 'too_late');
    }
    // Online bookings of a doctor one at a time: the shift's limit counts each of them.
    await lockHolds(tx, scope.tenantId, row.memberId);
    const choice = await this.#choice(of, startsAt);
    if (!choice) throw new ApiError(409, 'online_off');
    await assertChartBooks(tx, row.patientId, row.branchId);
    if (overlapsOwn(row, startsAt, choice)) throw new ApiError(409, 'overlaps_own');
    const who = {
      accountId: change.patient.accountId,
      personId: booking.personId,
      patientId: row.patientId,
    };
    const { memberId } = row;
    await assertDayFree(tx, who, { memberId, startsAt, zone: choice.zone, moving: row.id });
    const { free } = choice;
    if (!free || !choice.inOffer) throw new TimeGone(false);
    return choice.rule.approval ? this.#ask(of, input, free) : this.#moveNow(of, input, free);
  }

  /** The new time at once; the old one is free in the same transaction. */
  async #moveNow(of: Target, input: MoveMyAppointmentRequest, free: Free): Promise<Changed> {
    const { tx, scope, row, booking, change, now } = of;
    const write = (into: Tx, placed: Placed) =>
      applyChange(
        into,
        scope,
        row.id,
        {
          set: { ...placed, status: 'booked', confirmedChannel: null },
          kind: 'rescheduled',
          event: 'appointment.rescheduled',
          data: {
            from: row.startsAt.toISOString(),
            ...(row.status === 'confirmed' ? { fromStatus: 'confirmed' } : {}),
            overbooked: false,
            source: change.source,
            commandId: input.id,
          },
        },
        change.requestId,
      );
    const written = await placeFree(tx, { ...this.#where(of, free), moving: row.id }, write);
    await countMove(tx, booking);
    await this.#settle(of, 'moved');
    await appointmentTold(tx, 'moved', { row: written, before: row, now });
    await this.#notice(of, 'online_move');
    return [row, written];
  }

  /** The new time held for the clinic to answer, while the appointment keeps its own. */
  async #ask(of: Target, input: MoveMyAppointmentRequest, free: Free): Promise<Changed> {
    const { tx, scope, row, change, now } = of;
    const { tenantId, userId } = scope;
    const { requestId, source } = change;
    const by = decideBy({ startsAt: free.startsAt, keeps: row.startsAt }, now);
    // Nobody could answer in time.
    if (by <= now) throw new ApiError(409, 'too_late');
    const write = (into: Tx, placed: Placed) =>
      insertAppointment(
        into,
        scope,
        {
          ...placed,
          id: input.id,
          tenantId,
          patientId: row.patientId,
          memberId: row.memberId,
          branchId: row.branchId,
          typeId: row.typeId,
          source,
          approval: 'waiting',
          decideBy: by,
          moveOfId: row.id,
          createHash: createHash('sha256').update(`${row.id} ${input.startsAt}`).digest('hex'),
          createdBy: userId,
          updatedBy: userId,
        },
        requestId,
      );
    const asked = await placeFree(tx, this.#where(of, free), write);
    const written = await applyChange(
      tx,
      scope,
      row.id,
      {
        set: {},
        kind: 'move_requested',
        event: 'appointment.move_requested',
        data: { to: asked.startsAt.toISOString(), source, commandId: input.id },
      },
      requestId,
    );
    await this.#notice({ ...of, row: asked }, 'booking_request');
    await signal(tx, tenantId, row.branchId, { kind: 'booking.requests' });
    return [written, asked];
  }

  #choice(of: Target, startsAt: Date): Promise<OnlineChoice | null> {
    const { tx, scope, found, row } = of;
    const at = onlinePlace(found, row);
    if (!at) return Promise.resolve(null);
    // Its own time is free for a move of it; whether it may be asked for is overlapsOwn()'s.
    return onlineChoice(tx, scope, this.times, {
      at,
      typeId: row.typeId,
      wanted: { startsAt },
      apart: { moving: row.id },
    });
  }

  #where({ scope, row, now }: Target, free: Free) {
    const { memberId: doctorId, branchId, typeId } = row;
    return { tenantId: scope.tenantId, now, doctorId, branchId, typeId, free };
  }

  /** What the patient wrote of the old time is answered by what they did themselves. */
  #settle({ tx, scope, row, now }: Target, outcome: 'cancelled' | 'moved'): Promise<void> {
    const { tenantId } = scope;
    return settleReplies(tx, { tenantId, appointmentId: row.id, outcome, userId: null, now });
  }

  #notice(
    { tx, scope, row, now }: Target,
    kind: 'online_cancel' | 'online_move' | 'booking_request',
  ): Promise<void> {
    const { tenantId } = scope;
    return addNotice(tx, {
      tenantId,
      kind,
      branchId: row.branchId,
      appointmentId: row.id,
      at: now,
    });
  }

  /** The nearest free times for a move, read after the refused one. */
  async #nearest({ patient, id }: MyChange, startsAt: Date): Promise<NextFree[]> {
    const { accountId } = patient;
    const clinicId = await this.places.clinicOf(accountId, id);
    if (clinicId === null) return [];
    const found = await this.copies.ofClinic(clinicId);
    const scope = patientScope({ tenantId: clinicId, actor: 'patient' });
    return this.tenants.read(scope, async (tx) => {
      const row = await findAppointment(tx, id);
      const at = row ? onlinePlace(found, row) : null;
      if (!row || !at) return [];
      const choice = await onlineChoice(tx, scope, this.times, {
        at,
        typeId: row.typeId,
        wanted: { startsAt },
        apart: { moving: id, keeps: true },
      });
      return choice ? choice.nearest() : [];
    });
  }
}

/** Whether this very command was done before, its answer lost on the way. */
async function isDone(tx: Tx, appointmentId: string, commandId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: appointmentEvent.id })
    .from(appointmentEvent)
    .where(
      and(
        eq(appointmentEvent.appointmentId, appointmentId),
        sql`${appointmentEvent.data} ->> 'commandId' = ${commandId}`,
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function countMove(tx: Tx, booking: OnlineBookingRow): Promise<void> {
  await tx
    .update(onlineBooking)
    .set({ moves: booking.moves + 1 })
    .where(eq(onlineBooking.appointmentId, booking.appointmentId));
}

/**
 * The time it already has is no move; and where the clinic must answer first, both times are held
 * at once, so the new one may not touch the old.
 */
function overlapsOwn(row: AppointmentRow, startsAt: Date, { type, rule }: OnlineChoice): boolean {
  if (startsAt.getTime() === row.startsAt.getTime()) return true;
  const until = startsAt.getTime() + (type.durationMinutes + type.bufferMinutes) * 60_000;
  return rule.approval && startsAt < row.bufferUntil && row.startsAt.getTime() < until;
}
