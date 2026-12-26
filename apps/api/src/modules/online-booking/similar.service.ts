// «ملف مشابه» (spec A-11a criteria 20, 40; A-11b criterion 8; slice A-11a-04): the chart an online
// booking made beside the one it looks like, for a member who answers requests and may see both. The
// read is logged as both charts opened. Until the first visit the bookings can go to the existing
// chart; a chart that holds anything more is merged by A-03. The patient is told nothing of it.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  JoinedPatient,
  JoinOnlinePatient,
  KeepOnlinePatient,
  SimilarCharts,
} from '@shifa/contracts';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, max, notInArray } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { cardsOf, withDeadlockRetry } from '../appointments/index.ts';
import { ChartHashKey } from '../identity/index.ts';
import {
  chartPair,
  chartViewRow,
  comparedChart,
  joinOnlineChart,
  keepOnlineChart,
  memberAccessOf,
  onlineChartOf,
  onlyBooked,
  writeChartView,
} from '../patients/index.ts';
import { appointmentBranch, DEFAULT_TIME_ZONE, wallClockOf } from '../scheduling/index.ts';
import type { Member } from './requests.service.ts';

/** What an appointment may be on a chart that nobody has seen yet. */
const NOT_SEEN = ['booked', 'confirmed', 'no_show', 'cancelled'] as const;
const ACTIVE = ['booked', 'confirmed', 'waiting', 'in_room'] as const;

@Injectable()
export class SimilarPatients {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
  ) {}

  async similar(member: Member, patientId: string, requestId: string): Promise<SimilarCharts> {
    const { scope, permissions, principal } = member;
    const access = memberAccessOf(permissions, principal, scope);
    // A support session writes nothing in its read: the log is written before anything is answered.
    const apart = scope.readOnly === true;
    const read = async (tx: Tx) => {
      const row = await onlineChartOf(tx, patientId);
      const pair = row ? await chartPair(tx, scope, { row, roles: access.roles }) : null;
      if (!row || !pair) throw new NotFoundException();
      await assertAnswersFor(tx, member, patientId);
      const views = [pair.online, pair.existing].map(({ id }) =>
        chartViewRow({ id, fields: [] }, scope, access, requestId),
      );
      if (!apart) for (const view of views) await writeChartView(tx, scope, view);
      const named = principal.support === undefined;
      const compared = async (chart: typeof pair.online) =>
        comparedChart(tx, chart, { named, lastVisitAt: await lastVisitOf(tx, chart.id) });
      const answer: SimilarCharts = {
        online: await compared(pair.online),
        existing: await compared(pair.existing),
        version: row.version,
      };
      return { answer, views };
    };
    const { answer, views } = await this.tenants.run(scope, read);
    if (apart) for (const view of views) await this.tenants.recordRead(scope, view);
    return answer;
  }

  join(
    member: Member,
    patientId: string,
    input: JoinOnlinePatient,
    requestId: string,
  ): Promise<JoinedPatient> {
    const { scope, permissions, principal } = member;
    const { roles } = memberAccessOf(permissions, principal, scope);
    const attempt = async (tx: Tx) => {
      const row = await onlineChartOf(tx, patientId, true);
      if (!row) throw new NotFoundException();
      const { commandId, intoPatientId } = input;
      if (row.commandId === commandId && row.answer === 'joined') {
        return this.#joined(tx, row.similarId ?? intoPatientId, []);
      }
      const pair = await chartPair(tx, scope, { row, roles, lock: true });
      if (pair?.existing.id !== intoPatientId) throw new NotFoundException();
      await assertAnswersFor(tx, member, patientId);
      assertVersion(row.version, input.expectVersion);
      const { online, existing } = pair;
      const seen = await tx.$count(
        appointment,
        and(eq(appointment.patientId, online.id), notInArray(appointment.status, [...NOT_SEEN])),
      );
      if (seen > 0 || !(await onlyBooked(tx, online.id))) throw new ApiError(409, 'has_visit');
      await assertDaysApart(tx, online.id, existing.id);
      const moved = await tx
        .select({ id: appointment.id })
        .from(appointment)
        .where(eq(appointment.patientId, online.id));
      await joinOnlineChart(tx, scope, {
        online,
        existing,
        commandId,
        now: this.clock.now(),
        requestId,
        key: this.hashKey.key,
      });
      return this.#joined(
        tx,
        existing.id,
        moved.map((m) => m.id),
      );
    };
    // The patient may be moving one of these at this moment.
    return withDeadlockRetry(() => this.tenants.run(scope, attempt));
  }

  keep(
    member: Member,
    patientId: string,
    input: KeepOnlinePatient,
    requestId: string,
  ): Promise<void> {
    const { scope, permissions, principal } = member;
    const { roles } = memberAccessOf(permissions, principal, scope);
    return this.tenants.run(scope, async (tx) => {
      const row = await onlineChartOf(tx, patientId, true);
      if (!row) throw new NotFoundException();
      const { commandId } = input;
      if (row.commandId === commandId && row.answer === 'kept') return;
      if (!(await chartPair(tx, scope, { row, roles }))) throw new NotFoundException();
      await assertAnswersFor(tx, member, patientId);
      assertVersion(row.version, input.expectVersion);
      const now = this.clock.now();
      await keepOnlineChart(tx, scope, { id: patientId, commandId, now, requestId });
    });
  }

  /** `ids`: those that moved; of a command sent again, what is still to come on the chart. */
  async #joined(tx: Tx, patientId: string, ids: readonly string[]): Promise<JoinedPatient> {
    const rows = await tx
      .select()
      .from(appointment)
      .where(
        and(
          eq(appointment.patientId, patientId),
          ids.length === 0
            ? inArray(appointment.status, [...ACTIVE])
            : inArray(appointment.id, [...ids]),
        ),
      )
      .orderBy(asc(appointment.startsAt), asc(appointment.id));
    return { patientId, appointments: await cardsOf(tx, rows) };
  }
}

