// The words of the messages' screens (slice A-09-05): the `messaging` namespace of @shifa/i18n, typed by
// its keys, and the moments these screens name («اليوم 09:20», «غدًا 08:12»).
import type { MessagingKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { DEFAULT_ZONE } from '../appointments/book/use-booking.ts';
import { dayIn, fullDate, wallClock } from '../appointments/time.ts';

export type MessagingText = (key: MessagingKey, values?: Record<string, unknown>) => string;

export function useMessagingText(): MessagingText {
  const { t } = useTranslation('messaging');
  return (key, values) => t(key, values ?? {});
}

/** The clinic's day and hour, whatever the device's clock is set to: an appointment is one of them. */
export const dayDate = (at: number): string => fullDate(dayIn(at, DEFAULT_ZONE));
const clockTime = (at: number): string => wallClock(at, DEFAULT_ZONE);

/** Whole days from `now` to `at`: 0 today, 1 tomorrow, -1 yesterday. */
function daysUntil(at: number, now: number): number {
  const day = (t: number) => Date.parse(`${dayIn(t, DEFAULT_ZONE)}T00:00:00Z`);
  return Math.round((day(at) - day(now)) / 86_400_000);
}

/** «اليوم 09:20», «أمس 19:05», «غدًا 08:12», else the date and the hour. */
export function momentOf(text: MessagingText, at: string, now = Date.now()): string {
  const when = Date.parse(at);
  const time = clockTime(when);
  const days = daysUntil(when, now);
  if (days === 0) return text('momentToday', { time });
  if (days === -1) return text('momentYesterday', { time });
  if (days === 1) return text('momentTomorrow', { time });
  return text('momentDate', { date: dayDate(when), time });
}

/** A phone heard from within the last minutes is there now. */
const NOW_MS = 5 * 60_000;

/** A figure's words for the last contact: «الآن», the hour today, else the day. A phone that is `gone`
 * (unlinked) is never there now. */
export function seenOf(
  text: MessagingText,
  at: string | null,
  gone = false,
  now = Date.now(),
): string {
  if (at === null) return text('momentNever');
  const when = Date.parse(at);
  if (!gone && now - when < NOW_MS) return text('momentNow');
  return daysUntil(when, now) === 0 ? clockTime(when) : dayDate(when).slice(0, 5);
}

/** Keeps a number or a masked phone left to right (LRI … PDI) and on one line in an Arabic sentence. */
export const isolated = (value: string): string => `\u2066${value.replaceAll(' ', '\u00a0')}\u2069`;
