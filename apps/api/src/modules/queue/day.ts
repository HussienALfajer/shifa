// A branch's day as the queue reads it (spec A-05 criteria 1, 31; slice A-05-02): its zone and
// today's date by the injected clock, the doctors the member reaches with their shift occurrences
// of today (each with its queue id), and today's appointments of those doctors (every source,
// cancelled left out), each placed in its occurrence. Read in the caller's transaction (RLS).
import { NotFoundException } from '@nestjs/common';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, gte, inArray, lt, ne } from 'drizzle-orm';
import {
  type AppointmentRow,
  occurrenceOfAppointment,
  type ShiftOccurrence,
} from '../appointments/index.ts';
import {
  appointmentBranch,
  branchDoctors,
  dayBounds,
  shiftsOf,
  todayIn,
} from '../scheduling/index.ts';
import type { Reach } from './access.ts';
import { queueIdOf } from './queue-id.ts';

export interface DayOccurrence extends ShiftOccurrence {
  queueId: string;
  memberId: string;
  branchId: string;
}

export interface Day {
  tenantId: string;
  branchId: string;
  zone: string;
  today: string;
  now: Date;
  doctors: { memberId: string; name: string }[];
  /** Each doctor's occurrences of today, by start. */
  occurrences: Map<string, DayOccurrence[]>;
  /** Today's appointments of those doctors, not cancelled, by start. */
  rows: AppointmentRow[];
  /** The queue id of each row's occurrence. */
  queueOf: Map<string, string>;
  /** Some doctor of the day has a shift (bookings outside the shifts aside). */
  hasShifts: boolean;
}

/** An occurrence of a doctor in a branch with its queue id. */
export function withQueueId(
  tenantId: string,
  memberId: string,
  branchId: string,
  s: ShiftOccurrence,
): DayOccurrence {
  return {
    ...s,
    memberId,
    branchId,
    queueId: queueIdOf(tenantId, { memberId, branchId, date: s.date, shiftStart: s.shiftStart }),
  };
}

/** The doctor's occurrences in the branch on `date`. */
export async function occurrencesOn(
  tx: Tx,
  tenantId: string,
  memberId: string,
  branchId: string,
  zone: string,
  date: string,
): Promise<DayOccurrence[]> {
  const shifts = await shiftsOf(tx, memberId, branchId, zone, [date]);
  return shifts.map((s) =>
    withQueueId(tenantId, memberId, branchId, {
      date: s.date,
      shiftStart: s.startMinute,
      start: s.start,
      end: s.end,
      mode: s.mode,
      capacity: s.capacity,
    }),
  );
}

/** The branch's zone, or 404 for a branch the clinic does not hold. */
export async function branchZone(tx: Tx, branchId: string): Promise<string> {
  const branch = await appointmentBranch(tx, branchId);
  if (!branch) throw new NotFoundException();
  return branch.timeZone;
}

/** Today in the branch for the member's reach (`onlyMember` narrows to one doctor). */
export async function loadDay(
  tx: Tx,
  tenantId: string,
  branchId: string,
  reach: Reach,
  now: Date,
  onlyMember: string | null = null,
  /** Another day than today (a move's answer on its occurrence's day). */
  date: string | null = null,
): Promise<Day> {
  const zone = await branchZone(tx, branchId);
  const today = date ?? todayIn(zone, { now: () => now });
  let doctors = await branchDoctors(tx, branchId);
  if (reach.reach === 'own') doctors = doctors.filter((d) => d.memberId === reach.me);
  if (onlyMember !== null) doctors = doctors.filter((d) => d.memberId === onlyMember);
  const occurrences = new Map<string, DayOccurrence[]>();
  for (const d of doctors) {
    occurrences.set(
      d.memberId,
      await occurrencesOn(tx, tenantId, d.memberId, branchId, zone, today),
    );
  }
  const day = dayBounds(today, zone);
  const ids = doctors.map((d) => d.memberId);
  let rows =
    ids.length === 0
      ? []
      : await tx
          .select()
          .from(appointment)
          .where(
            and(
              inArray(appointment.memberId, ids),
              inArray(appointment.branchId, [branchId]),
              ne(appointment.status, 'cancelled'),
              gte(appointment.startsAt, day.start),
              lt(appointment.startsAt, day.end),
            ),
          )
          .orderBy(asc(appointment.startsAt), asc(appointment.queueNumber), asc(appointment.id));
  if (reach.visible) {
    const shown = await reach.visible(rows.map((r) => r.patientId));
    rows = rows.filter((r) => shown.has(r.patientId));
  }
  const hasShifts = [...occurrences.values()].some((list) => list.length > 0);
  const queueOf = new Map<string, string>();
  for (const row of rows) {
    const list = occurrences.get(row.memberId) ?? [];
    const placed = withQueueId(
      tenantId,
      row.memberId,
      branchId,
      await occurrenceOfAppointment(tx, row, zone, () => Promise.resolve(list)),
    );
    queueOf.set(row.id, placed.queueId);
    // A booking outside every shift of the day (a leave or closure added after it): its own
    // occurrence joins the doctor's day, so it has a card and its moves an answer (review B3).
    if (!list.some((o) => o.queueId === placed.queueId)) {
      occurrences.set(
        row.memberId,
        [...list, placed].sort((a, b) => a.start.getTime() - b.start.getTime()),
      );
    }
  }
  return { tenantId, branchId, zone, today, now, doctors, occurrences, rows, queueOf, hasShifts };
}
