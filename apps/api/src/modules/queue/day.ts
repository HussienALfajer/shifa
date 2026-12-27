// A branch's day as the queue reads it (spec A-05 criteria 1, 31; slice A-05-02): its zone and
// today's date by the injected clock, the doctors the member reaches with their shift occurrences
// of today (each with its queue id), and today's appointments of those doctors (every source,
// cancelled left out), each placed in its occurrence. Read in the caller's transaction (RLS).
import { NotFoundException } from '@nestjs/common';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, gte, inArray, lt, ne } from 'drizzle-orm';
import {
  type AppointmentRow,
  entriesByAppointment,
  notAnAskedMove,
  occurrenceOfAppointment,
  occurrencesById,
  type QueueEntryRow,
  type QueueOccurrenceRow,
  type ShiftOccurrence,
  shiftOccurrences,
} from '../appointments/index.ts';
import {
  appointmentBranch,
  branchDoctors,
  dayBounds,
  todayIn,
  wallClockOf,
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
  /** The rows' queue entries. */
  entries: Map<string, QueueEntryRow>;
  /** The queue id of each row's occurrence (an entry's own once it has one). */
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

/** The doctor's occurrences in the branch on `date`: one for each queue. */
export async function occurrencesOn(
  tx: Tx,
  tenantId: string,
  memberId: string,
  branchId: string,
  zone: string,
  date: string,
): Promise<DayOccurrence[]> {
  const shifts = await shiftOccurrences(tx, { memberId, branchId }, zone, date);
  return shifts.map((s) => withQueueId(tenantId, memberId, branchId, s));
}

/** The branch's zone, or 404 for a branch the clinic does not hold. */
export async function branchZone(tx: Tx, branchId: string): Promise<string> {
  const branch = await appointmentBranch(tx, branchId);
  if (!branch) throw new NotFoundException();
  return branch.timeZone;
}

/** The day's appointments of those doctors that the member may see, not cancelled, by start. */
export async function dayRows(
  tx: Tx,
  branchId: string,
  memberIds: readonly string[],
  reach: Reach,
  day: { start: Date; end: Date },
): Promise<AppointmentRow[]> {
  if (memberIds.length === 0) return [];
  const rows = await tx
    .select()
    .from(appointment)
    .where(
      and(
        inArray(appointment.memberId, [...memberIds]),
        inArray(appointment.branchId, [branchId]),
        ne(appointment.status, 'cancelled'),
        // A-11a-04: a move asked for is no visit until it is accepted.
        notAnAskedMove,
        gte(appointment.startsAt, day.start),
        lt(appointment.startsAt, day.end),
      ),
    )
    .orderBy(asc(appointment.startsAt), asc(appointment.queueNumber), asc(appointment.id));
  if (!reach.visible) return rows;
  const shown = await reach.visible(rows.map((r) => r.patientId));
  return rows.filter((r) => shown.has(r.patientId));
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
  const rows = await dayRows(
    tx,
    branchId,
    doctors.map((d) => d.memberId),
    reach,
    dayBounds(today, zone),
  );
  const hasShifts = [...occurrences.values()].some((list) => list.length > 0);
  const queueOf = new Map<string, string>();
  const entries = await entriesByAppointment(
    tx,
    rows.map((r) => r.id),
  );
  const stored = await occurrencesById(
    tx,
    [...entries.values()].map((e) => e.queueId),
  );
  for (const row of rows) {
    const list = occurrences.get(row.memberId) ?? [];
    const placed =
      storedOccurrence(row, entries.get(row.id), stored, list) ??
      withQueueId(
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
  return {
    tenantId,
    branchId,
    zone,
    today,
    now,
    doctors,
    occurrences,
    rows,
    entries,
    queueOf,
    hasShifts,
  };
}

/**
 * The occurrence an appointment's entry holds (A-05-02 review N2, settled in A-05-03): once in a
 * queue, an appointment keeps it, so a leave or extra shift added during the day does not regroup
 * its entries, numbers or version. The day's own occurrence when it is one of `list`, else the
 * row written in (its mode from the booking). An entry with no arrival and no no-show (an arrival
 * taken back) holds none: the appointment may have moved to another day, shift or doctor since.
 */
function storedOccurrence(
  row: AppointmentRow,
  entry: QueueEntryRow | undefined,
  stored: ReadonlyMap<string, QueueOccurrenceRow>,
  list: readonly DayOccurrence[],
): DayOccurrence | null {
  if (!entry || (entry.arrivedAt === null && entry.noShowAt === null)) return null;
  const own = list.find((o) => o.queueId === entry.queueId);
  if (own) return own;
  const o = stored.get(entry.queueId);
  if (!o) return null;
  return {
    queueId: o.id,
    memberId: o.memberId,
    branchId: o.branchId,
    date: o.queueDate,
    shiftStart: o.shiftStart,
    start: o.startsAt,
    end: o.endsAt,
    mode: row.queueNumber === null ? 'slot' : 'queue',
    capacity: null,
    hours: [],
  };
}

/** The occurrence a move on `row` acts in: the one its entry holds, else its shift's. */
export async function occurrenceOfRow(
  tx: Tx,
  tenantId: string,
  row: AppointmentRow,
  zone: string,
): Promise<DayOccurrence> {
  const entry = (await entriesByAppointment(tx, [row.id])).get(row.id);
  const stored = await occurrencesById(tx, entry ? [entry.queueId] : []);
  const shifts = await occurrencesOn(
    tx,
    tenantId,
    row.memberId,
    row.branchId,
    zone,
    wallClockOf(row.startsAt, zone).date,
  );
  return (
    storedOccurrence(row, entry, stored, shifts) ??
    withQueueId(
      tenantId,
      row.memberId,
      row.branchId,
      await occurrenceOfAppointment(tx, row, zone, () => Promise.resolve(shifts)),
    )
  );
}
