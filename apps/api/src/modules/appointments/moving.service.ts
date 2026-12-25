// «مواعيد تحتاج نقلاً» computed (spec A-04 criteria 2, 5, 16, 24, 36; slice A-04-05 part 2) and the
// bookings port the scheduling and branches modules count with (BOOKINGS_PORT). Every future
// active appointment of the scope (a slot not started, a queue occurrence not ended) is checked
// against its doctor's facts in its branch (needs-moving.ts); nothing is stored and nothing is
// cancelled. Counts that read appointments (a type's use, a room's today and future) live here too.
// All in the caller's transaction.
import { Inject, Injectable } from '@nestjs/common';
import type { PreviewAppointment } from '@shifa/contracts';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, eq, gt, inArray, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { bookedCharts, chartVisibility } from '../patients/index.ts';
import {
  appointmentBranch,
  type BookingsPort,
  doctorMovingFacts,
  type MovingBooking,
  type MovingScope,
  roomStates,
  type TypeUse,
  typeLimits,
  typeRefs,
} from '../scheduling/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { isWaiting } from './approval.ts';
import { type Cause, causeOf, wallSpan } from './needs-moving.ts';

/** A booking that needs moving with its row and cause. */
export interface MovingEntry {
  row: AppointmentRow;
  cause: Cause;
  zone: string;
}

@Injectable()
export class MovingService implements BookingsPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  /** The scope's future active appointments, nearest first. */
  async #future(tx: Tx, scope: MovingScope): Promise<AppointmentRow[]> {
    const now = this.clock.now();
    return tx
      .select()
      .from(appointment)
      .where(
        and(
          ne(appointment.status, 'cancelled'),
          scope.branchId ? eq(appointment.branchId, scope.branchId) : undefined,
          scope.memberId ? eq(appointment.memberId, scope.memberId) : undefined,
          or(
            and(isNull(appointment.queueNumber), gt(appointment.startsAt, now)),
            and(isNotNull(appointment.queueNumber), gt(appointment.endsAt, now)),
          ),
        ),
      )
      .orderBy(asc(appointment.startsAt), asc(appointment.queueNumber), asc(appointment.id));
  }

  /** Every booking of the scope that needs moving, nearest first, with its cause. */
  async entries(tx: Tx, scope: MovingScope): Promise<MovingEntry[]> {
    // A-11a-04: a request is answered, not moved: declining it tells the patient to choose again.
    const rows = (await this.#future(tx, scope)).filter((r) => !isWaiting(r));
    if (rows.length === 0) return [];
    const zones = new Map<string, string>();
    for (const branchId of new Set(rows.map((r) => r.branchId))) {
      const branch = await appointmentBranch(tx, branchId);
      const proposed = scope.branchId === branchId ? scope.zone : undefined;
      zones.set(branchId, proposed ?? branch?.timeZone ?? 'UTC');
    }
    const rooms = await roomStates(
      tx,
      rows.flatMap((r) => (r.roomId ? [r.roomId] : [])),
    );
    const types = await typeLimits(
      tx,
      rows.map((r) => r.typeId),
    );
    const groups = new Map<string, AppointmentRow[]>();
    for (const r of rows) {
      const key = `${r.memberId} ${r.branchId}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    const causes = new Map<string, Cause>();
    for (const group of groups.values()) {
      const first = group[0];
      if (!first) continue;
      const zone = zones.get(first.branchId) ?? 'UTC';
      const dates = [...new Set(group.map((r) => wallSpan(r, zone).date))];
      dates.sort();
      const doctor = await doctorMovingFacts(tx, first.memberId, first.branchId, zone, dates);
      for (const r of group) {
        const cause = causeOf(r, { doctor, rooms, types, zone });
        if (cause) causes.set(r.id, cause);
      }
    }
    return rows.flatMap((row) => {
      const cause = causes.get(row.id);
      return cause ? [{ row, cause, zone: zones.get(row.branchId) ?? 'UTC' }] : [];
    });
  }

  async needsMoving(tx: Tx, scope: MovingScope): Promise<MovingBooking[]> {
    return (await this.entries(tx, scope)).map(({ row, cause }) => ({
      id: row.id,
      memberId: row.memberId,
      roomId: row.roomId,
      start: row.startsAt,
      causeRef: cause.ref,
    }));
  }

  async describe(
    tx: Tx,
    ids: readonly string[],
    asker: { tenantId: string; userId: string; roles: readonly string[] },
  ): Promise<PreviewAppointment[]> {
    if (ids.length === 0) return [];
    const rows = await tx
      .select()
      .from(appointment)
      .where(inArray(appointment.id, [...ids]));
    const charts = await bookedCharts(
      tx,
      rows.map((r) => r.patientId),
    );
    const types = await typeRefs(
      tx,
      rows.map((r) => r.typeId),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    const visible = await (await chartVisibility(tx, asker, asker.roles)).visible(
      rows.map((r) => r.patientId),
    );
    return ids.flatMap((id) => {
      const r = byId.get(id);
      if (!r) return [];
      return [
        {
          appointmentId: r.id,
          start: r.startsAt.toISOString(),
          number: r.queueNumber,
          patient: {
            displayName: visible.has(r.patientId)
              ? (charts.get(r.patientId)?.displayName ?? '')
              : '',
          },
          type: { name: types.get(r.typeId)?.name ?? '' },
        },
      ];
    });
  }

  async typeUse(tx: Tx, typeIds: readonly string[]): Promise<Map<string, TypeUse>> {
    if (typeIds.length === 0) return new Map();
    const now = this.clock.now();
    const rows = await tx
      .select({
        typeId: appointment.typeId,
        used: sql<number>`count(*)::int`,
        last: sql<
          string | null
        >`max(${appointment.startsAt}) filter (where ${appointment.startsAt} <= ${now})`,
        future: sql<number>`(count(*) filter (where ${appointment.startsAt} > ${now}))::int`,
      })
      .from(appointment)
      .where(and(inArray(appointment.typeId, [...typeIds]), ne(appointment.status, 'cancelled')))
      .groupBy(appointment.typeId);
    return new Map(
      rows.map((r) => [
        r.typeId,
        {
          usedCount: r.used,
          lastUsedAt: r.last === null ? null : new Date(r.last),
          futureCount: r.future,
        },
      ]),
    );
  }

  async roomUse(
    tx: Tx,
    roomIds: readonly string[],
    today: { from: Date; to: Date },
  ): Promise<Map<string, { todayCount: number; futureCount: number }>> {
    if (roomIds.length === 0) return new Map();
    const now = this.clock.now();
    const rows = await tx
      .select({
        roomId: appointment.roomId,
        today: sql<number>`(count(*) filter (where ${appointment.startsAt} >= ${today.from} and ${appointment.startsAt} < ${today.to}))::int`,
        future: sql<number>`(count(*) filter (where ${appointment.startsAt} > ${now}))::int`,
      })
      .from(appointment)
      .where(and(inArray(appointment.roomId, [...roomIds]), ne(appointment.status, 'cancelled')))
      .groupBy(appointment.roomId);
    return new Map(
      rows.flatMap((r) =>
        r.roomId ? [[r.roomId, { todayCount: r.today, futureCount: r.future }] as const] : [],
      ),
    );
  }

  async futureInBranch(tx: Tx, branchId: string): Promise<number> {
    return (await this.#future(tx, { branchId, memberId: null })).length;
  }
}
