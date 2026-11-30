// A doctor's shifts may not overlap across the clinic's branches on the same weekday (spec A-04
// criterion 4, 409 `shift_overlap`). A database constraint cannot see effective dates, so the
// save checks, under the doctor's transaction lock, every week of the doctor's other branches
// whose dates meet the new week's dates: on the weekdays those shared dates hold, a shift of
// each that overlaps (touching is fine) refuses the save. Times compare on the wall clock: a
// clinic's branches share one zone in practice (OD-150 keeps a zone per branch).

/** One shift as minutes of the wall clock. */
export interface Span {
  weekday: number;
  start: number;
  end: number;
}

/** A week's dates (`to` null: open) and its shifts. */
export interface DatedWeek {
  from: string;
  to: string | null;
  shifts: readonly Span[];
}

export interface OtherWeek extends DatedWeek {
  branchId: string;
  branchName: string;
}

export interface Clash {
  shift: Span;
  other: Span;
  branchId: string;
  branchName: string;
}

const DAY = 86_400_000;
const ms = (date: string): number => Date.parse(`${date}T00:00:00Z`);
/** 0 Saturday … 6 Friday (OD-61). */
const weekdayOf = (dayMs: number): number => (new Date(dayMs).getUTCDay() + 1) % 7;

/** The weekdays of the dates both weeks hold (none when they share no date). */
export function sharedWeekdays(a: DatedWeek, b: DatedWeek): Set<number> {
  const start = Math.max(ms(a.from), ms(b.from));
  const ends = [a.to, b.to].filter((d): d is string => d !== null).map(ms);
  const end = ends.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...ends);
  const days = new Set<number>();
  for (let day = start; day <= end && days.size < 7; day += DAY) days.add(weekdayOf(day));
  return days;
}

/** The first shift of `week` that overlaps a shift of another branch's week, or null. */
export function firstClash(week: DatedWeek, others: readonly OtherWeek[]): Clash | null {
  const sorted = [...week.shifts].sort((a, b) => a.weekday - b.weekday || a.start - b.start);
  for (const other of others) {
    const days = sharedWeekdays(week, other);
    for (const shift of sorted) {
      if (!days.has(shift.weekday)) continue;
      const hit = other.shifts.find(
        (o) => o.weekday === shift.weekday && o.start < shift.end && shift.start < o.end,
      );
      if (hit) return { shift, other: hit, branchId: other.branchId, branchName: other.branchName };
    }
  }
  return null;
}
