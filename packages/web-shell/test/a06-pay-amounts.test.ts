// Slice A-06-11a (OD-216; improvements 8, 9; gaps 15–17): a number typed into a field becomes
// minor units once, at the field's edge, cut to its currency's digits as text, so no float reaches
// a figure; the live figures come from `@shifa/money`, the server's calculator, and match the spec's
// worked example (2,226.25 SYP paid with 10 USD and 800 SYP at 145.25 / 144.50).
import type { RateTable } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import { creditIn, fullOf, livePayment, minorOf, wireMinor } from '../src/billing/pay/amounts.ts';
import { changeOrder } from '../src/billing/pay/use-pay.ts';

const TABLE: RateTable = {
  base: 'USD',
  rates: {
    SYP: { receive: '145.25', give: '144.50' },
    TRY: { receive: '41.80', give: '41.80' },
  },
};
const UNITS = { SYP: 1000n, TRY: 100n, USD: 100n };

describe('minorOf: the field’s edge (OD-216)', () => {
  it.each([
    ['USD', 10, 1000n],
    ['SYP', 800, 80000n],
    ['SYP', 1452.5, 145250n],
    ['TRY', 41.8, 4180n],
    // 0.1 + 0.2 is 0.30000000000000004 as a float: cut as text, it is 30 cents.
    ['USD', 0.1 + 0.2, 30n],
    ['SYP', 2226.25, 222625n],
  ] as const)('%s %d → %d', (currency, typed, minor) => {
    expect(minorOf(currency, typed)).toBe(minor);
  });

  it.each([null, undefined, 0, -5, Number.NaN, Number.POSITIVE_INFINITY, 0.001])(
    '%s is nothing',
    (typed) => {
      expect(minorOf('USD', typed)).toBeNull();
    },
  );

  it('reads minor units off the wire, and nothing for anything else', () => {
    expect(wireMinor('222625')).toBe(222625n);
    expect(wireMinor('')).toBe(0n);
    expect(wireMinor('12.5')).toBe(0n);
  });
});

describe('the live figures (improvement 8)', () => {
  const pay = (extra: Partial<Parameters<typeof livePayment>[0]> = {}) =>
    livePayment({
      invoiceCurrency: 'SYP',
      due: 222625n,
      credit: 0n,
      tenders: [
        { currency: 'USD', minor: 1000n },
        { currency: 'SYP', minor: 80000n },
      ],
      table: TABLE,
      enabled: ['SYP', 'TRY', 'USD'],
      units: UNITS,
      change: ['SYP'],
      residue: 'rounding',
      ...extra,
    });

  it('works the spec’s example: 30 SYP back to the nearest 10, the clinic gives 3.75', () => {
    const r = pay();
    expect(r?.paid).toBe(225250n);
    expect(r?.overpaid).toBe(2625n);
    expect(r?.change).toEqual([
      expect.objectContaining({ currency: 'SYP', minor: 3000n, how: 'nearest_unit' }),
    ]);
    expect(r?.rounding?.minor).toBe(-375n);
  });

  it('puts the whole over-payment to credit when no change currency is chosen', () => {
    const r = pay({ change: [] });
    expect(r?.change).toEqual([]);
    expect(r?.toCredit).toEqual({ currency: 'USD', minor: 18n });
  });

  it('shows what is left in every enabled currency', () => {
    const r = pay({ tenders: [{ currency: 'USD', minor: 1000n }] });
    expect(r?.remainder).toBe(77375n);
    expect(r?.remainderIn).toEqual([
      { currency: 'SYP', minor: 77375n },
      { currency: 'TRY', minor: 22267n },
      { currency: 'USD', minor: 533n },
    ]);
  });

  it('takes the credit spent off what is due', () => {
    expect(pay({ tenders: [], credit: 222625n })?.remainder).toBe(0n);
  });

  it('is nothing, never a guess, when a currency met has no rate today', () => {
    const r = pay({ table: { base: 'USD', rates: {} } });
    expect(r).toBeNull();
  });

  it('«كاملًا» covers the remainder, raised to the cash unit; none without a rate', () => {
    expect(fullOf(TABLE, 'SYP', 77375n, 'SYP', 1000n)).toBe(78000n);
    expect(fullOf(TABLE, 'SYP', 77375n, 'USD', 100n)).toBe(600n);
    expect(fullOf({ base: 'USD', rates: {} }, 'SYP', 77375n, 'TRY', 100n)).toBeNull();
    expect(fullOf(TABLE, 'SYP', 0n, 'SYP', 1000n)).toBeNull();
  });

  it('turns the credit (base) into the invoice’s currency at receive rates', () => {
    expect(creditIn(TABLE, 'SYP', 1000n)).toBe(145250n);
  });

  it('gives change in whole units of the others first and the base last when mixed', () => {
    expect(changeOrder('mix', ['SYP', 'TRY', 'USD'], 'USD')).toEqual(['SYP', 'TRY', 'USD']);
    expect(changeOrder('SYP', ['SYP', 'TRY', 'USD'], 'USD')).toEqual(['SYP']);
  });
});
