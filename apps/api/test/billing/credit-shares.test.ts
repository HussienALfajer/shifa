// OD-217 (slice A-06-11a): the part of a receipt paid from the patient's credit, given to the
// receipt's invoices oldest first in each invoice's currency, never above what the receipt applied.
import { describe, expect, it } from 'vitest';
import { creditShares } from '../../src/modules/billing/invoice-payments.ts';

describe('creditShares', () => {
  it('gives the credit to the oldest invoice first, the rest to the next', () => {
    const shares = creditShares(130000n, [
      { invoiceId: 'a', applied: 150000n, rate: null },
      { invoiceId: 'b', applied: 150000n, rate: null },
    ]);
    expect([...shares]).toEqual([['a', 130000n]]);
  });

  it('fills an invoice whole and carries the rest over', () => {
    const shares = creditShares(200000n, [
      { invoiceId: 'a', applied: 150000n, rate: null },
      { invoiceId: 'b', applied: 150000n, rate: null },
    ]);
    expect([...shares]).toEqual([
      ['a', 150000n],
      ['b', 50000n],
    ]);
  });

  it('converts at the receipt’s rate into an invoice in another currency', () => {
    // An SYP receipt over a USD invoice at 130 SYP per USD: 650 SYP of credit is 5.00 USD.
    const shares = creditShares(65000n, [{ invoiceId: 'a', applied: 5000n, rate: '130' }]);
    expect([...shares]).toEqual([['a', 500n]]);
  });

  it('skips an invoice the receipt applied nothing to and gives nothing with no credit', () => {
    expect([...creditShares(100n, [{ invoiceId: 'a', applied: 0n, rate: null }])]).toEqual([]);
    expect([...creditShares(0n, [{ invoiceId: 'a', applied: 100n, rate: null }])]).toEqual([]);
  });
});
