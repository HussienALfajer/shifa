// Days and times of a booking as its patient reads them (slice A-11a-05; drawings `A11Book`, `A11My`):
// the branch's own zone, the full date where it is kept, «صباح» and «مساء» where a deadline is.
import { type BookingText, bookingText } from '@shifa/i18n/browser';
import { ltr } from '../lib/ltr.ts';
import { type Clock, clockIn, dateIn, dayLine, dayName, fullDate, shortDate } from '../lib/time.ts';
import { now } from './call.ts';

export const text: BookingText = bookingText;
export const clockFor = (zone: string): Clock => ({ text: bookingText, zone, now: now() });

/** `10:15`, in its own order. */
export const timeOf = (zone: string, at: string): string => ltr(clockIn(zone, new Date(at)));

/** «الخميس 24/12/2026، 10:15». */
export function fullWhen(zone: string, at: string): string {
  const date = dateIn(zone, new Date(at));
  return text('fullWhen', { day: dayName(date), date: fullDate(date), time: timeOf(zone, at) });
}

/** «اليوم», «غدًا الخميس 24/12»: of a day by itself. */
export function dayOf(zone: string, date: string): string {
  const clock = clockFor(zone);
  return date === dateIn(zone, clock.now) ? text('today') : dayLine(clock, date);
}

export interface Turn {
  number: number;
  date: string;
  expectedAt: string;
}

/** «دور 31 اليوم، نحو 11:50»; without the hour once it has passed: the turn itself is followed live. */
export function numberWhen(zone: string, { number, date, expectedAt }: Turn): string {
  const said = { number: ltr(String(number)), day: dayOf(zone, date) };
  return Date.parse(expectedAt) < now().getTime()
    ? text('numberDay', said)
    : text('numberWhen', { ...said, time: timeOf(zone, expectedAt) });
}

/** An estimate is never an hour that has passed. */
export const timeAhead = (zone: string, at: string): string =>
  timeOf(zone, new Date(Math.max(Date.parse(at), now().getTime())).toISOString());

export const whenOf = (zone: string, of: { startsAt: string; queue: Turn | null }): string =>
  of.queue === null ? fullWhen(zone, of.startsAt) : numberWhen(zone, of.queue);

/** «06:15 صباح الخميس», «08:15 صباح غد»: until when something may be done. */
export function untilWhen(zone: string, at: string): string {
  const { now: here } = clockFor(zone);
  const today = dateIn(zone, here);
  const date = dateIn(zone, new Date(at));
  const ahead = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  const day =
    ahead === 0
      ? text('dayToday')
      : ahead === 1
        ? text('dayTomorrow')
        : ahead > 1 && ahead < 7
          ? dayName(date)
          : `${dayName(date)} ${shortDate(date, today)}`;
  const morning = clockIn(zone, new Date(at)) < '12:00';
  return text(morning ? 'am' : 'pm', { time: timeOf(zone, at), day });
}

const MINUTE = 60_000;
export const minutesWords = (count: number): string => text('minutes', { count });
export const minutesBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / MINUTE);
