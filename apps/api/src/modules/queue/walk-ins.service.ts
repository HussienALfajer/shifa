// «مراجع بدون موعد» (spec A-05 criteria 5–7, 30, 38; SCH-16; slice A-05-03; contract rows "Doctors
// in a shift now" and "Add"). The options: each doctor of the branch the member reaches with a
// shift today, available only while it is live (`before_shift` with its start, or `ended`), and
// where a walk-in would go (walk-in-place.ts). A walk-in, in one transaction: `queue.manage` in the
// branch (403 `branch_not_held` or `forbidden`; a doctor their own queue, 404 for another's), the
// doctor's live shift (409 `no_shift_now`), the chart (a new one through A-03's registration,
// `patients.manage`, or one the member sees), the appointment (source `walk_in`, waiting, no room:
// in a queue shift the occurrence's next number, past the capacity if need be; in a slot shift the
// type's duration from now, holding no calendar time, OD-174), its entry with the ticket number and
// the place the rule gives it now (OD-175), history `created` and `arrived`, audit
// `appointment.created` and `queue.walk_in` (ids and numbers). The command id is the
// appointment's id, so a repeat answers the same walk-in.
import { createHash } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AddWalkInRequest,
  AddWalkInResult,
  QueueMoveResult,
  QueueWalkInDoctor,
  QueueWalkInOptions,
  Ticket,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  insertAppointment,
  isIdTaken,
  lockAppointment,
  type QueueActor,
  type ShiftHours,
  takeNumber,
  writeQueueNote,
} from '../appointments/index.ts';
import { ChartHashKey, TicketLinks } from '../identity/index.ts';
import {
  isChartIdTaken,
  joinTreatingDoctor,
  memberAccessOf,
  queueCharts,
  walkInChart,
} from '../patients/index.ts';
import { bookingType, branchDoctors, todayIn } from '../scheduling/index.ts';
import { assertDevice, assertManage, type Reach, viewReach, type Who } from './access.ts';
import { placeOnArrival } from './arrivals.ts';
import { walkInTiming } from './call-facts.ts';
import { answerOf } from './command.ts';
import { branchZone, type DayOccurrence, occurrenceOfRow, occurrencesOn } from './day.ts';
import { bumpOccurrence, claimCommand, sessionDevice, writeArrival } from './queue-store.ts';
import { buildTicket, mintTicket } from './tickets.ts';
import { walkInPlace } from './walk-in-place.ts';

/** The first occurrence whose hours answer to `test`, with those hours. */
function hoursIn(list: readonly DayOccurrence[], test: (h: ShiftHours) => boolean) {
  for (const o of list) {
    const hours = o.hours.find(test);
    if (hours) return { o, hours };
  }
  return undefined;
}

const liveAt = (now: Date) => (h: ShiftHours) => h.start <= now && now < h.end;

