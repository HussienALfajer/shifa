// Time on the appointment screens (slice A-04-07; spec A-04 criterion 1; OD-61, OD-62): every
// instant is drawn in the branch's zone that the answer names, never the device's; 24-hour
// `HH:mm` in Western digits; weeks start on Saturday. Dates are ISO `YYYY-MM-DD` of that zone.
// Pure functions, so a Damascus day across the daylight-saving change is tested without a clock.

const pad = (n: number) => String(n).padStart(2, '0');

const formatters = new Map<string, Intl.DateTimeFormat>();

function partsIn(instant: string | number | Date, timeZone: string) {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, format);
  }
  const at = instant instanceof Date ? instant : new Date(instant);
  const out: Record<string, number> = {};
  for (const p of format.formatToParts(at)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out['year'] ?? 0,
    month: out['month'] ?? 0,
    day: out['day'] ?? 0,
    hour: out['hour'] ?? 0,
    minute: out['minute'] ?? 0,
    second: out['second'] ?? 0,
  };
}

/** `HH:mm` of an instant in the zone. */
export function wallClock(instant: string | number | Date, timeZone: string): string {
  const p = partsIn(instant, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/**
 * An expected time as `HH:mm`, or nothing once it has passed: an estimate is never an hour behind
 * (as the booking site says it, `numberWhen()`). The number is what the patient follows then.
 */
export const etaClock = (instant: string, timeZone: string): string | undefined =>
  Date.parse(instant) < Date.now() ? undefined : wallClock(instant, timeZone);

/** The zone's date of an instant, `YYYY-MM-DD`. */
export function dayIn(instant: string | number | Date, timeZone: string): string {
  const p = partsIn(instant, timeZone);
  return `${String(p.year)}-${pad(p.month)}-${pad(p.day)}`;
}

/** Today in the zone. */
export function todayIn(timeZone: string, now: number = Date.now()): string {
  return dayIn(now, timeZone);
}

/** Minutes the zone is ahead of UTC at that instant. */
function offsetAt(ms: number, timeZone: string): number {
  const p = partsIn(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60_000);
}

/**
 * The instant of a wall-clock time on a date in the zone (ISO, UTC). A time skipped by the
 * daylight-saving change lands after the gap; a repeated one takes its first occurrence.
 */
export function instantOf(date: string, time: string, timeZone: string): string {
  const [y = 0, m = 0, d = 0] = date.split('-').map(Number);
  const [hh = 0, mm = 0] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - offsetAt(guess, timeZone) * 60_000;
  const second = guess - offsetAt(first, timeZone) * 60_000;
  const earlier = Math.min(first, second);
  const at = wallClock(earlier, timeZone) === `${pad(hh)}:${pad(mm)}` ? earlier : second;
  return new Date(at).toISOString();
}

const utcOf = (date: string) => {
  const [y = 0, m = 0, d = 0] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const isoOf = (at: Date) =>
  `${String(at.getUTCFullYear())}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;

export function addDays(date: string, days: number): string {
  const at = utcOf(date);
  at.setUTCDate(at.getUTCDate() + days);
  return isoOf(at);
}

/** 0 Saturday … 6 Friday (OD-61). */
export function weekdayOf(date: string): number {
  return (utcOf(date).getUTCDay() + 1) % 7;
}

/** The Saturday on or before the date. */
export function weekStart(date: string): string {
  return addDays(date, -weekdayOf(date));
}

/** `YYYY-MM` of a date, and the month after or before. */
export const monthOf = (date: string) => date.slice(0, 7);
export function addMonths(month: string, n: number): string {
  const [y = 0, m = 1] = month.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${String(at.getUTCFullYear())}-${pad(at.getUTCMonth() + 1)}`;
}

/** `HH:mm` → minutes after midnight (`24:00` → 1440). */
export function minutesOf(time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}

export const timeOf = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** A pressed time rounded down to the shift's step from its start (improvement 2). */
export function roundToStep(time: string, shiftStart: string, step: number): string {
  const start = minutesOf(shiftStart);
  const at = minutesOf(time);
  if (step <= 0 || at <= start) return timeOf(Math.max(start, at));
  return timeOf(start + Math.floor((at - start) / step) * step);
}

/** `dd/mm` (a short date, `3/12` style written with two digits) of an ISO date. */
export function dayMonth(date: string): string {
  const [, m = 0, d = 0] = date.split('-').map(Number);
  return `${pad(d)}/${pad(m)}`;
}

/** `dd/mm/yyyy` of an ISO date. */
export function fullDate(date: string): string {
  const [y = 0, m = 0, d = 0] = date.split('-').map(Number);
  return `${pad(d)}/${pad(m)}/${String(y)}`;
}

/** `HH:mm` of an instant of `today`; of another day, with its date before it. */
export function dayClock(instant: string | number | Date, timeZone: string, today: string): string {
  const day = dayIn(instant, timeZone);
  const time = wallClock(instant, timeZone);
  return day === today ? time : `${fullDate(day)} ${time}`;
}

/** Part of the day of a wall-clock time: «صباحاً» before 12, «بعد الظهر» before 17, else «مساءً». */
export function partOfDay(time: string): 'morning' | 'afternoon' | 'evening' {
  const at = minutesOf(time);
  if (at < 12 * 60) return 'morning';
  if (at < 17 * 60) return 'afternoon';
  return 'evening';
}

/** The hours a grid shows: from the earliest band or booking to the latest, whole hours. */
export function hoursToCover(
  ranges: readonly { from: string; to: string }[],
  fallback: { from: number; to: number } = { from: 8, to: 14 },
): { from: number; to: number } {
  if (ranges.length === 0) return fallback;
  const starts = ranges.map((r) => minutesOf(r.from));
  const ends = ranges.map((r) => minutesOf(r.to));
  const from = Math.max(0, Math.floor(Math.min(...starts) / 60));
  const to = Math.min(24, Math.ceil(Math.max(...ends) / 60));
  return { from, to: Math.max(to, from + 1) };
}
