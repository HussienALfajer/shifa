// The BIL-19 calculator (spec A-06 criteria 15, 16, 39; verification contract 15–17): the domain's
// golden example, the over-, under- and exact-payment cases, change in two currencies, residue to
// credit, and a property test of the identity tenders − change − rounding = applied.
import { describe, expect, it } from 'vitest';
import {
  type Currency,
  computePayment,
  equivalents,
  fullTender,
  MissingRateError,
  type Money,
  type PaymentInput,
  PaymentInputError,
  type RateTable,
} from '../src/index.ts';

const UNITS: Record<Currency, bigint> = { SYP: 1000n, TRY: 500n, USD: 100n };
const ALL: Currency[] = ['SYP', 'TRY', 'USD'];

// Golden rates: USD base; SYP 18,500 per USD; TRY 41.27 per USD (give side a little lower).
const GOLDEN: RateTable = {
  base: 'USD',
  rates: {
    SYP: { receive: '18500', give: '18400' },
    TRY: { receive: '41.27', give: '41' },
  },
};

const m = (currency: Currency, major: bigint): Money => ({ currency, minor: major * 100n });

function pay(over: Partial<PaymentInput>): ReturnType<typeof computePayment> {
  return computePayment({
    invoiceCurrency: 'SYP',
    due: 1_000_000n * 100n,
    tenders: [],
    rates: GOLDEN,
    enabled: ALL,
    cashUnits: UNITS,
    change: ['SYP'],
    residue: 'rounding',
    ...over,
  });
}

describe('the domain golden example (1,000,000 SYP paid with 50 USD and 200 TRY)', () => {
  const result = pay({ tenders: [m('USD', 50n), m('TRY', 200n)] });

  it('converts each tender at its receive rate through the base', () => {
    // 50 USD × 18,500 = 925,000.00 SYP.
    expect(result.tenders[0]).toMatchObject({
      currency: 'USD',
      rate: '1',
      invoiceEquivalent: 92_500_000n,
      baseEquivalent: 5_000n,
    });
    // 200 TRY ÷ 41.27 × 18,500 = 89,653.5013… SYP → 89,653.50; base 4.8461… USD → 4.85.
    expect(result.tenders[1]).toMatchObject({
      currency: 'TRY',
      rate: '41.27',
      invoiceEquivalent: 8_965_350n,
      baseEquivalent: 485n,
    });
  });

  it('gives change in SYP rounded to 10 and keeps a rounding line of at most 5 SYP', () => {
    expect(result.paid).toBe(101_465_350n);
    expect(result.applied).toBe(100_000_000n);
    expect(result.remainder).toBe(0n);
    expect(result.overpaid).toBe(1_465_350n); // 14,653.50 SYP
    expect(result.change).toEqual([
      {
        currency: 'SYP',
        minor: 1_465_000n, // 14,650 SYP
        rate: '18400',
        invoiceEquivalent: 1_465_000n,
        baseEquivalent: 80n, // 14,650 ÷ 18,400 = 0.7961… USD → 0.80
        how: 'nearest_unit',
      },
    ]);
    expect(result.rounding?.minor).toBe(350n); // 3.50 SYP to the clinic
    const rounding = result.rounding?.minor ?? 0n;
    expect(rounding <= 500n && rounding >= -500n).toBe(true);
    expect(result.toCredit).toBeNull();
  });
});

