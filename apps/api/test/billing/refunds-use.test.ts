// Audit BIL-1 and BIL-8: what a refund uses of its cap, and the split of what it does not hand over
// into rounding and exchange. No database: the uploads themselves are test/offline/billing-worth,
// random sequences refunds-model.test.ts.
import { dec } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import {
  type Given,
  keptParts,
  type Refunding,
  offlineUse as useOf,
} from '../../src/modules/billing/refunds-use.ts';

/** Worth in USD cents with the pound at `rate` a dollar. */
const worthAt = (rate: string) => (g: Given) =>
  g.currency === 'SYP' ? dec(g.amount).dividedBy(rate) : dec(g.amount);

/** The base it uses, or null; all the invoice has paid is this cap's unless `own` says less. */
const offlineUse = (r: Omit<Refunding, 'own'> & { own?: bigint }) =>
  useOf({ own: r.invoice?.paidMinor ?? 0n, ...r })?.used ?? null;
const paidDropOf = (r: Omit<Refunding, 'own'> & { own?: bigint }) =>
  useOf({ own: r.invoice?.paidMinor ?? 0n, ...r })?.paidDrop;

// 1,500.00 SYP paid at 130 a dollar: 11.54 USD.
const paid = { currency: 'SYP' as const, paidMinor: 150_000n };
const cap = {
  base: 1_154n,
  perCurrency: new Map([['SYP' as const, 150_000n]]),
  exact: true,
  credit: false,
};
const back = (amount: bigint, total: bigint) => ({
  cap,
  whole: cap.base,
  invoice: paid,
  lines: [{ currency: 'SYP' as const, amount }],
  total,
  worth: worthAt('128'),
});

describe('offlineUse (BIL-1)', () => {
  it('takes the whole of what was paid, whatever it is worth now, and uses the whole cap', () => {
    expect(offlineUse(back(150_000n, 1_172n))).toBe(1_154n);
    expect(offlineUse(back(150_000n, 577n))).toBe(1_154n);
  });

  it('takes a part as its share of what was paid, whatever it is worth now', () => {
    // A third is a third of the 11.54, at a split rate, after a rise and after a fall alike.
    for (const total of [391n, 781n, 195n]) expect(offlineUse(back(50_000n, total))).toBe(385n);
    expect(offlineUse(back(149_000n, 1_164n))).toBe(1_146n);
    expect(offlineUse(back(75_000n, 1_172n))).toBe(577n);
    // A part never uses all of it, so what is left can still go back.
    expect(offlineUse(back(149_999n, 1_172n))).toBe(1_153n);
  });

  it('refuses more than what was paid in the currency, however little it is worth now', () => {
    // 2,800.00 of 1,500.00 at 256 a dollar: 10.94 USD, below the 11.54 paid.
    expect(offlineUse(back(280_000n, 1_094n))).toBeNull();
    const left = { ...cap, base: 77n, perCurrency: new Map([['SYP' as const, 10_000n]]) };
    const some = { currency: 'SYP' as const, paidMinor: 10_000n };
    const most = { ...back(11_000n, 43n), cap: left, whole: 77n, invoice: some };
    expect(offlineUse(most)).toBeNull();
    // Also when a refund that named no receipt lowered what is left, or credit paid a part.
    expect(offlineUse({ ...back(280_000n, 1_094n), cap: { ...cap, exact: false } })).toBeNull();
    const mixed = { ...cap, exact: false, credit: true };
    expect(offlineUse({ ...back(280_000n, 1_094n), cap: mixed })).toBeNull();
    // Paid in dollars, 750.00 already back: 1,400.00 at 512 is 2.73 of the 5.77 left.
    const usd = { ...cap, base: 577n, perCurrency: new Map([['USD' as const, 1_154n]]) };
    const rest = { currency: 'SYP' as const, paidMinor: 75_000n };
    const again = { ...back(140_000n, 273n), whole: 577n, invoice: rest };
    expect(offlineUse({ ...again, cap: { ...usd, exact: false } })).toBeNull();
  });

  it('keeps the worth in base for a refund in another currency', () => {
    const usd = [{ currency: 'USD' as const, amount: 500n }];
    expect(offlineUse({ ...back(0n, 500n), lines: usd })).toBe(500n);
    expect(offlineUse({ ...back(0n, 1_155n), lines: usd })).toBeNull();
  });

  it('weighs the currencies of a mixed payment at the same rates', () => {
    // 750.00 SYP and 5.77 USD paid; the pound is now 64: 11.72 and 5.77.
    const perCurrency = new Map([
      ['SYP' as const, 75_000n],
      ['USD' as const, 577n],
    ]);
    const mixed = { ...back(0n, 577n), cap: { ...cap, perCurrency }, worth: worthAt('64') };
    const usd = { ...mixed, lines: [{ currency: 'USD' as const, amount: 577n }] };
    expect(offlineUse(usd)).toBe(381n);
    // In the invoice's own currency: the half of the invoice it is.
    const syp = { ...mixed, total: 1_172n, lines: [{ currency: 'SYP' as const, amount: 75_000n }] };
    expect(offlineUse(syp)).toBe(577n);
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
      own: 75_000n,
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
    // 500.00 paid in cash and the rest with credit: that cash back is a third, not the whole.
    const perCurrency = new Map([['SYP' as const, 50_000n]]);
    const cash = { ...cap, perCurrency, exact: false, credit: true };
    expect(offlineUse({ ...back(50_000n, 391n), cap: cash })).toBe(385n);
  });
});

describe('change rounded at the payment', () => {
  it('takes what the invoice was paid when the cash is less, and the cash when it is more', () => {
    // 1,062.50 paid with 2,000.00 and 940.00 change: 1,060.00 in the drawer.
    const invoice = { currency: 'SYP' as const, paidMinor: 106_250n };
    const net = (amount: bigint) => ({
      cap: { ...cap, base: 817n, perCurrency: new Map([['SYP' as const, amount]]) },
      whole: 817n,
      invoice,
    });
    const favour = (amount: bigint) => ({ ...back(amount, 830n), ...net(106_000n) });
    expect(offlineUse(favour(106_250n))).toBe(817n);
    expect(offlineUse(favour(106_000n))).toBe(817n);
    expect(offlineUse(favour(106_251n))).toBeNull();
    const kept = (amount: bigint) => ({ ...back(amount, 830n), ...net(106_500n) });
    expect(offlineUse(kept(106_250n))).toBe(817n);
    expect(offlineUse(kept(106_500n))).toBe(817n);
    expect(offlineUse(kept(106_501n))).toBeNull();
    // Between the two: no more stays paid than the cash that is left.
    expect(paidDropOf(kept(106_400n))).toBe(106_150n);
  });
});

describe('what the invoice owes again', () => {
  it('owes again exactly what went back in the invoice’s currency', () => {
    expect(paidDropOf(back(50_000n, 391n))).toBe(50_000n);
    expect(paidDropOf(back(150_000n, 1_172n))).toBe(150_000n);
  });

  it('owes again the share used when it went back in another', () => {
    const usd = { ...back(0n, 577n), lines: [{ currency: 'USD' as const, amount: 577n }] };
    expect(paidDropOf(usd)).toBe(75_000n);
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
