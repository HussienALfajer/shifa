// One decimal.js constructor for every money calculation (BIL-01: at least 10 decimal places;
// criterion 16: full precision, never floats). A clone, so no other user of decimal.js changes it.
import { Decimal as DecimalJs } from 'decimal.js';

/** 40 significant digits, half-even where a result must be cut (only display does). */
export const Decimal = DecimalJs.clone({
  precision: 40,
  rounding: DecimalJs.ROUND_HALF_EVEN,
  toExpNeg: -40,
  toExpPos: 40,
});
export type Decimal = DecimalJs;

type Rounding = DecimalJs.Rounding;

/** The Decimal of a bigint or a decimal string. */
export function dec(value: bigint | string): Decimal {
  return new Decimal(typeof value === 'bigint' ? value.toString() : value);
}

/** The integer `value` holds, rounded with `mode` (a decimal.js rounding constant). */
export function toBigInt(value: Decimal, mode: Rounding): bigint {
  return BigInt(value.toDecimalPlaces(0, mode).toFixed(0));
}

export const ROUND_CEIL: Rounding = DecimalJs.ROUND_CEIL;
export const ROUND_FLOOR: Rounding = DecimalJs.ROUND_FLOOR;
export const ROUND_HALF_EVEN: Rounding = DecimalJs.ROUND_HALF_EVEN;
