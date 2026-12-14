// Slice A-06-10: the billing screens' figures (screen contract `A06Rates`: cross rate and «تحويل
// سريع» from `@shifa/money`, never a float; improvements 1, 2). Amounts show grouped with decimals
// only when not zero; rates with at least two decimals; a new rate from a signal is found by
// comparing what the card held with what it reads now (improvement 3).
import { describe, expect, it } from 'vitest';
import {
  convertAll,
  crossText,
  decimalText,
  formatMoney,
  formatRate,
  newRates,
  rateTable,
} from '../src/billing/format.ts';
import { noneToday, rate, ratesNow, SYP_RATE, TRY_RATE, tile } from './a06-support.ts';

describe('amounts and rates', () => {
  it('groups amounts and shows decimals only when they are not zero', () => {
    expect(formatMoney({ currency: 'SYP', minor: '150000' })).toBe('1,500');
    expect(formatMoney({ currency: 'USD', minor: '1033' })).toBe('10.33');
    expect(formatMoney({ currency: 'USD', minor: '100000' })).toBe('1,000');
    expect(formatMoney({ currency: 'TRY', minor: '4316750' })).toBe('43,167.50');
    expect(formatMoney({ currency: 'SYP', minor: '-2500' })).toBe('-25');
  });

  it('shows a rate with two decimals at least, more only when entered', () => {
    expect(formatRate('145.25')).toBe('145.25');
    expect(formatRate('146')).toBe('146.00');
    expect(formatRate('41.8')).toBe('41.80');
    expect(formatRate('0.0345')).toBe('0.0345');
    expect(formatRate('14525.5')).toBe('14,525.50');
  });
});

describe('a typed number as decimal text (review N6)', () => {
  it('writes plain decimals, never exponent form', () => {
    expect(decimalText(1e-7)).toBe('0.0000001');
    expect(String(1e-7)).toBe('1e-7');
    expect(decimalText(12.5)).toBe('12.5');
    expect(decimalText(25)).toBe('25');
    expect(decimalText(0)).toBe('0');
    expect(decimalText(1e21)).toBe('1000000000000000000000');
    expect(decimalText(0.000_012_5)).toBe('0.0000125');
  });

  it('is empty for no number or one that is not finite', () => {
    expect(decimalText(null)).toBe('');
    expect(decimalText(Number.NaN)).toBe('');
    expect(decimalText(Number.POSITIVE_INFINITY)).toBe('');
  });
});

describe('the rate table and the cross rate', () => {
  it('takes the rates in force, at both sides, and leaves out a currency with none today', () => {
    expect(rateTable(ratesNow())).toEqual({
      base: 'USD',
      rates: {
        SYP: { receive: '145.25', give: '144.50' },
        TRY: { receive: '41.80', give: '41.80' },
      },
    });
    expect(rateTable(noneToday()).rates).toEqual({});
  });

  it('says how many pounds a lira makes at receive rates, through the base', () => {
    // 145.25 / 41.80 = 3.4749 → 3.47 (two places, half even).
    expect(crossText(ratesNow(), 'TRY', 'SYP')).toBe('3.47');
    expect(crossText(noneToday(), 'TRY', 'SYP')).toBeNull();
  });
});

describe('«تحويل سريع»', () => {
  it('gives one amount in every other enabled currency at receive rates', () => {
    expect(convertAll(ratesNow(), '100', 'USD')).toEqual([
      { currency: 'SYP', value: '14,525' },
      { currency: 'TRY', value: '4,180' },
    ]);
    expect(convertAll(ratesNow(), '1000', 'SYP')).toEqual([
      { currency: 'TRY', value: '287.78' },
      { currency: 'USD', value: '6.88' },
    ]);
  });

  it('gives nothing for an empty or invalid amount, and skips a currency with no rate', () => {
    expect(convertAll(ratesNow(), '', 'USD')).toEqual([]);
    expect(convertAll(ratesNow(), 'abc', 'USD')).toEqual([]);
    expect(convertAll(noneToday(), '100', 'USD')).toEqual([]);
  });
});

describe('a new rate after a signal (improvement 3)', () => {
  it('names the currencies whose rate in force changed, with the new rate', () => {
    const next = rate(9, { receive: '146.00', give: '145.20' });
    const after = ratesNow({ rates: [tile(next), tile(TRY_RATE)] });
    expect(newRates(ratesNow(), after)).toEqual([next]);
  });

  it('says nothing for the same rates, for a first read, or for a rate that ended', () => {
    expect(newRates(ratesNow(), ratesNow())).toEqual([]);
    expect(newRates(undefined, ratesNow())).toEqual([]);
    expect(newRates(ratesNow(), noneToday())).toEqual([]);
    expect(newRates(ratesNow({ rates: [tile(TRY_RATE)] }), ratesNow())).toEqual([SYP_RATE]);
  });
});
