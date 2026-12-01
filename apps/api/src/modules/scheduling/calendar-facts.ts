// What the calendar (spec A-04 criteria 18, 37; slice A-04-05 part 3) reads of the scheduling
// setup, through the module's public surface: the branch's doctors by name, its active rooms in
// their column order, and its closures over some dates. The doctors' shifts, leave and hours come
// from `doctorMovingFacts`. Read in the caller's transaction (RLS).
import { room, schedule, scheduleException, type Tx } from '@shifa/db';
import { and, asc, eq, gte, isNull, lte } from 'drizzle-orm';
import { doctorsOf } from './schedule-store.ts';

export { doctorsOf as branchDoctors };

/** The branch's active rooms, in their column order. */
export async function activeRooms(
  tx: Tx,
  branchId: string,
): Promise<{ id: string; name: string; kind: 'room' | 'chair' | 'device' }[]> {
  return tx
    .select({ id: room.id, name: room.name, kind: room.kind })
    .from(room)
    .where(and(eq(room.branchId, branchId), isNull(room.archivedAt)))
    .orderBy(asc(room.position), asc(room.createdAt), asc(room.id));
}

/** Whether some doctor has hours in the branch (an active schedule). */
export async function branchHasSchedule(tx: Tx, branchId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: schedule.id })
    .from(schedule)
    .where(and(eq(schedule.branchId, branchId), isNull(schedule.archivedAt)))
    .limit(1);
  return row !== undefined;
}

/** The branch's closures meeting `from`–`to`, not removed. */
export async function branchClosures(
  tx: Tx,
  branchId: string,
  from: string,
  to: string,
): Promise<{ from: string; to: string; reason: string | null }[]> {
  const rows = await tx
    .select()
    .from(scheduleException)
    .where(
      and(
        eq(scheduleException.kind, 'closure'),
        eq(scheduleException.branchId, branchId),
        isNull(scheduleException.removedAt),
        lte(scheduleException.dateFrom, to),
        gte(scheduleException.dateTo, from),
      ),
    );
  return rows.map((r) => ({
    from: r.dateFrom,
    to: r.dateTo,
    reason: r.reasonText ?? r.reasonKey,
  }));
}
