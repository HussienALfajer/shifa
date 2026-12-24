// The cells of the Excel files we write (ADR-0062; reports, A-12-03; the full export, A-12-04): no
// spreadsheet is ever read.
// * Text is stored as text, whatever it begins with: `=1+1` is a name, never a formula.
// * An amount is a number with its currency in the column after it; a date is a date.
import { type Currency, minorToMajor } from '@shifa/money';
import type { CellObject } from 'write-excel-file/node';

const AMOUNT = '#,##0.00';
const DAY = 'yyyy-mm-dd';
const MOMENT = 'yyyy-mm-dd hh:mm';
/** The longest text of a cell. */
const CELL_TEXT = 32_767;

/** Text without what XML cannot hold: control characters and halves of a pair. */
const clean = (value: string): string =>
  value
    .toWellFormed()
    .replace(/[\p{Cc}\ufffe\uffff]/gu, (c) => (c === '\n' || c === '\t' ? c : ''))
    .slice(0, CELL_TEXT);

export const textCell = (value: string): CellObject => ({ type: String, value: clean(value) });
export const headCell = (value: string): CellObject => ({
  ...textCell(value),
  fontWeight: 'bold',
});
export const amountCell = (currency: Currency, minor: string): CellObject => ({
  type: Number,
  // Two digits after the point: exact in a spreadsheet's number far past any clinic's money.
  value: Number(minorToMajor(currency, BigInt(minor))),
  format: AMOUNT,
});
export const dayCell = (value: string): CellObject => ({
  type: Date,
  value: new Date(`${value}T00:00:00Z`),
  format: DAY,
});

const clocks = new Map<string, Intl.DateTimeFormat>();
function clockOf(timeZone: string): Intl.DateTimeFormat {
  let clock = clocks.get(timeZone);
  if (!clock) {
    clock = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    clocks.set(timeZone, clock);
  }
  return clock;
}

/** The moment as the clinic's clock shows it: a spreadsheet knows no zone. */
export function momentCell(at: string, timeZone: string): CellObject {
  const parts = clockOf(timeZone).formatToParts(new Date(at));
  const of = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  const shown = `${of('year')}-${of('month')}-${of('day')}T${of('hour')}:${of('minute')}:00Z`;
  return { type: Date, value: new Date(shown), format: MOMENT };
}
