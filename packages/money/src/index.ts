// @shifa/money: money in three currencies (ADR-0018; spec A-06). Amounts are bigint minor units,
// rates and percentages decimal strings, every calculation decimal.js; never a float (the
// `shifa/no-float-money` lint rule and the property tests guard it).
export {
  CURRENCIES,
  type Currency,
  DEFAULT_CASH_UNITS,
  isCurrency,
  isValidCashUnit,
  MINOR_DIGITS,
  type Money,
  majorToMinor,
  minorFactor,
  minorToMajor,
  money,
  NOTES,
  parseMinor,
  toWire,
} from './currency.ts';
export { Decimal, dec } from './decimal.ts';
export {
  baseTotalOf,
  converted as convertedAtReceive,
  type Discount,
  discountableOf,
  discountFits,
  discountOf,
  discountShare,
  equivalentsOf,
  type LineAmounts,
  type LineInput,
  lineAmounts,
  NoRateError,
  type Rates,
  type ReceiveRate,
  type Totals,
  tableOf,
  totalsOf,
} from './invoice.ts';
export {
  type ChangeLine,
  computePayment,
  equivalents,
  fullTender,
  type PaymentInput,
  PaymentInputError,
  type PaymentResult,
  type TenderLine,
} from './payment.ts';
export { isPercentText, percentOf } from './percent.ts';
export {
  convert,
  crossRate,
  fromBase,
  isRateText,
  isValidPair,
  MissingRateError,
  type RatePair,
  type RateSide,
  type RateTable,
  rateOf,
  toBase,
} from './rates.ts';
export {
  ceilMinor,
  ceilToUnit,
  floorToUnit,
  type RoundingSide,
  roundToUnit,
  toMinor,
} from './round.ts';
