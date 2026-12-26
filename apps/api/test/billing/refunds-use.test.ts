// Audit BIL-1 and BIL-8: what a refund uses of its cap, and the split of what it does not hand over
// into rounding and exchange. No database: the uploads themselves are test/offline/billing-worth.
import { dec, toMinor } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import {
  type Given,
  keptParts,
  offlineUse,
  paidDropOf,
} from '../../src/modules/billing/refunds-use.ts';

/** Worth in USD cents with the pound at `rate` a dollar. */
const worthAt = (rate: string) => (g: Given) =>
  g.currency === 'SYP' ? dec(g.amount).dividedBy(rate) : dec(g.amount);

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
    expect(offlineUse({ ...back(11_000n, 43n), cap: left, whole: 77n })).toBeNull();
    // Also when a refund that named no receipt lowered what is left; not when credit paid a part.
    expect(offlineUse({ ...back(280_000n, 1_094n), cap: { ...cap, exact: false } })).toBeNull();
    const mixed = { ...cap, exact: false, credit: true };
    expect(offlineUse({ ...back(280_000n, 1_094n), cap: mixed })).toBe(1_094n);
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

describe('paidDropOf', () => {
  it('owes again exactly what went back in the invoice’s currency', () => {
    expect(paidDropOf(back(50_000n, 391n), 385n)).toBe(50_000n);
    expect(paidDropOf(back(150_000n, 1_172n), 1_154n)).toBe(150_000n);
  });

  it('owes again the share used when it went back in another', () => {
    const usd = { ...back(0n, 577n), lines: [{ currency: 'USD' as const, amount: 577n }] };
    expect(paidDropOf(usd, 577n)).toBe(75_000n);
  });
});

// A seeded generator of integers only (no floats anywhere in the property test).
function* lcg(seed: bigint): Generator<bigint> {
  let s = seed;
  for (;;) {
    s = (s * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n;
    yield s >> 33n;
  }
}

describe('property: refunds given offline at rates that move', () => {
  const rnd = lcg(20261226n);
  const next = (n: bigint) => (rnd.next().value as bigint) % n;

  /** What is left of one payment: in the currency it was paid in, in base, and on the invoice. */
  const paidIn = (currency: 'SYP' | 'USD', rate: bigint) => {
    const syp = (next(5_000n) + 20n) * 500n;
    const base = toMinor(dec(syp).dividedBy(rate.toString()));
    return { currency, left: currency === 'SYP' ? syp : base, base, paidMinor: syp, given: 0n };
  };

  /** One refund in SYP (two desks change nothing: the invoice is locked). Whether it was taken. */
  const refund = (s: ReturnType<typeof paidIn>, amount: bigint, rate: bigint): boolean => {
    const same = s.currency === 'SYP';
    const input = {
      cap: {
        base: s.base,
        perCurrency: new Map([[s.currency, s.left]]),
        exact: same || s.given === 0n,
        credit: false,
      },
      whole: s.base,
      invoice: { currency: 'SYP' as const, paidMinor: s.paidMinor },
      lines: [{ currency: 'SYP' as const, amount }],
      total: toMinor(dec(amount).dividedBy(rate.toString())),
      worth: worthAt(rate.toString()),
    };
    const used = offlineUse(input);
    if (used === null) return false;
    expect(used >= 0n && used <= s.base).toBe(true);
    s.paidMinor -= paidDropOf(input, used);
    s.base -= used;
    s.given += amount;
    if (same) s.left -= amount;
    expect(s.paidMinor >= 0n).toBe(true);
    return true;
  };
  const rateNow = () => next(350n) + 50n;

  it('never gives back more than was paid in the currency, and never refuses a right one', () => {
    for (let i = 0; i < 2_000; i += 1) {
      const s = paidIn('SYP', rateNow());
      const whole = s.left;
      for (let n = next(6n); n > 0n && s.left > 500n; n -= 1n) {
        // One in three asks for more than is left.
        const over = next(3n) === 0n;
        const amount = over ? s.left + (next(400n) + 1n) * 500n : (next(s.left / 500n) + 1n) * 500n;
        expect(refund(s, amount, rateNow())).toBe(!over);
      }
      if (s.left > 0n) expect(refund(s, s.left, rateNow())).toBe(true);
      expect(s).toMatchObject({ left: 0n, base: 0n, paidMinor: 0n, given: whole });
      expect(refund(s, 500n, rateNow())).toBe(false);
    }
  });

  it('gives back in the invoice’s currency, part by part, all that was paid in another', () => {
    for (let i = 0; i < 2_000; i += 1) {
      const s = paidIn('USD', rateNow());
      const whole = s.paidMinor;
      for (let n = next(6n); n > 0n && s.paidMinor > 500n; n -= 1n) {
        expect(refund(s, (next(s.paidMinor / 500n) + 1n) * 500n, rateNow())).toBe(true);
      }
      if (s.paidMinor > 0n) expect(refund(s, s.paidMinor, rateNow())).toBe(true);
      expect(s).toMatchObject({ base: 0n, paidMinor: 0n, given: whole });
    }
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