@Injectable()
export class WalkInsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TicketLinks) private readonly links: TicketLinks,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
  ) {}

  options(who: Who, branchId: string): Promise<QueueWalkInOptions> {
    return this.tenants.run(who.scope, async (tx) => {
      const { here } = who.permissions.rolesGranting(who.principal, 'queue.manage', branchId);
      if (here.length === 0) throw new NotFoundException();
      const reach = await viewReach(tx, who, branchId);
      const zone = await branchZone(tx, branchId);
      const now = this.clock.now();
      const today = todayIn(zone, this.clock);
      const doctors: QueueWalkInDoctor[] = [];
      for (const d of await this.#doctors(tx, branchId, reach)) {
        const list = await occurrencesOn(tx, who.scope.tenantId, d.memberId, branchId, zone, today);
        const live = hoursIn(list, liveAt(now));
        // The next shift, or the doctor's return from a leave inside this one.
        const next = live ? undefined : hoursIn(list, (h) => now < h.start);
        const o = (live ?? next)?.o ?? list.at(-1);
        if (!o) continue;
        const place = await walkInPlace(tx, o, now);
        const shown = reach.visible ? await reach.visible(place.after) : null;
        const charts = await queueCharts(tx, place.after);
        const timing = await walkInTiming(tx, o, now, place.after.length);
        const available = live !== undefined;
        doctors.push({
          memberId: d.memberId,
          name: d.name,
          queueId: o.queueId,
          room: timing.room,
          mode: o.mode,
          available,
          reason: available ? null : next ? 'before_shift' : 'ended',
          startsAt: next?.hours.start.toISOString() ?? null,
          ahead: place.after.length,
          // Only while a walk-in can be added (the shift is live).
          expectedAt: available ? timing.expectedAt : null,
          delayMinutes: timing.delayMinutes,
          placeAfter: place.after
            .filter((id) => shown === null || shown.has(id))
            .map((id) => charts.get(id)?.displayName ?? ''),
          rule: { rule: place.rule.rule, n: place.rule.n },
          nextNumber: place.nextNumber,
          overCapacity: place.overCapacity,
        });
      }
      return { doctors };
    });
  }

  /**
   * A command id that names an appointment already (another booking's id) answers 409
   * `command_id_taken`; a chart's client id taken by a registration at the same moment 409
   * `patient_id_taken` (security review N4).
   */
  async add(who: Who, body: AddWalkInRequest, requestId: string): Promise<AddWalkInResult> {
    try {
      return await this.#add(who, body, requestId);
    } catch (err) {
      if (isIdTaken(err)) throw new ApiError(409, 'command_id_taken');
      if (isChartIdTaken(err)) throw new ApiError(409, 'patient_id_taken');
      throw err;
    }
  }

  #add(who: Who, body: AddWalkInRequest, requestId: string): Promise<AddWalkInResult> {
    return this.tenants.run(who.scope, (tx) => this.addIn(tx, who, body, requestId));
  }

  /**
   * A walk-in in the caller's transaction (A-05-09: offline too, where `dayAt`, the command's
   * bounded device time, decides the day and the live shift; numbers still come in upload order).
   * A command id or chart id taken throws the database's error (the caller maps it).
   */
  async addIn(
    tx: Tx,
    who: Who,
    body: AddWalkInRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<AddWalkInResult> {
    const chart = chartOf(body);
    const { here, elsewhere } = who.permissions.rolesGranting(
      who.principal,
      'queue.manage',
      body.branchId,
    );
    if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
    if ('newPatient' in chart && !who.permissions.holds(who.principal, 'patients.manage')) {
      throw new ApiError(403, 'forbidden');
    }
    const reach = await viewReach(tx, who, body.branchId);
    const doctors = await this.#doctors(tx, body.branchId, reach);
    if (!doctors.some((d) => d.memberId === body.doctorMemberId)) throw new NotFoundException();
    const device = await sessionDevice(tx, who.principal.sessionId);
    if (body.deviceId !== undefined && body.deviceId !== device?.id) {
      throw new ApiError(403, 'device_mismatch');
    }
    assertDevice(reach, body.doctorMemberId, device);
    const now = this.clock.now();
    const actor: QueueActor = {
      tenantId: who.scope.tenantId,
      userId: who.scope.userId,
      deviceId: device?.id ?? null,
      deviceTime: new Date(body.deviceTime),
      requestId,
      at: now,
    };
    const claim = await claimCommand(tx, actor, body.commandId, 'walk_in', body.commandId);
    if (claim === 'taken') throw new ApiError(409, 'command_id_taken');
    if (claim === 'replay') return this.#replay(tx, who, body);
    const zone = await branchZone(tx, body.branchId);
    const at = dayAt ?? now;
    const today = todayIn(zone, { now: () => at });
    const list = await occurrencesOn(
      tx,
      who.scope.tenantId,
      body.doctorMemberId,
      body.branchId,
      zone,
      today,
    );
    // A device offline did not hear of a leave since: who got a ticket in it keeps the place.
    const inLeave = dayAt && list.find((x) => x.start <= at && at < x.end);
    const back = inLeave && hoursIn([inLeave], (h) => at < h.start);
    const live = hoursIn(list, liveAt(at)) ?? back;
    if (!live) throw new ApiError(409, 'no_shift_now');
    const { o, hours } = live;
    const type = await bookingType(tx, body.typeId, body.doctorMemberId, body.branchId);
    if (!type?.offered) {
      throw new RequestValidationError([
        { path: 'body.typeId', code: 'custom', reason: 'not_offered' },
      ]);
    }
    const access = memberAccessOf(who.permissions, who.principal, who.scope);
    const patient = await walkInChart(
      tx,
      who.scope,
      access,
      chart,
      now,
      requestId,
      this.hashKey.key,
    );
    // The doctor treats the chart now, as a booking makes it (A-03 criterion 10; review N5).
    await joinTreatingDoctor(tx, who.scope, patient.id, body.doctorMemberId, requestId);
    const manageReach = await assertManage(tx, who, body.branchId, body.doctorMemberId, patient.id);
    const { rule } = await bumpOccurrence(tx, actor, o);
    const number =
      o.mode === 'queue'
        ? await takeNumber(tx, who.scope.tenantId, o.memberId, o.branchId, o.date, o.shiftStart)
        : null;
    const ends = new Date(at.getTime() + type.durationMinutes * 60_000);
    const row = await insertAppointment(
      tx,
      who.scope,
      {
        tenantId: who.scope.tenantId,
        id: body.commandId,
        patientId: patient.id,
        memberId: o.memberId,
        branchId: o.branchId,
        typeId: type.id,
        startsAt: number === null ? at : hours.start,
        endsAt: number === null ? ends : hours.end,
        bufferUntil: number === null ? ends : hours.end,
        status: 'waiting',
        source: 'walk_in',
        ...(number === null
          ? {}
          : {
              queueDate: o.date,
              queueShiftStart: hours.shiftStart,
              queueNumber: number,
              queueExpectedAt: now,
            }),
        createHash: hashOf(body),
        createdBy: who.scope.userId,
        updatedBy: who.scope.userId,
      },
      requestId,
    );
    const ticket =
      number ??
      (await takeNumber(tx, who.scope.tenantId, o.memberId, o.branchId, o.date, o.shiftStart));
    const placedAfter = await placeOnArrival(tx, row, o, rule, ticket, now);
    await writeArrival(tx, actor, row.id, o.queueId, ticket, placedAfter);
    await writeQueueNote(tx, actor, row.id, {
      kind: 'arrived',
      event: 'queue.walk_in',
      data: { ticketNumber: ticket, newChart: 'newPatient' in chart },
    });
    const answer = await answerOf(tx, who.scope.tenantId, manageReach, row, o, now);
    const printed = await this.#ticket(tx, who, row.id, row.branchId, o, zone, answer, now);
    return { ...answer, patient, ticket: printed };
  }

  /** The walk-in's ticket (A-05-07): its token recorded once, the ticket as the card shows it. */
  async #ticket(
    tx: Tx,
    who: Who,
    appointmentId: string,
    branchId: string,
    o: DayOccurrence,
    zone: string,
    answer: QueueMoveResult,
    now: Date,
  ): Promise<Ticket> {
    const tenantId = who.scope.tenantId;
    const token = await mintTicket(tx, this.links, tenantId, appointmentId, o, zone, now);
    return buildTicket(tx, this.links, { tenantId, branchId, token, ...answer, now, copy: false });
  }

  /** The walk-in a command id made before, as the member reads it now. */
  async #replay(tx: Tx, who: Who, body: AddWalkInRequest): Promise<AddWalkInResult> {
    const row = await lockAppointment(tx, body.commandId);
    if (!row) throw new NotFoundException();
    // The same command for another walk-in is not a replay (security review N3).
    if (row.createHash !== hashOf(body)) throw new ApiError(409, 'command_id_taken');
    const reach = await assertManage(tx, who, row.branchId, row.memberId, row.patientId);
    const zone = await branchZone(tx, row.branchId);
    const o = await occurrenceOfRow(tx, who.scope.tenantId, row, zone);
    const now = this.clock.now();
    const answer = await answerOf(tx, who.scope.tenantId, reach, row, o, now);
    const { id: patientId, fileNumber } = answer.entry.patient;
    const ticket = await this.#ticket(tx, who, row.id, row.branchId, o, zone, answer, now);
    return { ...answer, patient: { id: patientId, fileNumber }, ticket };
  }

  /** The branch's doctors the member reaches (a doctor their own). */
  async #doctors(tx: Tx, branchId: string, reach: Reach) {
    const all = await branchDoctors(tx, branchId);
    return reach.reach === 'own' ? all.filter((d) => d.memberId === reach.me) : all;
  }
}

/** The walk-in's chart: `patientId` or `newPatient`, exactly one (400 otherwise). */
function chartOf(body: AddWalkInRequest) {
  if (body.newPatient !== undefined && body.patientId === undefined) {
    return { newPatient: body.newPatient };
  }
  if (body.patientId !== undefined && body.newPatient === undefined) {
    return { patientId: body.patientId };
  }
  throw new RequestValidationError([{ path: 'body.patientId', code: 'custom' }]);
}

/** sha256 of what the walk-in was for (the appointment's create hash). */
function hashOf(body: AddWalkInRequest): string {
  const what = {
    branchId: body.branchId,
    doctorMemberId: body.doctorMemberId,
    typeId: body.typeId,
    patientId: body.patientId ?? body.newPatient?.id ?? null,
  };
  return createHash('sha256').update(JSON.stringify(what)).digest('hex');
}
