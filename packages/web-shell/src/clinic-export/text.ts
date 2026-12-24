// The words of «تصدير بيانات العيادة» (slice A-12-06; drawing `A12Export`). Times are on the device's
// clock, as in the chooser: the page of a suspended clinic knows no clinic to ask for its zone.
import type { ClinicExportKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { clockTime, dayDate } from '../auth/dates.ts';

export type ExportText = (key: ClinicExportKey, values?: Record<string, unknown>) => string;

export function useExportText(): ExportText {
  const { t } = useTranslation('clinicExport');
  return (key, values) => t(key, values ?? {});
}

/** A Latin name inside an Arabic line: kept left to right, or «7-Zip» is read «Zip-7», and unbroken. */
const latin = (name: string) => `\u2066${name.replace('-', '\u2060-\u2060')}\u2069`;

/** The two programs that open the archive (names, never translated). */
export const PROGRAMS = { first: latin('7-Zip'), second: latin('WinRAR') } as const;

const KILO = 1000;

/** «548 ميغابايت»: what a person compares with the space on a disk. */
export function sizeText(text: ExportText, bytes: number): string {
  const mega = bytes / KILO ** 2;
  if (mega < 1) return text('sizeK', { n: String(Math.max(1, Math.ceil(bytes / KILO))) });
  if (Math.round(mega) < KILO) return text('sizeM', { n: String(Math.round(mega)) });
  return text('sizeG', { n: (bytes / KILO ** 3).toFixed(1) });
}

/** «11:04» today, «02/09/2026 18:20» on another day. */
export function whenText(iso: string, now = Date.now()): string {
  const at = Date.parse(iso);
  const day = dayDate(at);
  return day === dayDate(now) ? clockTime(at) : `${day} ${clockTime(at)}`;
}

export const dayAndTime = (iso: string): { day: string; time: string } => {
  const at = Date.parse(iso);
  return { day: dayDate(at), time: clockTime(at) };
};
