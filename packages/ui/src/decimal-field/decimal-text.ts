// The pure core of DecimalField (slice A-07-10, OD-214): decimals as text, from the keyboard to
// the request. Reads what people type and paste (Arabic-Indic digits, «٫», a comma), checks it
// against a scale and bounds, and compares through BigInt; no float and no rounding anywhere.
import { toWesternDigits } from '../lib/digits.ts';

/** Spaces of every kind and the invisible direction marks a pasted number may carry. */
const SPACES = /[\s\u00a0\u061c\u200e\u200f\u202a-\u202f\u2066-\u2069]/g;
const DECIMAL = /^-?\d+(\.\d+)?$/;

/**
 * `raw` with Western digits, one kind of decimal mark and no grouping marks. A comma is the
 * decimal mark («64,5») unless it clearly groups thousands («1,250.5», «1,250,000»); one comma
 * before three digits («1,250») groups only with `grouped` (an amount that was pasted). Anything
 * that is no number either way stays as typed, for the check to refuse.
 */
export function normalizeDecimalInput(raw: string, { grouped = false } = {}): string {
  const text = toWesternDigits(raw)
    .replace(SPACES, '')
    .replace(/٬/g, '')
    .replace(/٫/g, '.')
    .replace(/،/g, ',')
    .replace(/[−–]/g, '-');
  if (!text.includes(',')) return text;
  const thousands =
    /^-?\d{1,3}(,\d{3})+\.\d*$/.test(text) ||
    /^-?\d{1,3}(,\d{3}){2,}$/.test(text) ||
    (grouped && /^-?[1-9]\d{0,2},\d{3}$/.test(text));
  if (thousands) return text.replace(/,/g, '');
  const single = text.indexOf(',') === text.lastIndexOf(',') && !text.includes('.');
  return single ? text.replace(',', '.') : text;
}

/** Both numbers as integers of the same scale. */
function scaled(a: string, b: string): [bigint, bigint] {
  const places = Math.max(a.split('.')[1]?.length ?? 0, b.split('.')[1]?.length ?? 0);
  const toInteger = (text: string) => {
    const [whole = '0', fraction = ''] = text.replace('-', '').split('.');
    const value = BigInt(whole + fraction.padEnd(places, '0'));
    return text.startsWith('-') ? -value : value;
  };
  return [toInteger(a), toInteger(b)];
}

/** -1, 0 or 1. Both must be complete decimals. */
export function compareDecimals(a: string, b: string): -1 | 0 | 1 {
  const [x, y] = scaled(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

export interface DecimalRules {
  /** Decimal places allowed; 0 for whole numbers. */
  scale: number;
  /** Bounds as decimal text, both included. */
  min?: string | undefined;
  max?: string | undefined;
  allowNegative?: boolean | undefined;
}

/** `incomplete` is text on its way to a number: «64.», «-», «.5». */
export type DecimalCheck =
  | 'ok'
  | 'incomplete'
  | 'malformed'
  | 'negative'
  | 'scale'
  | 'below_min'
  | 'above_max';

/** Whether normalised `text` is a number the field accepts, or the first reason it is not. */
export function checkDecimal(
  text: string,
  { scale, min, max, allowNegative = false }: DecimalRules,
): DecimalCheck {
  if (text === '') return 'ok';
  if (!/^-?\d*(\.\d*)?$/.test(text)) return 'malformed';
  if (text.startsWith('-') && !allowNegative) return 'negative';
  if (text.includes('.') && scale === 0) return 'scale';
  if ((text.split('.')[1]?.length ?? 0) > scale) return 'scale';
  if (!DECIMAL.test(text)) return 'incomplete';
  if (min !== undefined && compareDecimals(text, min) < 0) return 'below_min';
  if (max !== undefined && compareDecimals(text, max) > 0) return 'above_max';
  return 'ok';
}

/**
 * The number as it is stored: «64.» is «64», «.5» is «0.5», «007» is «7»; the decimal places typed
 * are kept («12.50»). Empty stays empty; null when `text` is no number.
 */
export function tidyDecimal(text: string): string | null {
  if (text === '') return '';
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  const [whole = '', fraction = ''] = text.replace('-', '').split('.');
  const number = whole.replace(/^0+(?=\d)/, '') || '0';
  const tidy = fraction === '' ? number : `${number}.${fraction}`;
  return text.startsWith('-') && /[1-9]/.test(tidy) ? `-${tidy}` : tidy;
}

/**
 * The number to send for what a DecimalField reports («64.» is `64`), or null while it is refused.
 * An empty field gives an empty text: whether it may be empty is the form's rule.
 */
export function acceptedDecimal(text: string, rules: DecimalRules): string | null {
  const tidy = tidyDecimal(text);
  return tidy !== null && checkDecimal(tidy, rules) === 'ok' ? tidy : null;
}

/** `1250000.5` as `1,250,000.5`; anything else as it is. */
export function formatGrouped(text: string): string {
  if (!DECIMAL.test(text)) return text;
  const [whole = '', fraction] = text.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/** The accepted numbers on both sides of one with too many places: 37.95 → 37.9 and 38.0. */
export function neighbours(text: string, scale: number): string[] {
  const tidy = tidyDecimal(text);
  if (tidy === null || tidy === '') return [];
  const [whole = '0', fraction = ''] = tidy.replace('-', '').split('.');
  const toText = (value: bigint) => {
    const digits = (value < 0n ? -value : value).toString().padStart(scale + 1, '0');
    const at = digits.length - scale;
    const number = scale === 0 ? digits : `${digits.slice(0, at)}.${digits.slice(at)}`;
    return value < 0n ? `-${number}` : number;
  };
  const near = BigInt(whole + fraction.slice(0, scale).padEnd(scale, '0'));
  const exact = !/[1-9]/.test(fraction.slice(scale));
  const sides = exact ? [near] : [near, near + 1n];
  return (tidy.startsWith('-') ? sides.map((n) => -n).reverse() : sides).map(toText);
}
