// The billing screens' figures (slice A-06-10; screen contract `A06Rates`): amounts grouped with
// Western digits and decimals only when not zero; rates with two decimals at least; the cross
// rate and «تحويل سريع» through the base with `@shifa/money` (decimal, never a float); times and
// days in the branch's zone. A new rate after a signal is what the card did not hold before.
import type { Schemas } from '@shifa/api-client-ts';
import {
  type Currency,
  convert,
  crossRate,
  Decimal,
  dec,
  isCurrency,
  MINOR_DIGITS,
  minorFactor,
  type RatePair,
  type RateTable,
} from '@shifa/money';

export type RatesNow = Schemas['RatesNow'];
export type BillingRate = Schemas['BillingRate'];
export interface WireMoney {
  currency: string;
  minor: string;
}

/** `1234567.5` → `1,234,567.5`: Western digits grouped by thousands. */
function group(text: string): string {
  const negative = text.startsWith('-');
  const [whole = '0', part] = (negative ? text.slice(1) : text).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${grouped}${part === undefined ? '' : `.${part}`}`;
}

/** An amount in its currency's units: grouped, decimals only when they are not zero. */
export function formatMoney(m: WireMoney): string {
  const digits = isCurrency(m.currency) ? MINOR_DIGITS[m.currency] : 2;
  const major = dec(m.minor).dividedBy(new Decimal(10).pow(digits));
  return group(major.isInteger() ? major.toFixed(0) : major.toFixed(digits));
}

/** A price on the price list: grouped, always with its currency's decimals (`1,500.00`). */
export function formatPrice(m: WireMoney): string {
  const digits = isCurrency(m.currency) ? MINOR_DIGITS[m.currency] : 2;
  return group(dec(m.minor).dividedBy(new Decimal(10).pow(digits)).toFixed(digits));
}

/** A rate as entered, with two decimals at least («146» → «146.00»), grouped. */
export function formatRate(rate: string): string {
  const d = dec(rate);
  const places = Math.max(2, d.decimalPlaces());
  return group(d.toFixed(places));
}

/** The rates in force (both sides) of the currencies that have one today. */
export function rateTable(now: RatesNow): RateTable {
  const rates: Partial<Record<Currency, RatePair>> = {};
  for (const tile of now.rates) {
    const r = tile.current;
    if (tile.state === 'none_today' || !r?.receive || !r.give) continue;
    if (!isCurrency(tile.currency)) continue;
    rates[tile.currency] = { receive: r.receive, give: r.give };
  }
  return { base: now.base, rates };
}

const has = (table: RateTable, c: Currency) => c === table.base || table.rates[c] !== undefined;

/** Units of `to` per one unit of `from` at receive rates, two places; null without both rates. */
export function crossText(now: RatesNow, from: Currency, to: Currency): string | null {
  const table = rateTable(now);
  if (!has(table, from) || !has(table, to)) return null;
  return group(crossRate(table, from, to, 'receive').toDecimalPlaces(2).toFixed(2));
}

/**
 * A typed amount (Western or Arabic-Indic digits, `.` or `٫` as the decimal mark) as a decimal
 * string, or null. `,` and `٬` group thousands, as the screens show amounts («15,000.00»): they
 * are dropped between digit groups of three and refused anywhere else, never read as a decimal mark.
 */
export function parseAmount(text: string): string | null {
  const western = text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
  if (!/^\d{1,3}(,\d{3})*(\.\d+)?$|^\d+(\.\d+)?$/.test(western)) return null;
  return western.replace(/,/g, '');
}

/**
 * One amount of `currency` in every other enabled currency that has a rate, at receive rates
 * (improvement 2; for reference only, the payment dialog rounds what is taken).
 */
export function convertAll(
  now: RatesNow,
  amount: string,
  currency: Currency,
): { currency: Currency; value: string }[] {
  const major = parseAmount(amount);
  const table = rateTable(now);
  if (major === null || !has(table, currency)) return [];
  const minor = dec(major).times(minorFactor(currency).toString());
  return now.enabled
    .filter((c): c is Currency => isCurrency(c) && c !== currency && has(table, c))
    .map((to) => {
      const out = convert(table, currency, to, minor, { from: 'receive', to: 'receive' });
      return {
        currency: to,
        value: formatMoney({ currency: to, minor: out.toDecimalPlaces(0).toFixed(0) }),
      };
    });
}

/** The rates now in force that `before` did not hold (a new rate entered elsewhere). */
export function newRates(before: RatesNow | undefined, after: RatesNow): BillingRate[] {
  if (!before) return [];
  const held = new Set(before.rates.map((t) => t.current?.id).filter((id) => id !== undefined));
  return after.rates.flatMap((t) =>
    t.state !== 'none_today' && t.current && !held.has(t.current.id) ? [t.current] : [],
  );
}

/** `HH:mm` of an instant in `timeZone`. */
export function timeIn(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

/** The ISO day of an instant in `timeZone`. */
export function dayIn(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

/** `29/11`: day and month of an ISO day. */
export function shortDay(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

/**
 * A number typed into a `NumberInput` as the contract's decimal text (`12.5`, `0.0000001`), never
 * exponent form (`String(1e-7)` reads `1e-7`; A-06-10 review N6). Empty for no number or one that
 * is not finite.
 */
export function decimalText(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '';
  return new Decimal(n).toFixed();
}

/** Whole hours between two instants. */
export function hoursBetween(from: string, to: string): number {
  return Math.floor((Date.parse(to) - Date.parse(from)) / 3_600_000);
}
