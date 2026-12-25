// Which bookings of a branch the automatic no-show takes now (spec A-05 criterion 4; slice
// A-05-02): booked or confirmed, started within the last 30 days (a branch closed for days is
// swept at its next read; review B1), whose shift occurrence ended an hour ago or more. Read in
// the caller's transaction (RLS); `lockDue` then locks each row it can take without waiting (a
// row a move holds is that move's: no deadlock, review N1) and the status is checked again.
import { appointment, type Tx } from '@shifa/db';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import {
  type AppointmentRow,
  noShowDueAt,
  occurrenceOfAppointment,
  standing,
} from '../appointments/index.ts';
import { wallClockOf } from '../scheduling/index.ts';
import { type DayOccurrence, occurrencesOn, withQueueId } from './day.ts';

const LOOK_BACK_MS = 30 * 86_400_000;

/** The due booking locked for the no-show, or undefined when another move holds it now. */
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
): Promise<{ id: string; occurrence: DayOccurrence }[]> {
  const rows = await tx
    .select()
    .from(appointment)
    .where(
      and(
        eq(appointment.branchId, branchId),
        inArray(appointment.status, ['booked', 'confirmed']),
        // A-11a-04: a request nobody answered ends as one, never as a no-show.
        standing,
        gte(appointment.startsAt, new Date(now.getTime() - LOOK_BACK_MS)),
        lt(appointment.startsAt, now),
      ),
    )
    .orderBy(asc(appointment.startsAt), asc(appointment.id));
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
  const due: { id: string; occurrence: DayOccurrence }[] = [];
  for (const row of rows) {
    // Resolve one doctor's dates one at a time (a transaction runs one query at a time).
    await shiftsFor(row.memberId)(wallClockOf(row.startsAt, zone).date);
    const occurrence = await occurrenceOfAppointment(tx, row, zone, shiftsFor(row.memberId));
    if (noShowDueAt(occurrence.end).getTime() > now.getTime()) continue;
    due.push({
      id: row.id,
      occurrence: withQueueId(tenantId, row.memberId, branchId, occurrence),
    });
  }
  return due;
}
