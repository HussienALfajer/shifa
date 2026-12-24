// The period of a report and the one it is compared with (spec A-12 criterion 1; A-12-01 gap 3), as
// calendar days with no zone and no clock of their own; each branch turns them into its instants.
// * «اليوم» against yesterday; «هذا الشهر» up to today against the same days of the month before;
//   «الشهر الماضي», and two dates that are exactly a calendar month, against the whole month before;
//   any other two dates against as many days before them.
// * The series goes by day, and by month past 92 days.
import type { ReportPeriod } from '@shifa/contracts';
import { addDays, dayBounds } from '../scheduling/index.ts';

export interface DaySpan {
  from: string;
  to: string;
}

export interface Period {
  kind: ReportPeriod;
  now: DaySpan;
  before: DaySpan;
  bucket: 'day' | 'month';
}

const DAY_MS = 86_400_000;
const MONTH_BUCKET_FROM = 93;

const utc = (day: string): number => Date.parse(`${day}T00:00:00Z`);

/** How many days the span holds, both ends included. */
export const daysIn = ({ from, to }: DaySpan): number => (utc(to) - utc(from)) / DAY_MS + 1;

/** `day` less `other`, in days. */
export const daysBetween = (other: string, day: string): number => (utc(day) - utc(other)) / DAY_MS;

export const monthOf = (day: string): string => day.slice(0, 7);

/** The whole month `YYYY-MM`. */
export function monthSpan(month: string): DaySpan {
  const [y = 0, m = 1] = month.split('-').map(Number);
  return {
    from: `${month}-01`,
    to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10),
  };
}

/** The month `by` months after `month` (before, when negative). */
export function shiftMonth(month: string, by: number): string {
  const [y = 0, m = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

const isWholeMonth = (s: DaySpan): boolean => {
  const whole = monthSpan(monthOf(s.from));
  return s.from === whole.from && s.to === whole.to;
};

/** The days `now` is compared with. */
export function spanBefore(kind: ReportPeriod, now: DaySpan): DaySpan {
  if (isWholeMonth(now)) return monthSpan(shiftMonth(monthOf(now.from), -1));
  if (kind === 'month') {
    const before = monthSpan(shiftMonth(monthOf(now.from), -1));
    const same = `${monthOf(before.from)}-${now.to.slice(8)}`;
    // The 31st has no counterpart in a shorter month: up to its last day.
    return { from: before.from, to: same < before.to ? same : before.to };
  }
  const days = daysIn(now);
  return { from: addDays(now.from, -days), to: addDays(now.from, -1) };
}

/** What was asked, on the branch day `today`; nothing asked: the current month. */
export function resolvePeriod(
  asked: {
    period?: ReportPeriod | undefined;
    from?: string | undefined;
    to?: string | undefined;
  },
  today: string,
): Period {
  const kind = asked.period ?? (asked.from ? 'custom' : 'month');
  const now = ((): DaySpan => {
    if (kind === 'custom') return { from: asked.from ?? today, to: asked.to ?? today };
    if (kind === 'today') return { from: today, to: today };
    if (kind === 'last_month') return monthSpan(shiftMonth(monthOf(today), -1));
    return { from: `${monthOf(today)}-01`, to: today };
  })();
  return {
    kind,
    now,
    before: spanBefore(kind, now),
    bucket: daysIn(now) >= MONTH_BUCKET_FROM ? 'month' : 'day',
  };
}

/** The first days of the series: every day of the period, or of its months. */
export function bucketsOf({ now, bucket }: Period): string[] {
  const out: string[] = [];
  if (bucket === 'day') {
    for (let day = now.from; day <= now.to; day = addDays(day, 1)) out.push(day);
    return out;
  }
  for (let month = monthOf(now.from); month <= monthOf(now.to); month = shiftMonth(month, 1)) {
    out.push(`${month}-01`);
  }
  return out;
}

/** The instants of `span` in `zone`: from the first day's start to the last day's end. */
export function instantsOf(span: DaySpan, zone: string): { lo: Date; hi: Date } {
  return { lo: dayBounds(span.from, zone).start, hi: dayBounds(span.to, zone).end };
}

/** The month the home shows on `today`: the last one until the 5th (criterion 44). */
export function homeMonth(today: string): string {
  return Number(today.slice(8)) <= 5 ? shiftMonth(monthOf(today), -1) : monthOf(today);
}
