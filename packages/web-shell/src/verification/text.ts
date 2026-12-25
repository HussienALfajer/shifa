// The words of a doctor's verification (slice A-11a-03): the `verification` namespace of @shifa/i18n,
// typed by its keys, with how a moment, a day and a wait are said there.
import type { VerificationKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { clockTime, dayDate } from '../auth/dates.ts';

export type VerificationText = (key: VerificationKey, values?: Record<string, unknown>) => string;

export function useVerificationText(): VerificationText {
  const { t } = useTranslation('verification');
  return (key, values) => t(key, values ?? {});
}

const DAY_MS = 24 * 60 * 60_000;

/** «اليوم 09:05», «أمس 14:20», «20/12/2026». */
export function whenWords(text: VerificationText, iso: string, now = Date.now()): string {
  const at = Date.parse(iso);
  const day = dayDate(at);
  if (day === dayDate(now)) return text('today', { time: clockTime(at) });
  if (day === dayDate(now - DAY_MS)) return text('yesterday', { time: clockTime(at) });
  return day;
}

/** `2028-06-30` as `30/06/2028`, never through the device's time zone. */
export const isoDay = (iso: string): string => iso.split('-').reverse().join('/');

/** «20 دقيقة», «يومين و3 ساعات»: how long since `iso`, to the hour once a day has passed. */
export function waited(text: VerificationText, iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return text('timeMinutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return text('timeHours', { count: hours });
  const days = text('timeDays', { count: Math.floor(hours / 24) });
  const left = hours % 24;
  return left === 0 ? days : text('timeBoth', { days, hours: text('timeHours', { count: left }) });
}
