// Percentages on the wire and in settings are decimal strings (`"10"`, `"2.5"`; screen contract,
// "Money on the wire"), never floats.
import { type Decimal, dec } from './decimal.ts';

const PERCENT_TEXT = /^(0|[1-9]\d{0,2})(\.\d{1,2})?$/;

/** A percentage from 0 to 100 with at most two decimals. */
export function isPercentText(text: string): boolean {
  return PERCENT_TEXT.test(text) && dec(text).lessThanOrEqualTo(100);
}

/** `pct` percent of `minor`, exact. */
export function percentOf(minor: bigint, pct: string): Decimal {
  return dec(minor).times(dec(pct)).dividedBy(100);
}
