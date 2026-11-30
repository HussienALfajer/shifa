// A branch's wall clock and instants (spec A-04 criterion 1, OD-150; slice A-04-02). Instants are
// `Date`s (UTC); dates are `YYYY-MM-DD` and times `HH:mm` in the branch's IANA zone, read from the
// runtime's zone data (Intl). A wall time that does not exist (a spring gap) moves forward by the
// gap; one that happens twice (an autumn overlap) takes the earlier instant: Temporal's
// `compatible` disambiguation. Weekdays count from Saturday 0 to Friday 6 (OD-61). Every later
// A-04 slice reads times through these functions, with the injected clock for "now".
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import type { Clock } from '../../platform/clock.ts';

export { DEFAULT_TIME_ZONE };

export interface WallClock {
  /** `YYYY-MM-DD` in the zone. */
  date: string;
  /** `HH:mm`, 24-hour, in the zone. */
  time: string;
  /** 0 Saturday … 6 Friday (OD-61). */
  weekday: number;
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTE = 60_000;
const DAY = 86_400_000;

const formats = new Map<string, Intl.DateTimeFormat>();

function formatOf(zone: string): Intl.DateTimeFormat {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formats.set(zone, format);
  }
  return format;
}

interface Fields {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function fieldsOf(instant: Date, zone: string): Fields {
  const parts: Record<string, number> = {};
  for (const part of formatOf(zone).formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return {
    year: parts['year'] ?? 0,
    month: parts['month'] ?? 0,
    day: parts['day'] ?? 0,
    hour: parts['hour'] ?? 0,
    minute: parts['minute'] ?? 0,
    second: parts['second'] ?? 0,
  };
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** The zone's offset from UTC at `instant`, in minutes (Damascus: 180). */
export function offsetMinutes(instant: Date, zone: string): number {
  const f = fieldsOf(instant, zone);
  const asUtc = Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute, f.second);
  const whole = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((asUtc - whole) / MINUTE);
}

/** The wall clock of `instant` in `zone`. */
export function wallClockOf(instant: Date, zone: string): WallClock {
  const f = fieldsOf(instant, zone);
  // getUTCDay: Sunday 0 … Saturday 6 → Saturday 0 … Friday 6.
  const weekday = (new Date(Date.UTC(f.year, f.month - 1, f.day)).getUTCDay() + 1) % 7;
  return {
    date: `${pad(f.year, 4)}-${pad(f.month)}-${pad(f.day)}`,
    time: `${pad(f.hour)}:${pad(f.minute)}`,
    weekday,
  };
}

/** Milliseconds of a date at 00:00 UTC; throws on a malformed or impossible date. */
function dateMs(date: string): number {
  const m = DATE.exec(date);
  if (!m) throw new RangeError('malformed date');
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
    throw new RangeError('impossible date');
  }
  return ms;
}

function timeMs(time: string): number {
  const m = TIME.exec(time);
  if (!m) throw new RangeError('malformed time');
  return (Number(m[1]) * 60 + Number(m[2])) * MINUTE;
}

/**
 * The instant of a wall-clock `date` and `time` in `zone`. A time in a gap moves forward by the
 * gap (02:30 on a spring-forward night is 03:30); a time in an overlap is its earlier instant.
 */
export function instantOf(date: string, time: string, zone: string): Date {
  const local = dateMs(date) + timeMs(time);
  // The offsets a day either side: the wall time lies under one of them (or in their gap).
  const before = offsetMinutes(new Date(local - DAY), zone) * MINUTE;
  const after = offsetMinutes(new Date(local + DAY), zone) * MINUTE;
  const candidates = [...new Set([before, after])]
    .map((offset) => local - offset)
    .filter((ms) => offsetMinutes(new Date(ms), zone) * MINUTE === local - ms)
    .sort((a, b) => a - b);
  const earliest = candidates[0];
  if (earliest !== undefined) return new Date(earliest);
  // A gap: read it with the offset before the change, which lands as far after the gap's end.
  return new Date(local - before);
}

/** The first and the next day's first instant of `date` in `zone` (23, 24 or 25 hours). */
export function dayBounds(date: string, zone: string): { start: Date; end: Date } {
  return { start: instantOf(date, '00:00', zone), end: instantOf(addDays(date, 1), '00:00', zone) };
}

/** Today's date in `zone` by the injected clock. */
export function todayIn(zone: string, clock: Clock): string {
  return wallClockOf(clock.now(), zone).date;
}

/** `date` moved by whole days (calendar arithmetic, no zone). */
export function addDays(date: string, days: number): string {
  const d = new Date(dateMs(date) + days * DAY);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
