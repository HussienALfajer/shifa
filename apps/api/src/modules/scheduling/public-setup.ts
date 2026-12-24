// What the public page and the online rules (A-11a-02) read of the scheduling setup: every doctor's
// week now in each active branch, and the types a doctor offers with what a patient brings. The
// text of «ماذا تحضر معك» is saved here, apart from the type's own form, under its own version.
// Read in the caller's transaction (RLS).
import {
  appointmentType,
  appointmentTypeDoctor,
  auditEvent,
  branch,
  schedule,
  type Tx,
} from '@shifa/db';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { type ShiftRow, weekSet, weeksOf } from './schedule-store.ts';
import { wallClockOf } from './zone.ts';

export interface DoctorWeek {
  scheduleId: string;
  memberId: string;
  branchId: string;
  /** Of the usual week in force, else of a temporary one; empty: the doctor has no hours there. */
  shifts: Pick<ShiftRow, 'weekday' | 'startMinute' | 'endMinute' | 'mode'>[];
}

/** The active schedules of active branches with their week now; of one branch when named. */
export async function doctorWeeks(tx: Tx, now: Date, branchId?: string): Promise<DoctorWeek[]> {
  const rows = await tx
    .select({
      id: schedule.id,
      memberId: schedule.memberId,
      branchId: schedule.branchId,
      zone: branch.timeZone,
    })
    .from(schedule)
    .innerJoin(
      branch,
      and(eq(branch.tenantId, schedule.tenantId), eq(branch.id, schedule.branchId)),
    )
    .where(
      and(
        isNull(schedule.archivedAt),
        isNull(branch.archivedAt),
        branchId === undefined ? undefined : eq(schedule.branchId, branchId),
      ),
    )
    .orderBy(asc(schedule.createdAt), asc(schedule.id));
  const weeks = await weeksOf(
    tx,
    rows.map((r) => r.id),
  );
  return rows.map(({ id, memberId, branchId: at, zone }) => {
    const today = wallClockOf(now, zone).date;
    const { current, temporary } = weekSet(weeks.get(id) ?? [], today);
    const running = temporary && temporary.row.effectiveFrom <= today ? temporary : null;
    const usual = current && current.shifts.length > 0 ? current : null;
    return { scheduleId: id, memberId, branchId: at, shifts: (usual ?? running)?.shifts ?? [] };
  });
}

/** An active schedule of an active branch: whose and where; `lock`ed to the transaction's end. */
export async function scheduleById(
  tx: Tx,
  id: string,
  lock = false,
): Promise<{ memberId: string; branchId: string } | null> {
  if (lock) {
    await tx.select({ id: schedule.id }).from(schedule).where(eq(schedule.id, id)).for('update');
  }
  const [row] = await tx
    .select({ memberId: schedule.memberId, branchId: schedule.branchId })
    .from(schedule)
    .innerJoin(
      branch,
      and(eq(branch.tenantId, schedule.tenantId), eq(branch.id, schedule.branchId)),
    )
    .where(and(eq(schedule.id, id), isNull(schedule.archivedAt), isNull(branch.archivedAt)));
  return row ?? null;
}

export interface OfferedType {
  id: string;
  name: string;
  durationMinutes: number;
  bufferMinutes: number;
  defaultServiceId: string | null;
  bring: string | null;
  bringVersion: number;
}

const offered = {
  id: appointmentType.id,
  name: appointmentType.name,
  durationMinutes: appointmentType.durationMinutes,
  bufferMinutes: appointmentType.bufferMinutes,
  defaultServiceId: appointmentType.defaultServiceId,
  bring: appointmentType.bring,
  bringVersion: appointmentType.bringVersion,
};

/** The active types by the doctor who offers them, by name. */
export async function offeredTypes(tx: Tx): Promise<(memberId: string) => OfferedType[]> {
  const types = await tx
    .select({ ...offered, allDoctors: appointmentType.allDoctors })
    .from(appointmentType)
    .where(isNull(appointmentType.archivedAt))
    .orderBy(asc(appointmentType.name), asc(appointmentType.id));
  const links = await tx
    .select({ typeId: appointmentTypeDoctor.typeId, memberId: appointmentTypeDoctor.memberId })
    .from(appointmentTypeDoctor);
  const named = new Set(links.map((l) => `${l.typeId} ${l.memberId}`));
  return (memberId) =>
    types
      .filter((t) => t.allDoctors || named.has(`${t.id} ${memberId}`))
      .map(({ allDoctors: _, ...type }) => type);
}

/**
 * Saves what a patient brings to the type: the type, `stale` when someone saved it since
 * `expectVersion`, or null when the clinic has no such active type. The same command answers again.
 */
export async function saveBring(
  tx: Tx,
  scope: RequestScope,
  typeId: string,
  {
    commandId,
    expectVersion,
    bring,
  }: { commandId: string; expectVersion: number; bring: string | null },
  requestId: string,
): Promise<OfferedType | 'stale' | null> {
  const [row] = await tx
    .select({ ...offered, commandId: appointmentType.bringCommandId })
    .from(appointmentType)
    .where(and(eq(appointmentType.id, typeId), isNull(appointmentType.archivedAt)))
    .for('update');
  if (!row) return null;
  const { commandId: last, ...type } = row;
  if (last === commandId) return type;
  if (type.bringVersion !== expectVersion) return 'stale';
  const set = { bring, bringVersion: expectVersion + 1 };
  await tx
    .update(appointmentType)
    .set({ ...set, bringCommandId: commandId })
    .where(eq(appointmentType.id, typeId));
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: typeId,
    event: 'booking.bring_changed',
    requestId,
    data: { version: set.bringVersion, empty: bring === null },
  });
  return { ...type, ...set };
}
