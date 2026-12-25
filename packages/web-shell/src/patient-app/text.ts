// The words of the clinic's side of the patient app (slice A-11b-06): the `clinicApp` namespace of
// @shifa/i18n, typed by its keys, and a moment as its cards say it («اليوم 13:05», «يوم 16/12/2026 …»).
import type { ClinicAppKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { DEFAULT_ZONE } from '../appointments/book/use-booking.ts';
import { addDays, dayIn, fullDate, wallClock } from '../appointments/time.ts';

export type ClinicAppText = (key: ClinicAppKey, values?: Record<string, unknown>) => string;

export function useClinicAppText(): ClinicAppText {
  const { t } = useTranslation('clinicApp');
  return (key, values) => t(key, values ?? {});
}

/** Keeps a number, a phone or a time left to right and on one line in an Arabic sentence. */
export const latin = (value: string): string => `\u2066${value.replaceAll(' ', '\u00a0')}\u2069`;

export function momentWords(
  text: ClinicAppText,
  at: string,
  zone: string = DEFAULT_ZONE,
  now: number = Date.now(),
): string {
  const day = dayIn(at, zone);
  const today = dayIn(now, zone);
  const time = latin(wallClock(at, zone));
  if (day === today) return text('atToday', { time });
  if (day === addDays(today, -1)) return text('atYesterday', { time });
  return text('atDate', { date: fullDate(day), time });
}
