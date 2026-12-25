// The words of «طلبات الحجز» and of the marks of online bookings (slice A-11a-05): the `onlineRequests`
// namespace of @shifa/i18n, typed by its keys, and when a request is, waits until and was made.
import type { OnlineRequestsKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { type AppointmentText, nearDay } from '../appointments/text.ts';
import { dayIn, dayMonth, todayIn, wallClock } from '../appointments/time.ts';
import type { DeclineReason, OnlineRequest } from './data.ts';

export type RequestText = (key: OnlineRequestsKey, values?: Record<string, unknown>) => string;

export function useRequestText(): RequestText {
  const { t } = useTranslation('onlineRequests');
  return (key, values) => t(key, values ?? {});
}

export const REASON = {
  doctor_unavailable: 'reasonDoctor',
  other_doctor: 'reasonOther',
  call_us: 'reasonCall',
  day_full: 'reasonFull',
} as const satisfies Record<DeclineReason, OnlineRequestsKey>;

/** A piece of left-to-right text inside an Arabic sentence. */
export const ltr = (value: string): string => `\u2066${value}\u2069`;

export interface Clock {
  zone: string;
  now: number;
}

/** «الخميس 24/12، 12:30», or «اليوم، الدور رقم 5». */
export function whenOf(
  text: RequestText,
  days: AppointmentText,
  { startsAt, number }: Pick<OnlineRequest, 'startsAt' | 'number'>,
  { zone, now }: Clock,
): string {
  const day = nearDay(days, dayIn(startsAt, zone), todayIn(zone, now));
  return number === null
    ? text('slotTime', { day, time: ltr(wallClock(startsAt, zone)) })
    : text('queueNumber', { day, number });
}

const MINUTE = 60_000;
/** From here on the minutes left are counted aloud. */
const SOON_MINUTES = 60;

/** How long is left to answer: «بقيت 35 دقيقة» within the hour, else until when. */
export function leftOf(
  text: RequestText,
  days: AppointmentText,
  decideBy: string,
  { zone, now }: Clock,
): { soon: boolean; words: string } {
  const minutes = Math.floor((Date.parse(decideBy) - now) / MINUTE);
  if (minutes < SOON_MINUTES) {
    return { soon: true, words: text('leftMinutes', { count: Math.max(0, minutes) }) };
  }
  const time = ltr(wallClock(decideBy, zone));
  const [day, today] = [dayIn(decideBy, zone), todayIn(zone, now)];
  const near = nearDay(days, day, today);
  if (day === today) return { soon: false, words: text('leftToday', { time }) };
  return near === days('tomorrowWord')
    ? { soon: false, words: text('leftTomorrow', { time }) }
    : { soon: false, words: text('leftDate', { time, date: dayMonth(day) }) };
}

/** «منذ 20 دقيقة», «منذ 3 ساعات», «منذ يومين». */
export function agoOf(text: RequestText, at: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(at)) / MINUTE));
  if (minutes < 60) return text('agoMinutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return text('agoHours', { count: hours });
  return text('agoDays', { count: Math.floor(hours / 24) });
}
