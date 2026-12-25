// The chart's appointments (spec A-04 criteria 19, 38; slice A-04-05 part 3; screen contract rows
// of `A04ChartCard`): `GET /patients/:id/appointments` (the card) and its full history, paged.
// The chart is found as the member may see it ("my patients only"; 404 otherwise) and no
// `patient.chart_viewed` row is written. A doctor whose only reading role is the doctor role sees a
// colleague's appointment by date and doctor only (`restricted`, not openable); a member who does
// not read appointments in a branch sees that branch's appointments read-only, the branch named.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  PATIENT_APPOINTMENTS_RULES,
  type PatientAppointmentRow,
  type PatientAppointmentsCard,
  type PatientAppointmentsHistory,
} from '@shifa/contracts';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { chartForDetail } from '../patients/index.ts';
import { appointmentBranch, memberOfUser } from '../scheduling/index.ts';
import { type AppointmentRow, cardsOf } from './appointment-store.ts';
import { notAnAskedMove } from './approval.ts';
import { rolesIn, viewReach } from './booking-access.ts';
import type { Who } from './calendar.service.ts';
import { hasPassed } from './lifecycle.ts';
import { namesByMember } from './lifecycle-store.ts';

interface Loaded {
  rows: AppointmentRow[];
  view: (row: AppointmentRow) => PatientAppointmentRow;
}

@Injectable()
export class PatientAppointmentsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** The chart's appointments, oldest first, and how this member sees each. */
  async #load(tx: Tx, who: Who, patientId: string): Promise<Loaded> {
    const reach = viewReach(who.permissions, who.principal);
    // The roles of the active branch, as A-03's chart summary reads it (review N1).
    const roles = rolesIn(who.principal, who.principal.branchId ?? '');
    const chart = await chartForDetail(tx, who.scope, roles, patientId);
    if (!chart) throw new NotFoundException();
    const rows = await tx
      .select()
      .from(appointment)
      // A-11a-04: a move asked for shows on the appointment it would move.
      .where(and(eq(appointment.patientId, patientId), notAnAskedMove))
      .orderBy(asc(appointment.startsAt), asc(appointment.queueNumber), asc(appointment.id));
    const me = reach === 'own' ? await memberOfUser(tx, who.scope.userId) : null;
    const cards = new Map((await cardsOf(tx, rows)).map((c) => [c.id, c]));
    const doctors = await namesByMember(
      tx,
      rows.map((r) => r.memberId),
    );
    const branches = new Map<string, string>();
    for (const id of new Set(rows.map((r) => r.branchId))) {
      branches.set(id, (await appointmentBranch(tx, id))?.name ?? '');
    }
    const now = this.clock.now();
    const view = (row: AppointmentRow): PatientAppointmentRow => {
      const restricted = reach === 'own' && row.memberId !== me;
      const reads = who.permissions.rolesGranting(who.principal, 'appointments.view', row.branchId);
      return {
        start: row.startsAt.toISOString(),
        doctorName: doctors.get(row.memberId) ?? '',
        restricted,
        readOnly: !restricted && reads.here.length === 0,
        branchName: restricted ? null : (branches.get(row.branchId) ?? null),
        cancelReason: restricted ? null : row.cancelReason,
        past: hasPassed(row, now),
        appointment: restricted ? null : (cards.get(row.id) ?? null),
      };
    };
    return { rows, view };
  }

  card(who: Who, patientId: string): Promise<PatientAppointmentsCard> {
    return this.tenants.run(who.scope, async (tx) => {
      const { rows, view } = await this.#load(tx, who, patientId);
      const now = this.clock.now();
      const active = rows.filter((r) => r.status !== 'cancelled');
      const upcoming = active.filter((r) => !hasPassed(r, now));
      const past = active.filter((r) => hasPassed(r, now));
      const last = past.at(-1);
      const lastTypeIdByDoctor: Record<string, string> = {};
      for (const r of active) {
        if (!view(r).restricted) lastTypeIdByDoctor[r.memberId] = r.typeId;
      }
      return {
        upcoming: upcoming.slice(0, PATIENT_APPOINTMENTS_RULES.upcomingMax).map(view),
        // A-05-14: the chart's no-shows in the clinic (criterion 13), as `noShowCounts` counts.
        noShowCount: rows.filter((r) => r.status === 'no_show').length,
        pastCount: past.length,
        cancelledCount: rows.length - active.length,
        lastPast: last ? { start: view(last).start, doctorName: view(last).doctorName } : null,
        lastTypeIdByDoctor,
        allowed: {
          book:
            who.principal.support === undefined &&
            who.permissions.holds(who.principal, 'appointments.manage'),
        },
      };
    });
  }

  history(who: Who, patientId: string, page: number): Promise<PatientAppointmentsHistory> {
    return this.tenants.run(who.scope, async (tx) => {
      const { rows, view } = await this.#load(tx, who, patientId);
      const size = PATIENT_APPOINTMENTS_RULES.pageSize;
      const newest = [...rows].reverse();
      return {
        items: newest.slice((page - 1) * size, page * size).map(view),
        total: rows.length,
        page,
      };
    });
  }
}
