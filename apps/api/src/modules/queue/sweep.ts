// Which rows of a branch the automatic no-show takes now (spec A-05 criterion 4; slice A-05-02):
// * booked or confirmed, started within the last 30 days (a branch closed for days is swept at its
//   next read; review B1), whose shift occurrence ended an hour ago or more; not those a leave of the
//   doctor or a closure of the branch covered (the patient was not the one absent; they stay in
//   «مواعيد تحتاج نقلاً»);
// * left waiting (checked in and never called nor marked), once no device can still send something
//   about that day (LEFT_WAITING_MS after the occurrence).
// Both exceptions are recommended, waiting for the owner. Read in the caller's transaction (RLS);
// `lockDue` then locks each row it can take without waiting (a row a move holds is that move's: no
// deadlock, review N1) and the status is checked again.
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import {
  type AppointmentRow,
  absences,
  LOOK_BACK_MS,
  noShowDueAt,
  occurrenceOfAppointment,
  standing,
} from '../appointments/index.ts';
import { wallClockOf } from '../scheduling/index.ts';
import { type DayOccurrence, occurrenceOfRow, occurrencesOn, withQueueId } from './day.ts';

/** After the end of its shift: a device without internet may send its commands this late. */
const LEFT_WAITING_MS = OFFLINE_COMMAND_RULES.maxAgeHours * 3_600_000;

export interface DueNoShow {
  id: string;
  /** What it was when found: a row that moved on since is that move's. */
  status: AppointmentRow['status'];
  occurrence: DayOccurrence;
}

/** The due row locked for the no-show, or undefined when another move holds it now. */
export async function lockDue(tx: Tx, id: string): Promise<AppointmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(appointment)
    .where(eq(appointment.id, id))
    .for('update', { skipLocked: true });
  return row;
}

export async function dueNoShows(
  tx: Tx,
  tenantId: string,
  branchId: string,
  zone: string,
  now: Date,
): Promise<DueNoShow[]> {
  const rows = await tx
    .select()
    .from(appointment)
    .where(
      and(
        eq(appointment.branchId, branchId),
        inArray(appointment.status, ['booked', 'confirmed', 'waiting']),
        // A-11a-04: a request nobody answered ends as one, never as a no-show.
        standing,
        gte(appointment.startsAt, new Date(now.getTime() - LOOK_BACK_MS)),
        lt(appointment.startsAt, now),
      ),
    )
    .orderBy(asc(appointment.startsAt), asc(appointment.id));
  const covered = await absences(
    tx,
    rows.filter((r) => r.status !== 'waiting'),
    () => zone,
  );
  const shifts = new Map<string, Promise<DayOccurrence[]>>();
  const shiftsFor = (memberId: string) => (date: string) => {
    const key = `${memberId} ${date}`;
    let list = shifts.get(key);
    if (!list) {
      list = occurrencesOn(tx, tenantId, memberId, branchId, zone, date);
      shifts.set(key, list);
    }
    return list;
  };
  const due: DueNoShow[] = [];
  for (const row of rows) {
    const { id, status } = row;
    if (status === 'waiting') {
      if (row.startsAt.getTime() + LEFT_WAITING_MS > now.getTime()) continue;
      const occurrence = await occurrenceOfRow(tx, tenantId, row, zone);
      if (occurrence.end.getTime() + LEFT_WAITING_MS > now.getTime()) continue;
      due.push({ id, status, occurrence });
      continue;
    }
    if (covered.has(id)) continue;
    // Resolve one doctor's dates one at a time (a transaction runs one query at a time).
    await shiftsFor(row.memberId)(wallClockOf(row.startsAt, zone).date);
    const occurrence = await occurrenceOfAppointment(tx, row, zone, shiftsFor(row.memberId));
    if (noShowDueAt(occurrence.end).getTime() > now.getTime()) continue;
    due.push({ id, status, occurrence: withQueueId(tenantId, row.memberId, branchId, occurrence) });
  }
  return due;
}
