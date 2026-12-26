// What the working-hours reads and writes share (slice A-04-03): a doctor member of a branch,
// a schedule's weeks with their shifts, which week is current, scheduled or temporary, the span
// of dates a week holds, and the archive of a doctor's schedules when they leave a branch or are
// deactivated (called by the team module in the same transaction). Times are minutes of the
// branch's wall clock; dates are ISO dates in its zone.
import type { ScheduleWeek, WeeklyShift } from '@shifa/contracts';
import { minutesOf, timeOf } from '@shifa/contracts';
import {
  branch,
  membership,
  roleAssignment,
  schedule,
  scheduleShift,
  scheduleWeek,
  type Tx,
} from '@shifa/db';
import { and, asc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { auditSetup } from './setup-store.ts';
import { todayIn } from './zone.ts';

export type ScheduleRow = typeof schedule.$inferSelect;
export type WeekRow = typeof scheduleWeek.$inferSelect;
export type ShiftRow = typeof scheduleShift.$inferSelect;

export interface WeekWithShifts {
  row: WeekRow;
  shifts: ShiftRow[];
}

/** A doctor's writes one at a time across branches (the cross-branch overlap check). */
export async function lockDoctor(tx: Tx, tenantId: string, memberId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`schedule:${tenantId}:${memberId}`}, 0))`,
  );
}

/** A member who is not deactivated and holds the doctor role clinic-wide or in `branchId`. */
export async function isDoctorOf(tx: Tx, memberId: string, branchId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: roleAssignment.id })
    .from(roleAssignment)
    .innerJoin(
      membership,
      and(
        eq(membership.tenantId, roleAssignment.tenantId),
        eq(membership.id, roleAssignment.membershipId),
      ),
    )
    .where(
      and(
        eq(roleAssignment.membershipId, memberId),
        eq(roleAssignment.role, 'doctor'),
        or(isNull(roleAssignment.branchId), eq(roleAssignment.branchId, branchId)),
        ne(membership.status, 'deactivated'),
      ),
    )
    .limit(1);
  return row !== undefined;
}

/** The doctors of a branch by name: members not deactivated with the doctor role there. */
export async function doctorsOf(
  tx: Tx,
  branchId: string,
): Promise<{ memberId: string; name: string }[]> {
  const rows = await tx
    .selectDistinct({ memberId: membership.id, name: membership.displayName })
    .from(membership)
    .innerJoin(
      roleAssignment,
      and(
        eq(roleAssignment.tenantId, membership.tenantId),
        eq(roleAssignment.membershipId, membership.id),
      ),
    )
    .where(
      and(
        eq(roleAssignment.role, 'doctor'),
        or(isNull(roleAssignment.branchId), eq(roleAssignment.branchId, branchId)),
        ne(membership.status, 'deactivated'),
      ),
    );
  const collator = new Intl.Collator('ar');
  return rows.sort(
    (a, b) => collator.compare(a.name, b.name) || a.memberId.localeCompare(b.memberId),
  );
}

/**
 * The branches a doctor (or, with null, any doctor) has an active schedule in (A-05-04: «دوري»
 * without a branch; a queue id not yet written in is looked for there).
 */
export async function scheduleBranchesOf(tx: Tx, memberId: string | null): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ branchId: schedule.branchId })
    .from(schedule)
    .where(
      and(
        memberId === null ? undefined : eq(schedule.memberId, memberId),
        isNull(schedule.archivedAt),
      ),
    )
    .orderBy(asc(schedule.branchId));
  return rows.map((r) => r.branchId);
}

/** The member the signed-in person is in this clinic (null: none). */
export async function memberOfUser(tx: Tx, userId: string): Promise<string | null> {
  const [row] = await tx
    .select({ id: membership.id })
    .from(membership)
    .where(eq(membership.userId, userId))
    .limit(1);
  return row?.id ?? null;
}

export async function findBranchRow(
  tx: Tx,
  id: string,
): Promise<typeof branch.$inferSelect | undefined> {
  const [row] = await tx.select().from(branch).where(eq(branch.id, id));
  return row;
}

/** The active schedule of a doctor in a branch. */
export async function activeSchedule(
  tx: Tx,
  memberId: string,
  branchId: string,
  lock = false,
): Promise<ScheduleRow | undefined> {
  const query = tx
    .select()
    .from(schedule)
    .where(
      and(
        eq(schedule.memberId, memberId),
        eq(schedule.branchId, branchId),
        isNull(schedule.archivedAt),
      ),
    );
  const [row] = lock ? await query.for('update') : await query;
  return row;
}

/** The weeks of `scheduleIds` with their shifts (by weekday and start), oldest first. */
export async function weeksOf(
  tx: Tx,
  scheduleIds: readonly string[],
): Promise<Map<string, WeekWithShifts[]>> {
  const out = new Map<string, WeekWithShifts[]>();
  if (scheduleIds.length === 0) return out;
  const weeks = await tx
    .select()
    .from(scheduleWeek)
    .where(inArray(scheduleWeek.scheduleId, [...scheduleIds]))
    .orderBy(asc(scheduleWeek.effectiveFrom), asc(scheduleWeek.createdAt));
  const shifts =
    weeks.length === 0
      ? []
      : await tx
          .select()
          .from(scheduleShift)
          .where(
            inArray(
              scheduleShift.weekId,
              weeks.map((w) => w.id),
            ),
          )
          .orderBy(asc(scheduleShift.weekday), asc(scheduleShift.startMinute));
  for (const week of weeks) {
    const list = out.get(week.scheduleId) ?? [];
    list.push({ row: week, shifts: shifts.filter((s) => s.weekId === week.id) });
    out.set(week.scheduleId, list);
  }
  return out;
}

/**
 * Whether one of the doctors has weekly hours in an active branch: the usual week, a change to come
 * or a temporary one not yet ended (A-13-02: a step of setting the clinic up).
 */
export async function anyHours(tx: Tx, memberIds: readonly string[], now: Date): Promise<boolean> {
  const schedules = await tx
    .select({ id: schedule.id, timeZone: branch.timeZone })
    .from(schedule)
    .innerJoin(branch, eq(branch.id, schedule.branchId))
    .where(
      and(
        inArray(schedule.memberId, [...memberIds]),
        isNull(schedule.archivedAt),
        isNull(branch.archivedAt),
      ),
    );
  const weeks = await weeksOf(
    tx,
    schedules.map((s) => s.id),
  );
  return schedules.some(({ id, timeZone }) => {
    const set = weekSet(weeks.get(id) ?? [], todayIn(timeZone, { now: () => now }));
    return [set.current, set.pending, set.temporary].some((w) => (w?.shifts.length ?? 0) > 0);
  });
}

export interface WeekSet {
  current: WeekWithShifts | null;
  pending: WeekWithShifts | null;
  temporary: WeekWithShifts | null;
}

/**
 * Today's usual week (the latest from today or before), the scheduled change (the first usual
 * week after today) and the temporary week not yet ended.
 */
export function weekSet(weeks: readonly WeekWithShifts[], today: string): WeekSet {
  const usual = weeks.filter((w) => w.row.effectiveUntil === null);
  const current = usual.filter((w) => w.row.effectiveFrom <= today).at(-1) ?? null;
  const pending = usual.find((w) => w.row.effectiveFrom > today) ?? null;
  const temporary =
    weeks.filter((w) => w.row.effectiveUntil !== null && w.row.effectiveUntil >= today).at(-1) ??
    null;
  return { current, pending, temporary };
}

export const shiftView = (s: ShiftRow): WeeklyShift => ({
  weekday: s.weekday,
  start: timeOf(s.startMinute),
  end: timeOf(s.endMinute),
  mode: s.mode,
  capacity: s.capacity,
});

export const weekView = (w: WeekWithShifts | null): ScheduleWeek | null =>
  w === null
    ? null
    : {
        effectiveFrom: w.row.effectiveFrom,
        effectiveUntil: w.row.effectiveUntil,
        shifts: w.shifts.map(shiftView),
      };

/** The shifts of a request as rows to write (minutes of the wall clock). */
export const shiftRows = (shifts: readonly WeeklyShift[]) =>
  shifts.map((s) => ({
    weekday: s.weekday,
    startMinute: minutesOf(s.start),
    endMinute: minutesOf(s.end),
    mode: s.mode,
    capacity: s.mode === 'queue' ? s.capacity : null,
  }));

/** Adds a week of `scheduleId` with its shifts. */
export async function writeWeek(
  tx: Tx,
  scope: RequestScope,
  scheduleId: string,
  week: { from: string; until: string | null; shifts: readonly WeeklyShift[] },
): Promise<void> {
  const [row] = await tx
    .insert(scheduleWeek)
    .values({
      tenantId: scope.tenantId,
      scheduleId,
      effectiveFrom: week.from,
      effectiveUntil: week.until,
      createdBy: scope.userId,
    })
    .returning({ id: scheduleWeek.id });
  if (!row) throw new Error('week not written');
  if (week.shifts.length === 0) return;
  await tx
    .insert(scheduleShift)
    .values(
      shiftRows(week.shifts).map((s) => ({ ...s, tenantId: scope.tenantId, weekId: row.id })),
    );
}

/** Deletes weeks with their shifts. */
export async function deleteWeeks(tx: Tx, weekIds: readonly string[]): Promise<void> {
  if (weekIds.length === 0) return;
  await tx.delete(scheduleShift).where(inArray(scheduleShift.weekId, [...weekIds]));
  await tx.delete(scheduleWeek).where(inArray(scheduleWeek.id, [...weekIds]));
}

/** The active schedules of `memberIds` in a branch, by member. */
export async function activeSchedules(
  tx: Tx,
  branchId: string,
  memberIds: readonly string[],
): Promise<Map<string, ScheduleRow>> {
  if (memberIds.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(schedule)
    .where(
      and(
        eq(schedule.branchId, branchId),
        inArray(schedule.memberId, [...memberIds]),
        isNull(schedule.archivedAt),
      ),
    );
  return new Map(rows.map((r) => [r.memberId, r]));
}

/** The doctor's active schedules in the clinic's other active branches, by branch name. */
export async function otherSchedules(
  tx: Tx,
  memberId: string,
  branchId: string,
): Promise<{ schedule: ScheduleRow; branchName: string }[]> {
  const rows = await tx
    .select({ schedule, branchName: branch.name })
    .from(schedule)
    .innerJoin(
      branch,
      and(eq(branch.tenantId, schedule.tenantId), eq(branch.id, schedule.branchId)),
    )
    .where(
      and(
        eq(schedule.memberId, memberId),
        ne(schedule.branchId, branchId),
        isNull(schedule.archivedAt),
        isNull(branch.archivedAt),
      ),
    );
  const collator = new Intl.Collator('ar');
  return rows.sort((a, b) => collator.compare(a.branchName, b.branchName));
}

/** Adds the schedule (`current` undefined) or saves its step and cap, stamped `at`. */
export async function saveSchedule(
  tx: Tx,
  scope: RequestScope,
  current: ScheduleRow | undefined,
  input: { memberId: string; branchId: string; stepMinutes: number; overbookLimit: number },
  at: Date,
): Promise<ScheduleRow> {
  const fields = {
    stepMinutes: input.stepMinutes,
    overbookLimit: input.overbookLimit,
    updatedBy: scope.userId,
    updatedAt: at,
  };
  const [row] = current
    ? await tx.update(schedule).set(fields).where(eq(schedule.id, current.id)).returning()
    : await tx
        .insert(schedule)
        .values({
          ...fields,
          tenantId: scope.tenantId,
          memberId: input.memberId,
          branchId: input.branchId,
          createdBy: scope.userId,
          createdAt: at,
        })
        .returning();
  if (!row) throw new Error('schedule not written');
  return row;
}

/** A week's dates: from, and until for a temporary week (null: the usual week). */
export type WeekDates = Pick<WeekRow, 'effectiveFrom' | 'effectiveUntil'>;

/** The last date a week holds: a temporary week's end, the day before the next usual week, or null (open). */
export function weekEnd(
  week: WeekDates,
  all: readonly WeekDates[],
  addDay: (d: string, n: number) => string,
): string | null {
  if (week.effectiveUntil !== null) return week.effectiveUntil;
  const next = all
    .filter((w) => w.effectiveUntil === null && w.effectiveFrom > week.effectiveFrom)
    .map((w) => w.effectiveFrom)
    .sort()[0];
  return next === undefined ? null : addDay(next, -1);
}

/**
 * Archives the member's active schedules in the branches where they are no longer a doctor (all
 * of them when deactivated), one `schedule.archived` row each (spec A-04 edge case "A deactivated
 * doctor"). The booked appointments stay; A-04-05 lists them to move.
 */
export async function archiveLeftSchedules(
  tx: Tx,
  scope: RequestScope,
  memberId: string,
  requestId: string,
  at: Date,
): Promise<void> {
  // The doctor's lock, as a week save takes it: a save racing this cannot leave an active
  // schedule behind (security review L1).
  await lockDoctor(tx, scope.tenantId, memberId);
  const active = await tx
    .select()
    .from(schedule)
    .where(and(eq(schedule.memberId, memberId), isNull(schedule.archivedAt)));
  for (const row of active) {
    if (await isDoctorOf(tx, memberId, row.branchId)) continue;
    const stamp = new Date(Math.max(at.getTime(), row.updatedAt.getTime() + 1));
    await tx
      .update(schedule)
      .set({ archivedAt: stamp, updatedAt: stamp, updatedBy: scope.userId })
      .where(eq(schedule.id, row.id));
    await auditSetup(tx, scope, 'schedule.archived', row.id, requestId, {
      memberId,
      branchId: row.branchId,
    });
  }
}
