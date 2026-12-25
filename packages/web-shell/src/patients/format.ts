// What the A-03 screens work out on the client (slice A-03-09; screen contract, "A chart in an
// answer"): the age from `birthDate` and today in Damascus (years, or months under 2), a phone in
// its national form (`0930 012 345`, `+90 532 001 23 45`), dates as `dd/mm/yyyy`, and whether a
// typed search term may be sent (criterion 21: two letters for a name, one digit for a number).
import { FORMAT_LOCALE } from '@shifa/i18n/runtime';

export interface Age {
  value: number;
  unit: 'years' | 'months';
}

const DAMASCUS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Damascus',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today in Damascus as `YYYY-MM-DD` (the clinic's day, whatever the device's zone). */
export function damascusDay(now: number = Date.now()): string {
  return DAMASCUS.format(now);
}

const parts = (day: string) => day.split('-').map(Number) as [number, number, number];

/** Whole years from `birthDate` to `today`; whole months under 2 years. */
export function ageOf(birthDate: string, today: string = damascusDay()): Age {
  const [by, bm, bd] = parts(birthDate);
  const [ty, tm, td] = parts(today);
  let months = (ty - by) * 12 + (tm - bm);
  if (td < bd) months -= 1;
  months = Math.max(0, months);
  return months < 24
    ? { value: months, unit: 'months' }
    : { value: Math.floor(months / 12), unit: 'years' };
}

/**
 * `+963930012345` → `0930 012 345`, a landline by its city (`021 000 1234`); `+905320012345` →
 * `+90 532 001 23 45`; others as given.
 */
export function nationalPhone(e164: string): string {
  if (e164.startsWith('+963')) {
    const d = `0${e164.slice(4)}`;
    const head = d.startsWith('09') ? 4 : 3;
    return `${d.slice(0, head)} ${d.slice(head, head + 3)} ${d.slice(head + 3)}`;
  }
  if (e164.startsWith('+90') && e164.length === 13) {
    const d = e164.slice(3);
    return `+90 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
  }
  return e164;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** An ISO date or date-time as `dd/mm/yyyy` on the device's clock (a calendar date as written). */
export function shortDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = parts(value);
    return `${pad(d)}/${pad(m)}/${String(y)}`;
  }
  const at = new Date(value);
  return `${pad(at.getDate())}/${pad(at.getMonth() + 1)}/${String(at.getFullYear())}`;
}

/** `HH:mm` on the device's clock. */
export function clock(value: string): string {
  const at = new Date(value);
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

const RELATIVE = new Intl.RelativeTimeFormat(FORMAT_LOCALE, { numeric: 'auto' });

/** «قبل 5 دقائق», «قبل ساعتين», «أمس»: how long ago `at` was, roughly. */
export function ago(at: string, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(at)) / 60_000));
  if (minutes >= 24 * 60) return RELATIVE.format(-Math.round(minutes / (24 * 60)), 'day');
  if (minutes >= 60) return RELATIVE.format(-Math.round(minutes / 60), 'hour');
  return RELATIVE.format(-minutes, 'minute');
}

const DIGIT = /[0-9٠-٩۰-۹]/u;
const LETTER = /\p{L}/gu;

/** Why a term is not sent yet: nothing typed, or a name shorter than two letters. */
export function termProblem(term: string): 'empty' | 'short' | null {
  const trimmed = term.trim();
  if (trimmed === '') return 'empty';
  if (DIGIT.test(trimmed)) return null;
  return (trimmed.match(LETTER)?.length ?? 0) >= 2 ? null : 'short';
}
