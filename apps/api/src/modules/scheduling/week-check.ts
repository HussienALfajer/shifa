// The cross-branch check of a doctor's weeks (spec A-04 criterion 4, 409 `shift_overlap`; slice
// A-04-03, review B1). A save or a cancelled scheduled change moves the end of the weeks it keeps,
// so every week of the schedule that still holds a date from today on is checked, with its new
// end, against the doctor's weeks in the other active branches and their extra shifts there.
import { timeOf } from '@shifa/contracts';
import { scheduleException, type Tx } from '@shifa/db';
import { and, eq, gte, isNotNull, isNull, ne } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { type DatedWeek, firstClash, type OtherWeek } from './overlap.ts';
import { weekdayOf } from './resolve.ts';
import { otherSchedules, type WeekWithShifts, weekEnd, weeksOf } from './schedule-store.ts';
import { addDays } from './zone.ts';

/** A week to check: dates and shifts in minutes. */
export interface CheckedWeek {
  from: string;
  /** null: the usual week; a date: a temporary week's end. */
  until: string | null;
  shifts: readonly { weekday: number; start: number; end: number }[];
}

/** A stored week as the check reads it. */
export const checkedWeek = (w: WeekWithShifts): CheckedWeek => ({
  from: w.row.effectiveFrom,
  until: w.row.effectiveUntil,
  shifts: w.shifts.map((s) => ({ weekday: s.weekday, start: s.startMinute, end: s.endMinute })),
});

/** The doctor's weeks and extra shifts in the other active branches, each with its dates. */
async function othersOf(tx: Tx, memberId: string, branchId: string, today: string) {
  const others = await otherSchedules(tx, memberId, branchId);
  const weeks = await weeksOf(
    tx,
    others.map((o) => o.schedule.id),
  );
  const dated: OtherWeek[] = others.flatMap(({ schedule: row, branchName }) => {
    const list = weeks.get(row.id) ?? [];
    const rows = list.map((w) => w.row);
    return list.map((w) => ({
      branchId: row.branchId,
      branchName,
      from: w.row.effectiveFrom,
      to: weekEnd(w.row, rows, addDays),
      shifts: w.shifts.map((s) => ({ weekday: s.weekday, start: s.startMinute, end: s.endMinute })),
    }));
  });
  const names = new Map(others.map((o) => [o.schedule.branchId, o.branchName]));
  const extras = await tx
    .select()
    .from(scheduleException)
    .where(
      and(
        eq(scheduleException.kind, 'extra'),
        eq(scheduleException.memberId, memberId),
        isNull(scheduleException.removedAt),
        isNotNull(scheduleException.branchId),
        ne(scheduleException.branchId, branchId),
        gte(scheduleException.dateTo, today),
      ),
    );
  for (const e of extras) {
    if (e.branchId === null || e.startMinute === null || e.endMinute === null) continue;
    dated.push({
      branchId: e.branchId,
      branchName: names.get(e.branchId) ?? '',
      from: e.dateFrom,
      to: e.dateTo,
      shifts: [{ weekday: weekdayOf(e.dateFrom), start: e.startMinute, end: e.endMinute }],
    });
  }
  return dated;
}

/**
 * 409 `shift_overlap` when a shift of `weeks` (the schedule's weeks after the change) meets the
 * doctor's shift in another branch on a date both hold, from today on.
 */
export async function assertWeeksFree(
  tx: Tx,
  memberId: string,
  branchId: string,
  weeks: readonly CheckedWeek[],
  today: string,
): Promise<void> {
  const others = await othersOf(tx, memberId, branchId, today);
  if (others.length === 0) return;
  for (const week of weeks) {
    const to = weekEnd(
      { effectiveFrom: week.from, effectiveUntil: week.until },
      weeks.map((w) => ({ effectiveFrom: w.from, effectiveUntil: w.until })),
      addDays,
    );
    if (to !== null && to < today) continue;
    const dated: DatedWeek = {
      from: week.from < today ? today : week.from,
      to,
      shifts: week.shifts,
    };
    const clash = firstClash(dated, others);
    if (!clash) continue;
    throw ApiError.shiftOverlap({
      weekday: clash.shift.weekday,
      start: timeOf(clash.shift.start),
      end: timeOf(clash.shift.end),
      otherBranchId: clash.branchId,
      otherBranchName: clash.branchName,
      otherStart: timeOf(clash.other.start),
      otherEnd: timeOf(clash.other.end),
    });
  }
}
