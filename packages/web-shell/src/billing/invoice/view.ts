// The invoice drawer's words built from the invoice (slice A-06-11a; drawing `A06Invoice`): amounts
// with their currency's decimals and symbol, a line's source and price notes, the converted line
// («السعر 5.00 دولار · بسعر القبض 145.25 ل.س لكل دولار»), the equivalents with the rates' time in
// the branch's zone (improvement 5) and the payments list (OD-217). Only the number is a
// left-to-right run; currency names are Arabic words.
import type { Currency } from '@shifa/money';
import { isolated } from '../../clinical/prescription/model.ts';
import { formatPrice, formatRate, timeIn, type WireMoney } from '../format.ts';
import type { Invoice, InvoiceLine } from '../invoice-data.ts';
import { type BillingText, CURRENCY_SYMBOL, CURRENCY_UNIT } from '../text.ts';

/** «1,500.00»; a minus stays on its number's left inside Arabic words, as in the reports. */
export function figureText(m: WireMoney): string {
  const figure = formatPrice(m);
  return figure.startsWith('-') ? isolated(figure) : figure;
}

/** «1,500.00 ل.س». */
export function amountText(text: BillingText, m: WireMoney): string {
  return `${figureText(m)} ${text(CURRENCY_SYMBOL[m.currency as Currency])}`;
}

/**
 * A rounding total and whose it is: the cash units kept it (above zero), gave it away, or neither.
 * The words name the side, so the amount carries no minus, on screen as on paper.
 */
export function roundingOf(
  text: BillingText,
  total: WireMoney,
): { rounding: string; side: 'clinic' | 'patients' | 'none' } {
  const rounding = amountText(text, { ...total, minor: total.minor.replace(/^-/, '') });
  if (/^-?0$/.test(total.minor)) return { rounding, side: 'none' };
  return { rounding, side: total.minor.startsWith('-') ? 'patients' : 'clinic' };
}

/** The notes under a line's name: where it came from and whose price it is. */
export function lineMeta(text: BillingText, inv: Invoice, line: InvoiceLine): string[] {
  const out: string[] = [];
  if (line.source === 'appointment_type') out.push(text('invLineFromType'));
  if (line.unitPrice.currency !== inv.currency) {
    out.push(text('invLinePricedIn', { unit: text(CURRENCY_UNIT[line.unitPrice.currency]) }));
  }
  out.push(text(line.priceSource === 'branch' ? 'invPriceBranch' : 'invPriceClinic'));
  if (line.quantity > 1) out.push(text('invQuantity', { count: line.quantity }));
  return out;
}

/** A line priced in another currency: its price and the receive rate it was converted at. */
export function convertedText(
  text: BillingText,
  inv: Invoice,
  line: InvoiceLine,
  base: Currency,
): string | null {
  if (line.converted === null) return null;
  const price = amountText(text, line.unitPrice);
  const rate = formatRate(line.converted.rate);
  const foreign = line.unitPrice.currency === base ? inv.currency : line.unitPrice.currency;
  if (foreign === base) return text('invConvertedPlain', { price, rate });
  return text('invConverted', {
    price,
    rate,
    symbol: text(CURRENCY_SYMBOL[foreign]),
    unit: text(CURRENCY_UNIT[base]),
  });
}

/** «يعادل الآن 15.33 دولار · 640.67 ل.ت · بأسعار الساعة 09:05», or null without a rate. */
export function equivalentsText(text: BillingText, inv: Invoice, timeZone: string): string | null {
  const { items, ratesAt } = inv.equivalents;
  if (items.length === 0 || ratesAt === null) return null;
  return text('invEquivalents', {
    amounts: items.map((m) => amountText(text, m)).join(' · '),
    time: timeIn(ratesAt, timeZone),
  });
}

const PAYMENT_WORD = {
  payment: 'invPayPayment',
  deposit: 'invPayDeposit',
  refund: 'invPayRefund',
  credit_applied: 'invPayCredit',
} as const;

/** One row of «الدفعات» (OD-217: credit spent and deposits applied are rows of their own). */
export function paymentRow(
  text: BillingText,
  p: Invoice['payments'][number],
  timeZone: string,
): { title: string; amount: string } {
  return {
    title: text(PAYMENT_WORD[p.kind], {
      number: p.number ?? '',
      time: timeIn(p.at, timeZone),
    }),
    amount: amountText(text, p.amount),
  };
}

/** The drawer's title: the number once issued, «فاتورة جديدة» before. */
export function titleOf(text: BillingText, inv: Invoice): string {
  if (inv.number !== null) return text('invNumbered', { number: inv.number });
  // Issued on the device offline: «فاتورة مؤقتة 12» until sync (A-06-13).
  if (inv.provisionalNumber !== null) {
    return text('invProvisional', { number: inv.provisionalNumber });
  }
  return text('invNew');
}

export const STATE_TONE = {
  draft: 'neutral',
  issued: 'info',
  partly_paid: 'warning',
  paid: 'success',
  voided: 'neutral',
} as const;
