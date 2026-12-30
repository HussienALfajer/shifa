// The pure arithmetic of invoices (spec A-06 criteria 11, 12, 14, 37; slice A-06-04b), with no
// database and no clock, every amount bigint minor units and every step decimal.js:
// * a line: unit price × quantity in its pricing currency, its discount taken off there, then
//   converted into the invoice's currency at the receive rate (into the base, out of it; each
//   result cut to whole minor units half-even), before and after the discount;
// * the invoice: the lines' totals, its own discount taken off, the base total at the receive
//   rate of its currency (null without a rate);
// * the discount measured against the clinic's limit: the largest of each line's own share and
//   the whole invoice's share of what was taken off (criterion 12);
// * equivalents of an amount in the other enabled currencies with a rate (criterion 14).
// Shared by the API and the reception device (slice A-06-13): an invoice issued offline is priced
// exactly as the server prices it.
import type { Currency } from './currency.ts';
import { Decimal, dec } from './decimal.ts';
import { percentOf } from './percent.ts';
import { convert, type RateTable } from './rates.ts';
import { toMinor } from './round.ts';

export interface Discount {
  kind: 'amount' | 'percent';
  /** Minor units (`amount`) or a percentage (`percent`), as given. */
  value: string;
}

/** A rate in force: its row and its receive side. */
export interface ReceiveRate {
  id: string;
  receive: string;
  /** The give side, shown on the print's rates footer only. */
  give?: string;
  effectiveAt: Date;
}

export type Rates = Partial<Record<Currency, ReceiveRate>>;

const RECEIVE = { from: 'receive', to: 'receive' } as const;

/** The table of receive rates (give = receive: only receive is ever used here). */
export function tableOf(base: Currency, rates: Rates): RateTable {
  const out: Partial<Record<Currency, { receive: string; give: string }>> = {};
  for (const [c, r] of Object.entries(rates) as [Currency, ReceiveRate][]) {
    out[c] = { receive: r.receive, give: r.receive };
  }
  return { base, rates: out };
}

/** Thrown when a conversion needs a currency with no rate in force today. */
export class NoRateError extends Error {
  override name = 'NoRateError';
  constructor(readonly currency: Currency) {
    super(`no rate today for ${currency}`);
  }
}

/** True when `discount` is well formed for `gross` (400 `discount_value` otherwise). */
export function discountFits(discount: Discount, gross: bigint): boolean {
  if (discount.kind === 'percent') {
    if (!/^(0|[1-9]\d{0,2})(\.\d{1,2})?$/.test(discount.value)) return false;
    return dec(discount.value).lessThanOrEqualTo(100);
  }
  if (!/^(0|[1-9]\d{0,17})$/.test(discount.value)) return false;
  return BigInt(discount.value) <= gross;
}

/** What `discount` takes off `gross`, in whole minor units. */
export function discountOf(discount: Discount | null, gross: bigint): bigint {
  if (discount === null) return 0n;
  if (discount.kind === 'amount') return BigInt(discount.value);
  return toMinor(percentOf(gross, discount.value));
}

export interface LineInput {
  unitCurrency: Currency;
  unitPriceMinor: bigint;
  quantity: number;
  discount: Discount | null;
}

export interface LineAmounts {
  /** In the pricing currency. */
  ownGross: bigint;
  ownDiscount: bigint;
  /** In the invoice's currency. */
  gross: bigint;
  total: bigint;
  /**
   * The same before any rounding (the discount's own share and the conversions exact): what the
   * discount is measured on against the clinic's limit, so a discount at the limit stays in it.
   */
  exactGross: Decimal;
  exactTotal: Decimal;
  /** The share the line's own discount takes, in percent, exact. */
  ownShare: Decimal;
  /** The rate of the pricing currency's conversion, or null in the invoice's own currency. */
  rate: { id: string; value: string; converted: bigint } | null;
}

/** What `discount` takes off `gross`, before rounding. */
function exactDiscountOf(discount: Discount | null, gross: Decimal): Decimal {
  if (discount === null) return new Decimal(0);
  if (discount.kind === 'amount') return dec(discount.value);
  return gross.times(dec(discount.value)).dividedBy(100);
}

const shareOf = (off: Decimal, of: Decimal): Decimal =>
  of.isZero() ? new Decimal(0) : off.times(100).dividedBy(of);

/**
 * Converts `minor` of `from` into `to` at receive rates through the base; the rate shown on the
 * line is the one that is not the base (the pricing currency's, else the invoice currency's).
 */
export function converted(
  base: Currency,
  rates: Rates,
  from: Currency,
  to: Currency,
  minor: bigint,
): bigint {
  return toMinor(exactly(base, rates, from, to, dec(minor)));
}

/** `amount` of `from` in `to` at receive rates through the base, not rounded. */
function exactly(
  base: Currency,
  rates: Rates,
  from: Currency,
  to: Currency,
  amount: Decimal,
): Decimal {
  for (const c of [from, to]) if (c !== base && !rates[c]) throw new NoRateError(c);
  return convert(tableOf(base, rates), from, to, amount, RECEIVE);
}

