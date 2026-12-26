// What the day resolver reads for a doctor in a branch (slice A-04-03 part 2): the schedule's
// weeks and step, the doctor's leave, the branch's closures and the doctor's extra shifts there,
// none removed. Exported for the free time, the booking checks and «مواعيد تحتاج نقلاً»
// (A-04-04, A-04-05), which read shifts only through `shiftsOf`.
import { scheduleException, type Tx } from '@shifa/db';
import { and, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { type ResolvedShift, type ResolverException, resolveShifts } from './resolve.ts';
import { activeSchedule, weeksOf } from './schedule-store.ts';

export type ExceptionRow = typeof scheduleException.$inferSelect;

const DEFAULT_STEP = 15;

/** An exception row as the resolver reads it. */
export function resolverException(row: ExceptionRow): ResolverException | null {
  if (row.kind === 'closure') return { kind: 'closure', from: row.dateFrom, to: row.dateTo };
  if (row.kind === 'leave') {
    return {
      kind: 'leave',
      from: row.dateFrom,
      to: row.dateTo,
      start: row.startMinute,
      end: row.endMinute,
    };
  }
  if (row.startMinute === null || row.endMinute === null || row.mode === null) return null;
  return {
    kind: 'extra',
    date: row.dateFrom,
    start: row.startMinute,
    end: row.endMinute,
    mode: row.mode,
    stepMinutes: row.stepMinutes,
    capacity: row.capacity,
  };
}

/**
 * The doctor's leave, the branch's closures and the doctor's extra shifts there, within dates.
 * `removed`: with those removed since, for what a day that passed was.
 */
export async function exceptionsFor(
  tx: Tx,
  memberId: string,
  branchId: string,
  from: string,
  to: string,
  removed = false,
): Promise<ExceptionRow[]> {
  return tx
    .select()
    .from(scheduleException)
    .where(
      and(
        removed ? undefined : isNull(scheduleException.removedAt),
        lte(scheduleException.dateFrom, to),
        gte(scheduleException.dateTo, from),
        or(
          and(eq(scheduleException.kind, 'leave'), eq(scheduleException.memberId, memberId)),
          and(eq(scheduleException.kind, 'closure'), eq(scheduleException.branchId, branchId)),
          and(
            eq(scheduleException.kind, 'extra'),
            eq(scheduleException.memberId, memberId),
            eq(scheduleException.branchId, branchId),
          ),
        ),
      ),
    );
}

/**
 * The doctor's resolved shifts in the branch on `dates` (ascending, ≤ 31). `planned`: as they were
 * meant, before any leave or closure.
 */
export async function shiftsOf(
  tx: Tx,
  memberId: string,
  branchId: string,
  zone: string,
  dates: readonly string[],
  planned = false,
): Promise<ResolvedShift[]> {
  const first = dates[0];
  const last = dates.at(-1);
  if (first === undefined || last === undefined) return [];
  const row = await activeSchedule(tx, memberId, branchId);
  const weeks = row ? ((await weeksOf(tx, [row.id])).get(row.id) ?? []) : [];
  const exceptions = (await exceptionsFor(tx, memberId, branchId, first, last))
    .map(resolverException)
    .filter((e): e is ResolverException => e !== null && (!planned || e.kind === 'extra'));
  return resolveShifts({
    weeks: weeks.map((w) => ({
      from: w.row.effectiveFrom,
      until: w.row.effectiveUntil,
      shifts: w.shifts.map((s) => ({
        weekday: s.weekday,
        start: s.startMinute,
        end: s.endMinute,
        mode: s.mode,
        capacity: s.capacity,
      })),
    })),
    stepMinutes: row?.stepMinutes ?? DEFAULT_STEP,
    exceptions,
    zone,
    dates,
  });
}