/** 403 unless the member answers the bookings of a branch that the chart is booked in. */
async function assertAnswersFor(tx: Tx, member: Member, patientId: string): Promise<void> {
  const branches = await tx
    .selectDistinct({ id: appointment.branchId })
    .from(appointment)
    .where(eq(appointment.patientId, patientId));
  const { permissions, principal } = member;
  const answers = branches.some(
    ({ id }) => permissions.rolesGranting(principal, 'booking.requests.decide', id).here.length > 0,
  );
  if (!answers) throw new ApiError(403, 'branch_not_held');
}

function assertVersion(version: number, expected: number): void {
  if (version !== expected) throw new ApiError(409, 'stale');
}

async function lastVisitOf(tx: Tx, patientId: string): Promise<Date | null> {
  const [row] = await tx
    .select({ at: max(appointment.startsAt) })
    .from(appointment)
    .where(and(eq(appointment.patientId, patientId), eq(appointment.status, 'done')));
  return row?.at ?? null;
}

/** 409 `limit_reached` `same_day` when both charts have the doctor on one day (criterion 25). */
async function assertDaysApart(tx: Tx, onlineId: string, existingId: string): Promise<void> {
  const rows = await tx
    .select()
    .from(appointment)
    .where(
      and(
        inArray(appointment.patientId, [onlineId, existingId]),
        inArray(appointment.status, [...ACTIVE]),
      ),
    );
  const zones = new Map<string, string>();
  for (const id of new Set(rows.map((r) => r.branchId))) {
    zones.set(id, (await appointmentBranch(tx, id))?.timeZone ?? DEFAULT_TIME_ZONE);
  }
  const daysOf = (id: string) =>
    rows
      .filter((r) => r.patientId === id)
      .map((r) => {
        const zone = zones.get(r.branchId) ?? DEFAULT_TIME_ZONE;
        return `${r.memberId} ${wallClockOf(r.startsAt, zone).date}`;
      });
  const taken = new Set(daysOf(existingId));
  if (daysOf(onlineId).some((day) => taken.has(day))) {
    throw ApiError.online('limit_reached', { bookingLimit: { kind: 'same_day', own: null } });
  }
}