export function lineAmounts(
  line: LineInput,
  invoiceCurrency: Currency,
  base: Currency,
  rates: Rates,
): LineAmounts {
  const ownGross = line.unitPriceMinor * BigInt(line.quantity);
  const ownDiscount = discountOf(line.discount, ownGross);
  const ownTotal = ownGross - ownDiscount;
  const exactOff = exactDiscountOf(line.discount, dec(ownGross));
  const ownShare = shareOf(exactOff, dec(ownGross));
  const exactOwnTotal = dec(ownGross).minus(exactOff);
  if (line.unitCurrency === invoiceCurrency) {
    return {
      ownGross,
      ownDiscount,
      gross: ownGross,
      total: ownTotal,
      exactGross: dec(ownGross),
      exactTotal: exactOwnTotal,
      ownShare,
      rate: null,
    };
  }
  const gross = converted(base, rates, line.unitCurrency, invoiceCurrency, ownGross);
  const total = converted(base, rates, line.unitCurrency, invoiceCurrency, ownTotal);
  const exactGross = exactly(base, rates, line.unitCurrency, invoiceCurrency, dec(ownGross));
  const exactTotal = exactly(base, rates, line.unitCurrency, invoiceCurrency, exactOwnTotal);
  const shown = line.unitCurrency === base ? invoiceCurrency : line.unitCurrency;
  const rate = rates[shown];
  if (!rate) throw new NoRateError(shown);
  return {
    ownGross,
    ownDiscount,
    gross,
    total,
    exactGross,
    exactTotal,
    ownShare,
    rate: { id: rate.id, value: rate.receive, converted: total },
  };
}

export interface Totals {
  subtotal: bigint;
  discount: bigint;
  total: bigint;
  invoiceDiscount: bigint;
}

/**
 * A line whose price was agreed whole, in a dental plan (spec B-02b criterion 1): the invoice's own
 * discount never reaches it, and what was taken off it was measured when it was offered.
 */
export interface AgreedPrice {
  agreed?: boolean;
}
/** What the invoice's own discount is taken from. */
export const discountableOf = (lines: readonly ({ total: bigint } & AgreedPrice)[]): bigint =>
  lines.reduce((sum, l) => (l.agreed ? sum : sum + l.total), 0n);

/** The invoice's totals from its lines' amounts and its own discount. */
export function totalsOf(
  lines: readonly ({ gross: bigint; total: bigint } & AgreedPrice)[],
  discount: Discount | null,
): Totals {
  const subtotal = lines.reduce((sum, l) => sum + l.gross, 0n);
  const afterLines = lines.reduce((sum, l) => sum + l.total, 0n);
  const invoiceDiscount = discountOf(discount, discountableOf(lines));
  const total = afterLines - invoiceDiscount;
  return { subtotal, discount: subtotal - total, total, invoiceDiscount };
}

/** The largest share taken off, in percent: each line's own, and the whole invoice's. */
export function discountShare(
  all: readonly (Pick<LineAmounts, 'exactGross' | 'exactTotal' | 'ownShare'> & AgreedPrice)[],
  discount: Discount | null,
): Decimal {
  const lines = all.filter((l) => !l.agreed);
  // An agreed line is a part of the whole at what it costs.
  const agreed = all.reduce((sum, l) => (l.agreed ? sum.plus(l.exactTotal) : sum), new Decimal(0));
  // Measured before rounding (review B1): 10% of 1155 is 115.5, cut to 116 minor units, and
  // still 10%; a converted line keeps its share through the conversion.
  const subtotal = lines.reduce((sum, l) => sum.plus(l.exactGross), new Decimal(0));
  const afterLines = lines.reduce((sum, l) => sum.plus(l.exactTotal), new Decimal(0));
  const total = afterLines.minus(exactDiscountOf(discount, afterLines));
  let largest = shareOf(subtotal.minus(total), subtotal.plus(agreed));
  for (const l of lines) if (l.ownShare.greaterThan(largest)) largest = l.ownShare;
  // Six places: division leaves noise in the twentieth digit (10.0000…01 for an exact 10%).
  return largest.toDecimalPlaces(6, Decimal.ROUND_HALF_EVEN);
}

/** `minor` of `currency` in the base at its receive rate, or null without one. */
export function baseTotalOf(
  base: Currency,
  rates: Rates,
  currency: Currency,
  minor: bigint,
): { minor: bigint; rate: ReceiveRate | null } | null {
  if (currency === base) return { minor, rate: null };
  const rate = rates[currency];
  if (!rate) return null;
  return { minor: converted(base, rates, currency, base, minor), rate };
}

/** Today's equivalents of `minor` of `currency` in `enabled` (those with a rate). */
export function equivalentsOf(
  base: Currency,
  rates: Rates,
  currency: Currency,
  minor: bigint,
  enabled: readonly Currency[],
): { items: { currency: Currency; minor: bigint }[]; ratesAt: Date | null } {
  const items: { currency: Currency; minor: bigint }[] = [];
  let ratesAt: Date | null = null;
  const use = (c: Currency) => {
    const r = rates[c];
    if (c !== base && r && (ratesAt === null || r.effectiveAt > ratesAt)) ratesAt = r.effectiveAt;
  };
  for (const c of enabled) {
    if (c === currency) continue;
    try {
      items.push({ currency: c, minor: converted(base, rates, currency, c, minor) });
      use(c);
      use(currency);
    } catch (err) {
      if (!(err instanceof NoRateError)) throw err;
    }
  }
  return { items, ratesAt };
}
