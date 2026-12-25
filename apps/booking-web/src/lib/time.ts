// Days and times as the page says them (slice A-11a-03; drawings `A11Clinic`, `A11Doctor`): the
// branch's own zone and 24 hours, never the visitor's; the week from Saturday (OD-61).
import type { NextFree, PublicBranch } from '@shifa/contracts';
import { FORMAT_LOCALE } from '@shifa/i18n/format-locale';
import { ltr, type SiteText } from './ltr.ts';

const DAY = 86_400_000;

/** `2026-12-24` of `at` in `zone`. */
export const dateIn = (zone: string, at: Date): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);

/** `09:15`. */
export const clockIn = (zone: string, at: Date): string =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);

const noon = (date: string) => new Date(`${date}T12:00:00Z`);
const WEEKDAY = new Intl.DateTimeFormat(FORMAT_LOCALE, { timeZone: 'UTC', weekday: 'long' });
/** «الخميس». */
export const dayName = (date: string): string => WEEKDAY.format(noon(date));
/** The weekday as the week editor counts it, 0 Saturday. */
const weekdayOf = (date: string): number => (noon(date).getUTCDay() + 1) % 7;
/** «الخميس» of 0 to 6; 2000-01-01 was a Saturday. */
const nameOf = (weekday: number): string => dayName(`2000-01-0${String(weekday + 1)}`);

/** `24/12`, with the year when it is not this one. */
export function shortDate(date: string, today: string): string {
  const [y = '', m = '', d = ''] = date.split('-');
  const short = `${String(Number(d))}/${String(Number(m))}`;
  return ltr(y === today.slice(0, 4) ? short : `${short}/${y}`);
}

/** `24/12/2026`. */
export function fullDate(date: string): string {
  const [y = '', m = '', d = ''] = date.split('-');
  return ltr(`${String(Number(d))}/${String(Number(m))}/${y}`);
}

export interface Clock {
  text: SiteText;
  zone: string;
  now: Date;
}

const daysFrom = (today: string, date: string) =>
  Math.round((noon(date).getTime() - noon(today).getTime()) / DAY);

/** «اليوم», «غدًا الخميس», «السبت». */
function dayWord({ text }: Clock, date: string, today: string): string {
  const ahead = daysFrom(today, date);
  if (ahead === 0) return text('today');
  return ahead === 1 ? text('tomorrow', { day: dayName(date) }) : dayName(date);
}

/** Over a day's times: «غدًا الخميس 24/12». */
export function dayLine(clock: Clock, date: string): string {
  const today = dateIn(clock.zone, clock.now);
  const day = dayWord(clock, date, today);
  return clock.text('dayAndDate', { day, date: shortDate(date, today) });
}

/** «اليوم 10:30», «غدًا الخميس 09:15», «السبت 26/12، 11:30». */
export function whenLine(clock: Clock, startsAt: string): string {
  const at = new Date(startsAt);
  const today = dateIn(clock.zone, clock.now);
  const date = dateIn(clock.zone, at);
  const day = dayWord(clock, date, today);
  const time = ltr(clockIn(clock.zone, at));
  return daysFrom(today, date) <= 1
    ? clock.text('whenNear', { day, time })
    : clock.text('whenFar', { day, date: shortDate(date, today), time });
}

/** «22:00», «منتصف الليل» for the end of a day: «حتى 00:00» reads as closed already. */
export function endTime(clock: Clock, at: Date): string {
  const time = clockIn(clock.zone, at);
  return time === '00:00' ? clock.text('midnight') : ltr(time);
}

/** Its next numbers are of another day: this evening's page already gives Saturday's. */
export const queueDate = (clock: Clock, next: NextFree): string | undefined =>
  next.date === dateIn(clock.zone, clock.now) ? undefined : next.date;

/** «الدور اليوم», or «الدور السبت 26/12» of a queue that opens another day. */
export function queueTitle(clock: Clock, next: NextFree): string {
  const date = queueDate(clock, next);
  return date === undefined
    ? clock.text('queueToday')
    : clock.text('queueOn', { day: dayLine(clock, date) });
}

/** The box of a doctor's card: «أقرب موعد» or «الدور اليوم», and what follows. */
export function nextLine(clock: Clock, next: NextFree): { label: string; value: string } {
  const { text } = clock;
  if (next.kind === 'queue') {
    const args = { now: ltr(String(next.now)), next: ltr(String(next.nextNumber)) };
    return {
      label: queueTitle(clock, next),
      value: text(typeof next.now === 'number' ? 'queueLine' : 'queueLineFirst', args),
    };
  }
  if (next.kind === 'full') return { label: text('queueToday'), value: text('queueFull') };
  const label = text('nearest');
  if (next.startsAt !== undefined) return { label, value: whenLine(clock, next.startsAt) };
  return { label, value: noneLine(clock, next.searchedUntil) };
}

export function noneLine(clock: Clock, until: string | undefined): string {
  if (until === undefined) return clock.text('noneSoon');
  const today = dateIn(clock.zone, clock.now);
  return clock.text('noneUntil', { date: shortDate(until, today) });
}

/** How soon, as the API orders its doctors: when the number is expected, or the time itself. */
export function soonness(next: NextFree | null): number {
  if (next === null) return Number.POSITIVE_INFINITY;
  const at = next.expectedAt ?? next.startsAt ?? next.opensAt ?? undefined;
  return at === undefined ? Number.MAX_SAFE_INTEGER : Date.parse(at);
}

type Range = PublicBranch['hours'][number]['ranges'][number];
const isAllDay = ({ start, end }: Range) => start === '00:00' && (end === '24:00' || end === start);

/** «مفتوح الآن حتى 20:00» of the branch that closes last; null when all are closed. */
export function openLine(clock: Clock, branches: readonly PublicBranch[]): string | null {
  const [last] = branches
    .flatMap((b) => (b.openNow ? [{ branch: b, until: Date.parse(b.openNow.until) }] : []))
    .sort((a, b) => b.until - a.until);
  if (last === undefined) return null;
  const at: Clock = { ...clock, zone: last.branch.timeZone };
  const today = weekdayOf(dateIn(at.zone, at.now));
  const ranges = last.branch.hours.find((h) => h.weekday === today)?.ranges ?? [];
  return ranges.some(isAllDay)
    ? clock.text('openAllDay')
    : clock.text('openUntil', { time: endTime(at, new Date(last.until)) });
}

export interface HoursRow {
  days: string;
  /** Null: closed. */
  times: string | null;
  today: boolean;
}

/** The week from Saturday, neighbouring days with the same hours in one row. */
export function hoursRows(clock: Clock, hours: PublicBranch['hours']): HoursRow[] {
  const { text } = clock;
  const today = weekdayOf(dateIn(clock.zone, clock.now));
  const groups: { from: number; to: number; times: string | null }[] = [];
  for (const { weekday, ranges } of [...hours].sort((a, b) => a.weekday - b.weekday)) {
    const times =
      ranges.length === 0
        ? null
        : ranges
            .map((r) => (isAllDay(r) ? text('allDay') : ltr(`${r.start}–${r.end}`)))
            .join(text('rangeJoin'));
    const last = groups.at(-1);
    if (last?.times === times && last.to === weekday - 1) last.to = weekday;
    else groups.push({ from: weekday, to: weekday, times });
  }
  return groups.map(({ from, to, times }) => {
    const [first, last] = [nameOf(from), nameOf(to)];
    const days =
      from === to
        ? first
        : to === from + 1
          ? text('dayPair', { first, second: last })
          : text('dayRange', { from: first, to: last });
    return { days, times, today: from <= today && today <= to };
  });
}
