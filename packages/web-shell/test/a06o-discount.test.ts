// A discount on a draft made offline (slice A-06-13; spec A-06 criterion 12): one above 100 %, or
// above what it is taken off, is refused on the device as the server refuses it (400
// `discount_value`), so no draft has a negative total and no sync turns down an invoice with its
// payment. An amount follows the invoice to another currency at the synced rate.
import { describe, expect, it } from 'vitest';
import { DiscountError, linesOf, priced } from '../src/billing/offline/invoice.ts';
import { localBilling } from '../src/offline/local-billing.ts';
import { draft } from './a06-invoice-support.ts';
import { offlineBilling } from './a06o-support.ts';

const local = localBilling({ ...offlineBilling(), invoices: [] }, []);
/** 1,500.00 ل.س and 5.00 $ (726.25 ل.س): 2,226.25 ل.س. */
const inv = priced(draft(), {}, local);
const total = (i: typeof inv) => `${i.totals.total.currency} ${i.totals.total.minor}`;
const lineDiscount = (kind: 'amount' | 'percent', value: string) =>
  linesOf(inv).map((l, i) => (i === 0 ? { ...l, discount: { kind, value } } : l));

describe('a discount on a draft of the device', () => {
  it('is refused on the invoice above 100 % or above its amount, and taken up to it', () => {
    expect(total(inv)).toBe('SYP 222625');
    const taken = (kind: 'amount' | 'percent', value: string) =>
      priced(inv, { discount: { kind, value } }, local);
    expect(() => taken('percent', '100.01')).toThrow(DiscountError);
    expect(() => taken('amount', '222626')).toThrow(DiscountError);
    expect(total(taken('percent', '100'))).toBe('SYP 0');
    expect(total(taken('amount', '222625'))).toBe('SYP 0');
    expect(total(taken('amount', '100000'))).toBe('SYP 122625');
  });

  it('is refused on a line above 100 % or above the line, whatever the other lines come to', () => {
    const taken = (kind: 'amount' | 'percent', value: string) =>
      priced(inv, { lines: lineDiscount(kind, value) }, local);
    expect(() => taken('percent', '150')).toThrow(DiscountError);
    expect(() => taken('amount', '150001')).toThrow(DiscountError);
    expect(total(taken('amount', '150000'))).toBe('SYP 72625');
  });

  it('is refused when removing lines leaves less than the discount', () => {
    const held = priced(inv, { discount: { kind: 'amount', value: '100000' } }, local);
    expect(() => priced(held, { lines: linesOf(held).slice(1) }, local)).toThrow(DiscountError);
  });

  it('follows the invoice to another currency at the synced rate, never as the same figure', () => {
    const held = priced(inv, { discount: { kind: 'amount', value: '100000' } }, local);
    const usd = priced(held, { currency: 'USD' }, local);
    // 1,000.00 / 145.25 = 6.88 $, not 1,000.00 $.
    expect(usd.discount).toMatchObject({ kind: 'amount', value: '688' });
    expect(BigInt(usd.totals.total.minor)).toBe(BigInt(usd.totals.subtotal.minor) - 688n);
  });
});
