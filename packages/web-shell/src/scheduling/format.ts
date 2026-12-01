// Dates and clocks of the scheduling settings (slice A-04-08): ISO dates of the branch's zone shown
// with Western digits (OD-20) and the week from Saturday (OD-61); weekly times are wall-clock
// `HH:mm` and shown as typed (OD-62, 24 hours). Today is the branch's today, never the device's.
import { FORMAT_LOCALE } from '@shifa/i18n/runtime';

/** Weekdays `0` Saturday to `6` Friday (OD-61). */
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

const at = (iso: string) => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** Today in `timeZone` (`2026-12-01`). */
export function todayIn(timeZone: string, now = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** The time now in `timeZone` (`10:40`). */
export function clockIn(timeZone: string, now = Date.now()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
}

/** An ISO date plus `days`. */
export function addDays(iso: string, days: number): string {
  const d = at(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The weekday of an ISO date, `0` Saturday. */
export const weekdayOf = (iso: string): number => (at(iso).getUTCDay() + 1) % 7;

const LONG = new Intl.DateTimeFormat(FORMAT_LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const LONG_YEAR = new Intl.DateTimeFormat(FORMAT_LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const DAY_NAME = new Intl.DateTimeFormat(FORMAT_LOCALE, { timeZone: 'UTC', weekday: 'long' });

/** «الاثنين 7 كانون الأول», with the year when it is not `thisYear`'s. */
export function longDate(iso: string, today?: string): string {
  const sameYear = today?.slice(0, 4) === iso.slice(0, 4);
  return (sameYear ? LONG : LONG_YEAR).format(at(iso));
}

/** «الاثنين». */
export const dayName = (iso: string): string => DAY_NAME.format(at(iso));

/** «7/12», with «/2027» when not `today`'s year. */
export function shortDate(iso: string, today?: string): string {
  const [y = '', m = '', d = ''] = iso.split('-');
  const base = `${String(Number(d))}/${String(Number(m))}`;
  return today?.slice(0, 4) === y ? base : `${base}/${y}`;
}

/** «20–24/12» for a range in one month, «30/11–2/12» across months, one date when equal. */
export function rangeDate(from: string, to: string, today?: string): string {
  if (from === to) return shortDate(from, today);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const start = sameMonth ? String(Number(from.slice(8, 10))) : shortDate(from, today);
  return `${start}–${shortDate(to, today)}`;
}

/** Days from `from` to `to`, both counted. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000) + 1;
