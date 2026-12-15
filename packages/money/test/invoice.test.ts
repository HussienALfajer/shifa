// The invoice arithmetic shared by the API and the reception device (slice A-06-13: moved here
// from apps/api so an offline invoice is priced exactly as the server prices it; spec A-06
// criteria 11, 12, 14). The worked invoice: a consultation at 1,500 SYP and a line priced 5 USD
// converted at the receive rate 145.25 into an SYP invoice: 2,226.25 SYP.
import { describe, expect, it } from 'vitest';
import {
  baseTotalOf,
  discountShare,
  equivalentsOf,
  lineAmounts,
  NoRateError,
  type Rates,
  totalsOf,
} from '../src/index.ts';

const RATES_SYP = {
  id: 'r-syp',
  receive: '145.25',
  give: '144.50',
  effectiveAt: new Date('2026-12-02T06:05:00Z'),
};
const RATES: Rates = {
  SYP: RATES_SYP,
  TRY: {
    id: 'r-try',
    receive: '41.80',
    give: '41.50',
    effectiveAt: new Date('2026-12-02T06:05:00Z'),
  },
};

describe('an invoice priced on the device as on the server', () => {
  it('converts a USD-priced line into SYP at the receive rate and totals the invoice', () => {
    const consult = lineAmounts(
      { unitCurrency: 'SYP', unitPriceMinor: 150000n, quantity: 1, discount: null },
      'SYP',
      'USD',
      RATES,
    );
    const xray = lineAmounts(
      { unitCurrency: 'USD', unitPriceMinor: 500n, quantity: 1, discount: null },
      'SYP',
      'USD',
      RATES,
    );
    expect(consult.total).toBe(150000n);
    expect(xray.total).toBe(72625n);
    expect(xray.rate).toEqual({ id: 'r-syp', value: '145.25', converted: 72625n });
    const totals = totalsOf([consult, xray], { kind: 'percent', value: '10' });
    expect(totals.subtotal).toBe(222625n);
    // 10% of 2,226.25 is 222.625, cut half-even to 222.62.
    expect(totals.total).toBe(200363n);
    expect(discountShare([consult, xray], { kind: 'percent', value: '10' }).toString()).toBe('10');
  });

  it('gives the base total and today’s equivalents; a currency with no rate throws', () => {
    expect(baseTotalOf('USD', RATES, 'SYP', 222625n)?.minor).toBe(1533n);
    const eq = equivalentsOf('USD', RATES, 'SYP', 222625n, ['SYP', 'TRY', 'USD']);
    expect(eq.items.map((i) => i.currency)).toEqual(['TRY', 'USD']);
    expect(() =>
      lineAmounts(
        { unitCurrency: 'TRY', unitPriceMinor: 100n, quantity: 1, discount: null },
        'SYP',
        'USD',
        { SYP: RATES_SYP },
      ),
    ).toThrow(NoRateError);
  });
});
