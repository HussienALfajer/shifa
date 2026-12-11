// The three currencies of Release 1 (BIL-02; spec A-06 criteria 1, 2): codes, minor digits, the
// default cash units (OD-09: SYP 10, TRY 5, USD 1) and the notes in circulation (A-06-01
// improvement 9, [RN-09 §1], TCMB). Amounts are bigint minor units; a cash unit or a note is a
// decimal string in major units ("10", "0.5").
import { Decimal } from './decimal.ts';

export const CURRENCIES = ['SYP', 'TRY', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Minor digits per currency: two for all three («2,226.25 ل.س» is 222625 minor units). */
export const MINOR_DIGITS: Readonly<Record<Currency, number>> = Object.freeze({
  SYP: 2,
  TRY: 2,
  USD: 2,
});

/** The default cash unit per currency in major units (BIL-04, OD-09). */
export const DEFAULT_CASH_UNITS: Readonly<Record<Currency, string>> = Object.freeze({
  SYP: '10',
  TRY: '5',
  USD: '1',
});

/** The notes in circulation per currency, smallest first, in major units (improvement 9). */
export const NOTES: Readonly<Record<Currency, readonly string[]>> = Object.freeze({
  SYP: Object.freeze(['10', '25', '50', '100', '200', '500']),
  TRY: Object.freeze(['5', '10', '20', '50', '100', '200']),
  USD: Object.freeze(['1', '2', '5', '10', '20', '50', '100']),
});

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}

/** An amount in minor units of one currency. */
export interface Money {
  readonly currency: Currency;
  readonly minor: bigint;
}

const MINOR_TEXT = /^-?(0|[1-9]\d*)$/;

/** Parses the wire form of minor units (a decimal string of an integer, `"222625"`). */
export function parseMinor(text: string): bigint {
  if (!MINOR_TEXT.test(text)) throw new RangeError('minor units must be an integer string');
  return BigInt(text);
}

export function money(currency: Currency, minor: bigint | string): Money {
  return { currency, minor: typeof minor === 'string' ? parseMinor(minor) : minor };
}

/** The wire form `{ currency, minor }` with minor as a string. */
export function toWire(m: Money): { currency: Currency; minor: string } {
  return { currency: m.currency, minor: m.minor.toString() };
}

/** Minor units per major unit (100 for two digits). */
export function minorFactor(currency: Currency): bigint {
  return 10n ** BigInt(MINOR_DIGITS[currency]);
}

const MAJOR_TEXT = /^(0|[1-9]\d*)(\.\d+)?$/;

/**
 * A positive major-unit decimal string (a cash unit, a note) in minor units; throws when it is not
 * a whole number of minor units.
 */
export function majorToMinor(currency: Currency, major: string): bigint {
  if (!MAJOR_TEXT.test(major)) throw new RangeError('a major amount must be a decimal string');
  const minor = new Decimal(major).times(minorFactor(currency).toString());
  if (!minor.isInteger()) throw new RangeError('the amount is finer than the minor unit');
  return BigInt(minor.toFixed(0));
}

/** Minor units as a major-unit decimal string without trailing zeros ("10", "2226.25"). */
export function minorToMajor(currency: Currency, minor: bigint): string {
  return new Decimal(minor.toString()).dividedBy(minorFactor(currency).toString()).toString();
}

/** A valid cash unit: positive, whole minor units, at most 1,000 major units. */
export function isValidCashUnit(currency: Currency, major: string): boolean {
  try {
    const minor = majorToMinor(currency, major);
    return minor > 0n && minor <= 1000n * minorFactor(currency);
  } catch {
    return false;
  }
}
