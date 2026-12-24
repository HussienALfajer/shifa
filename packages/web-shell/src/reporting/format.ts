// The reports' figures as they are read (slice A-12-05): amounts with their currency, counts and
// percentages with Western digits, days as dd/mm/yyyy, months by name. Nothing is worked out here:
// every total, share and change is the server's (spec A-12 criteria 2, 3, 13).
import type { Schemas } from '@shifa/api-client-ts';
import { FORMAT_LOCALE } from '@shifa/i18n/runtime';
import type { FigureTrend } from '@shifa/ui';
import { dayIn, formatPrice, shortDay, timeIn } from '../billing/format.ts';
import { type BillingText, CURRENCY_SYMBOL } from '../billing/text.ts';
import { isolated } from '../clinical/prescription/model.ts';
import { codeText, NAMELESS, type ReportingText } from './text.ts';

export type Report = Schemas['Report'];
export type Cell = Schemas['ReportCell'];
export type Figure = Schemas['ReportFigure'];
export type Group = Schemas['ReportGroup'];
export type Money = Schemas['Money'];

export interface Words {
  text: ReportingText;
  money: BillingText;
}

export const NONE = '—';

/** `12345` as `12,345`. */
export const countText = (n: number): string => n.toLocaleString('en-US');

/** «1,500.00 دولار»; one below zero keeps its sign on the left. */
export function moneyText({ money }: Pick<Words, 'money'>, m: Money): string {
  const amount = formatPrice(m);
  const shown = m.minor.startsWith('-') ? isolated(amount) : amount;
  return `${shown} ${money(CURRENCY_SYMBOL[m.currency])}`;
}

/** `2026-11-05` as `05/11/2026`. */
export const dayText = (iso: string): string =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export { dayIn, shortDay, timeIn };

const MONTH = new Intl.DateTimeFormat(FORMAT_LOCALE, {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
});
/** «تشرين الثاني 2026» of a day or a month. */
export const monthText = (iso: string): string =>
  MONTH.format(new Date(`${iso.slice(0, 7)}-01T00:00:00Z`));

export function cellText(words: Words, cell: Cell | null | undefined): string {
  if (!cell) return NONE;
  if (cell.money) return moneyText(words, cell.money);
  if (cell.count !== undefined) return countText(cell.count);
  if (cell.percent !== undefined) return words.text('percent', { n: cell.percent });
  if (cell.date !== undefined) return dayText(cell.date);
  if (cell.code !== undefined) return codeText(words.text, cell.code);
  return cell.text !== undefined && cell.text !== '' ? cell.text : NONE;
}

/** The size of a bar; only its length, never a written figure. */
export function sizeOf(cell: Cell | undefined): number {
  if (cell?.money) return Number(cell.money.minor);
  if (cell?.percent !== undefined) return Number(cell.percent);
  return cell?.count ?? 0;
}

/** Nothing there: no rows to open. */
export const isNothing = (cell: Cell | null | undefined): boolean =>
  !cell || (sizeOf(cell) === 0 && cell.text === undefined && cell.date === undefined);

/** «أعلى بـ 12.5 بالمئة», «أقل بـ …» or «كما كان». */
export function changeOf(
  text: ReportingText,
  figure: Figure,
): { trend: FigureTrend; text: string } | undefined {
  if (figure.previous === null) return undefined;
  // A rate says what it was; a percentage of a percentage would mislead.
  if (figure.previous.percent !== undefined || figure.value.percent !== undefined) return undefined;
  // From nothing there is no percentage: what it was says it.
  if (figure.changePct === null)
    return isNothing(figure.value) ? { trend: 'none', text: text('changeNone') } : undefined;
  const by = Number(figure.changePct);
  if (by === 0) return { trend: 'none', text: text('changeNone') };
  const n = Number.isFinite(by) ? Math.abs(by).toLocaleString('en-US') : figure.changePct;
  return by > 0
    ? { trend: 'up', text: text('changeUp', { n }) }
    : { trend: 'down', text: text('changeDown', { n }) };
}

/** «كان 3,000.00 دولار», when there was something. */
export const wasText = (words: Words, { previous }: Figure): string[] =>
  previous === null || Object.keys(previous).length === 0
    ? []
    : [words.text('was', { value: cellText(words, previous) })];

/** The amounts in their own currencies, when they say more than the figure itself (criterion 4). */
export function ownText(words: Words, { own, value }: Figure): string[] {
  const [only, ...more] = own;
  if (!only) return [];
  if (more.length === 0 && only.currency === value.money?.currency) return [];
  return [words.text('ownTotals', { amounts: own.map((m) => moneyText(words, m)).join(' · ') })];
}

/** A group's name: the clinic's own, or what its key says. */
export function groupText(words: Words, report: Report, group: Pick<Group, 'key' | 'label'>) {
  if (group.label !== null && group.label !== '') return group.label;
  const by = report.filters.groupBy;
  if (by === 'day') return dayText(group.key);
  if (by === 'month') return monthText(group.key);
  if (by === 'source') return codeText(words.text, group.key);
  if (by !== null) return words.text(NAMELESS[by]);
  return report.key === 'rounding'
    ? words.money(
        ({ SYP: 'currencySYP', TRY: 'currencyTRY', USD: 'currencyUSD' } as const)[
          group.key as Money['currency']
        ],
      )
    : words.text('noName');
}

/** «16/11», or a month's name in a long period. */
export const pointText = (report: Report, day: string): string =>
  isByMonth(report) ? monthText(day) : shortDay(day);

/** Each point of a long period is the first day of its month. */
export const isByMonth = ({ series }: Pick<Report, 'series'>): boolean =>
  series.length > 1 && series.every((p) => p.day.endsWith('-01'));

/** `184320` as «180 كيلوبايت». */
export function bytesText(text: ReportingText, bytes: number): string {
  const kilo = bytes / 1024;
  return kilo < 1024
    ? text('fileBytesK', { n: countText(Math.max(1, Math.round(kilo))) })
    : text('fileBytesM', { n: (kilo / 1024).toFixed(1) });
}