describe('computePayment', () => {
  it('leaves an under-payment partly paid with the remainder in every enabled currency', () => {
    const r = pay({ due: 40_000n * 100n, invoiceCurrency: 'USD', tenders: [m('USD', 100n)] });
    expect(r).toMatchObject({ applied: 10_000n, remainder: 3_990_000n, overpaid: 0n });
    expect(r.change).toEqual([]);
    expect(r.remainderIn).toEqual([
      { currency: 'SYP', minor: 73_815_000_000n },
      { currency: 'TRY', minor: 164_667_300n },
      { currency: 'USD', minor: 3_990_000n },
    ]);
  });

  it('takes an exact payment with no change and no rounding', () => {
    const r = pay({ due: 925_000n * 100n, tenders: [m('USD', 50n)] });
    expect(r).toMatchObject({ remainder: 0n, overpaid: 0n, rounding: null, toCredit: null });
    expect(r.remainderIn).toEqual([]);
  });

  it('gives whole dollars and the rest in SYP («دولار والكسر بالليرة»)', () => {
    // A 400 USD implant paid with 450 USD: 50 USD over.
    const exact = pay({
      invoiceCurrency: 'USD',
      due: 40_000n,
      tenders: [m('USD', 450n)],
      change: ['USD', 'SYP'],
    });
    expect(exact.change).toEqual([expect.objectContaining({ currency: 'USD', minor: 5_000n })]);
    // 400 USD paid with 200 USD + 4,000 TRY + 18,000 SYP (spec user story, golden rates).
    const r = pay({
      invoiceCurrency: 'USD',
      due: 40_000n,
      tenders: [m('USD', 200n), m('TRY', 4_000n), m('SYP', 1_800_000n)],
      change: ['USD', 'SYP'],
    });
    // 200 + 96.92 (4,000 ÷ 41.27) + 97.30 (1.8 M ÷ 18,500) = 394.22 USD: under-paid.
    expect(r.remainder).toBeGreaterThan(0n);
    const over = pay({
      invoiceCurrency: 'USD',
      due: 40_000n,
      tenders: [m('USD', 300n), m('TRY', 4_000n), m('SYP', 1_800_000n)],
      change: ['USD', 'SYP'],
    });
    // 494.22 − 400 = 94.22 USD: 94 USD whole, then 0.22 USD × 18,400 = 4,048 SYP → 4,050.
    expect(over.change.map((c) => [c.currency, c.minor, c.how])).toEqual([
      ['USD', 9_400n, 'whole_units'],
      ['SYP', 405_000n, 'nearest_unit'],
    ]);
    // 4,050 SYP is worth 0.2201 USD: below a cent, so no rounding line.
    expect(over.rounding).toBeNull();
  });

  it('sends the residue to credit when the patient chooses it', () => {
    const r = pay({ tenders: [m('USD', 50n), m('TRY', 200n)], residue: 'credit' });
    expect(r.rounding).toBeNull();
    expect(r.toCredit).toEqual({ currency: 'USD', minor: 0n }); // 3.50 SYP is 0.0002 USD
    const big = pay({ tenders: [m('USD', 60n)], change: [], residue: 'credit' });
    // 1,110,000 − 1,000,000 SYP = 110,000 SYP over, all to credit: 5.95 USD.
    expect(big.change).toEqual([]);
    expect(big.toCredit).toEqual({ currency: 'USD', minor: 595n });
  });

  it('breaks a tie in the patient’s favour (change rounds up)', () => {
    // 15 SYP over with a unit of 10: the patient gets 20.
    const r = pay({ due: 1_985n * 100n, tenders: [m('SYP', 2_000n)] });
    expect(r.change[0]?.minor).toBe(2_000n);
    expect(r.rounding?.minor).toBe(-500n);
  });

  it('refuses bad input and a missing rate', () => {
    expect(() => pay({ due: -1n })).toThrow(PaymentInputError);
    expect(() => pay({ tenders: [{ currency: 'USD', minor: 0n }] })).toThrow(PaymentInputError);
    expect(() => pay({ change: ['SYP', 'SYP'] })).toThrow(PaymentInputError);
    const noTry: RateTable = { base: 'USD', rates: { SYP: { receive: '100', give: '100' } } };
    expect(() => pay({ rates: noTry, tenders: [m('TRY', 10n)] })).toThrow(MissingRateError);
  });
});

describe('fullTender and equivalents', () => {
  it('raises «كاملًا» to the cash unit', () => {
    // 14,653.50 SYP in TRY = 32.69… TRY → 35 TRY.
    expect(fullTender(GOLDEN, 'SYP', 1_465_350n, 'TRY', UNITS.TRY)).toBe(3_500n);
    expect(fullTender(GOLDEN, 'SYP', 1_465_350n, 'SYP', UNITS.SYP)).toBe(1_466_000n);
  });

  it('shows today’s equivalents in the other currencies', () => {
    expect(equivalents(GOLDEN, m('USD', 400n), ALL)).toEqual([
      { currency: 'SYP', minor: 740_000_000n },
      { currency: 'TRY', minor: 1_650_800n },
    ]);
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

describe('property: tenders − change − rounding = applied, with no drift', () => {
  it('holds for 2,000 random payments', () => {
    const rnd = lcg(20261211n);
    const next = (n: bigint) => (rnd.next().value as bigint) % n;
    for (let i = 0; i < 2_000; i += 1) {
      const pick = () => ALL[Number(next(3n))] ?? 'USD';
      const base = pick();
      // A rate of 0.01 to 20,000.00 units per base unit, as a decimal string.
      const rate = () => {
        const cents = 1n + next(2_000_000n);
        const text = `${String(cents / 100n)}.${String(cents % 100n).padStart(2, '0')}`;
        return { receive: text, give: text };
      };
      const rates: RateTable = {
        base,
        rates: Object.fromEntries(ALL.filter((c) => c !== base).map((c) => [c, rate()])),
      };
      const inv = pick();
      const tenders = Array.from({ length: Number(1n + next(3n)) }, () => ({
        currency: pick(),
        minor: 1n + next(10_000_000n),
      }));
      const change = next(2n) === 0n ? [inv] : ALL.filter((c) => c !== inv);
      const due = next(20_000_000n);
      const r = computePayment({
        invoiceCurrency: inv,
        due,
        tenders,
        rates,
        enabled: ALL,
        cashUnits: UNITS,
        change,
        residue: 'rounding',
      });
      const tendered = r.tenders.reduce((s, t) => s + t.invoiceEquivalent, 0n);
      const given = r.change.reduce((s, c) => s + c.invoiceEquivalent, 0n);
      expect(tendered - given - (r.rounding?.minor ?? 0n)).toBe(r.applied);
      expect(r.applied + r.remainder).toBe(due);
      for (const c of r.change) expect(c.minor % UNITS[c.currency]).toBe(0n);
    }
  });
});
