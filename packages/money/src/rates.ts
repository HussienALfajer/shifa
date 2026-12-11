// Conversion through the base currency at full precision (BIL-06, BIL-19; spec A-06 criteria 5,
// 6, 11, 16). A rate is the number of currency units per one base unit (`"145.25"` SYP per USD),
// with a receive side (the clinic takes the currency) and a give side (it hands the currency out:
// change, refunds); give ≤ receive, so change never costs the clinic. Money enters the base at
// receive rates and leaves it at give rates; the base itself is 1 both ways. Cross rates
// (TRY ↔ SYP) are never stored: they go through the base (criterion 6).
import { type Currency, minorFactor } from './currency.ts';
import { type Decimal, dec } from './decimal.ts';

export type RateSide = 'receive' | 'give';

export interface RatePair {
  /** Units of the currency per one base unit, a positive decimal string. */
  readonly receive: string;
  readonly give: string;
}

export interface RateTable {
  readonly base: Currency;
  /** The rate of every non-base currency the calculation may meet. */
  readonly rates: Readonly<Partial<Record<Currency, RatePair>>>;
}

export class MissingRateError extends Error {
  override name = 'MissingRateError';
  readonly currency: Currency;
  constructor(currency: Currency) {
    super(`no rate for ${currency}`);
    this.currency = currency;
  }
}

const RATE_TEXT = /^(0|[1-9]\d*)(\.\d+)?$/;

/** A rate's decimal string is a positive decimal (`"145.25"`), never a float. */
export function isRateText(text: string): boolean {
  return RATE_TEXT.test(text) && dec(text).greaterThan(0);
}

/** The give side may not be above the receive side (criterion 5). */
export function isValidPair(pair: RatePair): boolean {
  return (
    isRateText(pair.receive) &&
    isRateText(pair.give) &&
    dec(pair.give).lessThanOrEqualTo(dec(pair.receive))
  );
}

/** Units of `currency` per base unit on `side`; 1 for the base. */
export function rateOf(table: RateTable, currency: Currency, side: RateSide): Decimal {
  if (currency === table.base) return dec('1');
  const pair = table.rates[currency];
  if (!pair) throw new MissingRateError(currency);
  return dec(side === 'receive' ? pair.receive : pair.give);
}

/** `minor` units of `from` in base minor units, exactly (from enters the base on `side`). */
export function toBase(table: RateTable, from: Currency, minor: Decimal, side: RateSide): Decimal {
  const major = minor.dividedBy(minorFactor(from).toString());
  return major.dividedBy(rateOf(table, from, side)).times(minorFactor(table.base).toString());
}

/** Base minor units in minor units of `to`, exactly (to leaves the base on `side`). */
export function fromBase(
  table: RateTable,
  to: Currency,
  baseMinor: Decimal,
  side: RateSide,
): Decimal {
  const major = baseMinor.dividedBy(minorFactor(table.base).toString());
  return major.times(rateOf(table, to, side)).times(minorFactor(to).toString());
}

/**
 * `minor` units of `from` in minor units of `to`, exactly: into the base on `fromSide`, out on
 * `toSide`. The same currency converts to itself unchanged.
 */
export function convert(
  table: RateTable,
  from: Currency,
  to: Currency,
  minor: Decimal,
  sides: { from: RateSide; to: RateSide },
): Decimal {
  if (from === to) return minor;
  return fromBase(table, to, toBase(table, from, minor, sides.from), sides.to);
}

/** Units of `to` per one unit of `from` (the cross rate shown beside the tiles; improvement 1). */
export function crossRate(table: RateTable, from: Currency, to: Currency, side: RateSide): Decimal {
  if (from === to) return dec('1');
  return rateOf(table, to, side).dividedBy(rateOf(table, from, side));
}
