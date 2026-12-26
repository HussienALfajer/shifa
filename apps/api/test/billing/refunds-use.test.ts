// Audit BIL-1 and BIL-8: what a refund uses of its cap, and the split of what it does not hand over
// into rounding and exchange. No database: the uploads themselves are test/offline/billing-worth.
import { describe, expect, it } from 'vitest';
import { keptParts, offlineUse } from '../../src/modules/billing/refunds-use.ts';

// 1,500.00 SYP paid at 130 a dollar: 11.54 USD.
const paid = { currency: 'SYP' as const, paidMinor: 150_000n };
const cap = { base: 1_154n, perCurrency: new Map([['SYP' as const, 150_000n]]), exact: true };
const back = (amount: bigint, total: bigint) => ({
  cap,
  whole: cap.base,
  invoice: paid,
  lines: [{ currency: 'SYP' as const, amount }],
  total,
});

describe('offlineUse (BIL-1)', () => {
  it('takes the whole of what was paid, whatever it is worth now, and uses the whole cap', () => {
    expect(offlineUse(back(150_000n, 1_172n))).toBe(1_154n);
    expect(offlineUse(back(150_000n, 577n))).toBe(1_154n);
  });

  it('takes a part at its worth, never above the cap', () => {
    expect(offlineUse(back(50_000n, 391n))).toBe(391n);
    expect(offlineUse(back(149_000n, 1_164n))).toBe(1_154n);
  });

  it('takes the invoice’s own currency when it was paid in another', () => {
    const usd = { ...cap, perCurrency: new Map([['USD' as const, 1_154n]]) };
    expect(offlineUse({ ...back(150_000n, 1_172n), cap: usd })).toBe(1_154n);
    // Above what the invoice has paid: not its money.
    expect(offlineUse({ ...back(151_000n, 1_180n), cap: usd })).toBeNull();
  });

  it('holds a receipt to its own part of the invoice', () => {
    const half = { ...cap, base: 577n, perCurrency: new Map([['USD' as const, 577n]]) };
    const of = (amount: bigint, total: bigint) => ({
      ...back(amount, total),
      cap: half,
      whole: 1_154n,
    });
    expect(offlineUse(of(75_000n, 586n))).toBe(577n);
    expect(offlineUse(of(150_000n, 1_172n))).toBeNull();
  });

  it('gives nothing back twice', () => {
    const none = { ...cap, base: 0n, perCurrency: new Map() };
    const invoice = { ...paid, paidMinor: 0n };
    expect(offlineUse({ ...back(150_000n, 1_172n), cap: none, whole: 0n, invoice })).toBeNull();
    // 1,000.00 of the 1,500.00 went back already.
    const left = { ...cap, base: 385n, perCurrency: new Map([['SYP' as const, 50_000n]]) };
    const rest = { currency: 'SYP' as const, paidMinor: 50_000n };
    const again = { ...back(150_000n, 1_172n), cap: left, whole: 385n, invoice: rest };
    expect(offlineUse(again)).toBeNull();
  });

  it('trusts the amounts by currency only when they say all that is left', () => {
    // Half was paid with credit, or a refund went out in another currency: 1,500.00 SYP in cash
    // is no longer what may go back.
    const mixed = { ...cap, base: 577n, exact: false };
    const rest = { currency: 'SYP' as const, paidMinor: 75_000n };
    const of = (amount: bigint, total: bigint) => ({
      ...back(amount, total),
      cap: mixed,
      whole: 577n,
      invoice: rest,
    });
    expect(offlineUse(of(150_000n, 1_172n))).toBeNull();
    expect(offlineUse(of(75_000n, 586n))).toBe(577n);
    // 500.00 paid in cash and the rest with credit: that cash back is not the whole of it.
    const cash = { ...cap, perCurrency: new Map([['SYP' as const, 50_000n]]), exact: false };
    expect(offlineUse({ ...back(50_000n, 391n), cap: cash })).toBe(391n);
  });
});

describe('keptParts (BIL-8)', () => {
  it('calls rounding only what the cash unit cut', () => {
    expect(keptParts(1_153n, 1_148n, 5n)).toEqual({ rounding: 5n, exchange: 0n });
    expect(keptParts(1_000n, 500n, 0n)).toEqual({ rounding: 0n, exchange: 500n });
    expect(keptParts(1_000n, 500n, 7n)).toEqual({ rounding: 7n, exchange: 493n });
    expect(keptParts(1_154n, 1_172n, 0n)).toEqual({ rounding: 0n, exchange: -18n });
    expect(keptParts(500n, 500n, 3n)).toEqual({ rounding: 0n, exchange: 0n });
  });
});
