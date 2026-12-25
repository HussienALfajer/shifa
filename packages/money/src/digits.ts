// The currencies and their minor digits, apart from the arithmetic so a page that only writes a
// price loads no decimal library ('@shifa/money/digits', slice A-11a-05).
export const CURRENCIES = ['SYP', 'TRY', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Minor digits per currency: two for all three («2,226.25 ل.س» is 222625 minor units). */
export const MINOR_DIGITS: Readonly<Record<Currency, number>> = Object.freeze({
  SYP: 2,
  TRY: 2,
  USD: 2,
});
