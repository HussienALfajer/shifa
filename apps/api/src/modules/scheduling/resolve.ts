// The day resolver (spec A-04 criteria 6, 27; slice A-04-03 part 2): which shifts a doctor works
// in a branch on each of some dates. Pure: it reads the schedule's weeks, the exceptions and the
// branch's zone and returns instants; free time, queue occurrences, booking checks and «مواعيد
// تحتاج نقلاً» (A-04-04, A-04-05) all read their shifts through it. Rules, per date:
//   1. The week in effect: a temporary week holding the date wins; else the latest usual week
//      from that date or before. Its shifts on the date's weekday (source `week`).
//   2. Extra shifts on the date in this branch are added where no weekly shift already runs
//      (source `extra`).
//   3. Leave of the doctor (whole days, or a time range of one day) and closures of the branch
//      (whole days) take their time away from both: leave and closure win over an extra shift.
//   4. Wall clock → instants in the branch's zone (zone.ts, Temporal's `compatible`): a time in a
//      spring gap moves forward by the gap's length (02:30 → 03:30 when 02:00–03:00 is skipped),
//      one in an autumn overlap takes the earlier instant; a shift ends no later than 24:00, the
//      next day's first instant. A shift is dropped only if its end is not after its start.
import type { ShiftMode } from '@shifa/contracts';
import { addDays, dayBounds, instantOf } from './zone.ts';

/** Dates one call resolves at most (the calendar's month, free time's 31 days). */
export const RESOLVE_MAX_DAYS = 31;

export interface ResolverShift {
  weekday: number;
  /** Minutes after midnight of the wall clock; end ≤ 1440. */
  start: number;
  end: number;
  mode: ShiftMode;
  capacity: number | null;
}

export interface ResolverWeek {
  from: string;
  /** null: the usual week; a date: a temporary week, to that date. */
  until: string | null;
  shifts: readonly ResolverShift[];
}

export type ResolverException =
  | { kind: 'leave'; from: string; to: string; start: number | null; end: number | null }
  | { kind: 'closure'; from: string; to: string }
  | {
      kind: 'extra';
      date: string;
      start: number;
      end: number;
      mode: ShiftMode;
      stepMinutes: number | null;
      capacity: number | null;
    };

export interface ResolveInput {
  weeks: readonly ResolverWeek[];
  /** The schedule's step (the default 15 without a schedule). */
  stepMinutes: number;
  /** This doctor's leave, this branch's closures and this doctor's extra shifts here. */
  exceptions: readonly ResolverException[];
  zone: string;
  dates: readonly string[];
}

export interface ResolvedShift {
  date: string;
  /** Wall clock of the branch, `startMinute` < `endMinute` ≤ 1440. */
  startMinute: number;
  endMinute: number;
  start: Date;
  end: Date;
  mode: ShiftMode;
  stepMinutes: number | null;
  capacity: number | null;
  source: 'week' | 'extra';
}

export interface Piece {
  start: number;
  end: number;
}

/** 0 Saturday … 6 Friday (OD-61). */
export const weekdayOf = (date: string): number =>
  (new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7;

/** The week in effect on `date`. */
export function weekOn(weeks: readonly ResolverWeek[], date: string): ResolverWeek | null {
  const byFrom = (a: ResolverWeek, b: ResolverWeek) => a.from.localeCompare(b.from);
  const temporary = weeks
    .filter((w) => w.until !== null && w.from <= date && date <= w.until)
    .sort(byFrom)
    .at(-1);
  if (temporary) return temporary;
  return (
    weeks
      .filter((w) => w.until === null && w.from <= date)
      .sort(byFrom)
      .at(-1) ?? null
  );
}

/** `pieces` without the parts `cuts` cover. */
export function subtract(pieces: readonly Piece[], cuts: readonly Piece[]): Piece[] {
  let out = [...pieces];
  for (const cut of cuts) {
    out = out.flatMap((p) => {
      if (cut.end <= p.start || p.end <= cut.start) return [p];
      const parts: Piece[] = [];
      if (p.start < cut.start) parts.push({ start: p.start, end: cut.start });
      if (cut.end < p.end) parts.push({ start: cut.end, end: p.end });
      return parts;
    });
  }
  return out;
}

const WHOLE_DAY: Piece = { start: 0, end: 1440 };

/** What leave and closures take away from `date`. */
export function blockedOn(exceptions: readonly ResolverException[], date: string): Piece[] {
  return exceptions.flatMap((e) => {
    if (e.kind === 'extra' || date < e.from || e.to < date) return [];
    if (e.kind === 'closure' || e.start === null || e.end === null) return [WHOLE_DAY];
    return [{ start: e.start, end: e.end }];
  });
}

function instantAt(date: string, minute: number, zone: string): Date {
  if (minute >= 1440) return dayBounds(date, zone).end;
  const hh = String(Math.floor(minute / 60)).padStart(2, '0');
  const mm = String(minute % 60).padStart(2, '0');
  return instantOf(date, `${hh}:${mm}`, zone);
}

type DayShift = Omit<ResolvedShift, 'start' | 'end' | 'date'>;

/** The wall-clock shifts of one date, by start. */
function dayShifts(input: ResolveInput, date: string): DayShift[] {
  const blocked = blockedOn(input.exceptions, date);
  const weekday = weekdayOf(date);
  const weekly = (weekOn(input.weeks, date)?.shifts ?? []).filter((s) => s.weekday === weekday);
  const day: DayShift[] = [];
  for (const s of weekly) {
    for (const p of subtract([s], blocked)) {
      day.push({
        startMinute: p.start,
        endMinute: p.end,
        mode: s.mode,
        stepMinutes: s.mode === 'slot' ? input.stepMinutes : null,
        capacity: s.mode === 'queue' ? s.capacity : null,
        source: 'week',
      });
    }
  }
  for (const e of input.exceptions) {
    if (e.kind !== 'extra' || e.date !== date) continue;
    for (const p of subtract([{ start: e.start, end: e.end }], [...weekly, ...blocked])) {
      day.push({
        startMinute: p.start,
        endMinute: p.end,
        mode: e.mode,
        stepMinutes: e.mode === 'slot' ? (e.stepMinutes ?? input.stepMinutes) : null,
        capacity: e.mode === 'queue' ? e.capacity : null,
        source: 'extra',
      });
    }
  }
  return day.sort((a, b) => a.startMinute - b.startMinute);
}

/** The shifts of every date, by date then start. */
export function resolveShifts(input: ResolveInput): ResolvedShift[] {
  const out: ResolvedShift[] = [];
  for (const date of input.dates) {
    for (const s of dayShifts(input, date)) {
      const start = instantAt(date, s.startMinute, input.zone);
      const end = instantAt(date, s.endMinute, input.zone);
      // Both ends move by a gap alike, so this guards only a degenerate shift.
      if (end.getTime() > start.getTime()) out.push({ ...s, date, start, end });
    }
  }
  return out;
}

/** `from` to `to` (both included), at most RESOLVE_MAX_DAYS dates; null when longer or reversed. */
export function datesBetween(from: string, to: string): string[] | null {
  if (to < from) return null;
  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    dates.push(d);
    if (dates.length > RESOLVE_MAX_DAYS) return null;
  }
  return dates;
}
