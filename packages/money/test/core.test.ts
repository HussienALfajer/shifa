// Units, conversion through the base, cross rates and cash-unit rounding (spec A-06 criteria 2,
// 5, 6, 16; verification contract 5–8 and 15–17, the money core's part).
import { describe, expect, it } from 'vitest';
import {
  ceilToUnit,
  convert,
  crossRate,
  DEFAULT_CASH_UNITS,
  dec,
  floorToUnit,
  isCurrency,
  isPercentText,
  isRateText,
  isValidCashUnit,
  isValidPair,
  MissingRateError,
  majorToMinor,
  minorToMajor,
  NOTES,
  parseMinor,
  percentOf,
  type RateTable,
  rateOf,
  roundToUnit,
  toBase,
  toMinor,
  toWire,
} from '../src/index.ts';

const RATES: RateTable = {
  base: 'USD',
  rates: { SYP: { receive: '145.25', give: '144.50' }, TRY: { receive: '41.27', give: '41' } },
};

describe('units and wire forms', () => {
  it('reads and writes minor units as integer strings, never numbers', () => {
    expect(parseMinor('222625')).toBe(222_625n);
    expect(parseMinor('-5')).toBe(-5n);
    for (const bad of ['1.5', '01', '', '1e3', ' 1']) expect(() => parseMinor(bad)).toThrow();
    expect(toWire({ currency: 'SYP', minor: 222_625n })).toEqual({
      currency: 'SYP',
      minor: '222625',
    });
  });

  it('converts major strings to minor units and back', () => {
    expect(majorToMinor('SYP', '10')).toBe(1_000n);
    expect(majorToMinor('USD', '0.5')).toBe(50n);
    expect(() => majorToMinor('USD', '0.001')).toThrow();
    expect(minorToMajor('SYP', 222_625n)).toBe('2226.25');
    expect(minorToMajor('TRY', 500n)).toBe('5');
  });

  it('has the OD-09 defaults and the notes in circulation', () => {
    expect(DEFAULT_CASH_UNITS).toEqual({ SYP: '10', TRY: '5', USD: '1' });
    expect(NOTES.SYP[0]).toBe('10');
    expect(NOTES.TRY[0]).toBe('5');
    expect(isCurrency('EUR')).toBe(false);
  });

  it('accepts a cash unit of whole minor units up to 1,000', () => {
    expect(isValidCashUnit('SYP', '50')).toBe(true);
    expect(isValidCashUnit('USD', '0.25')).toBe(true);
    for (const bad of ['0', '0.001', '1001', '-5', 'x']) {
      expect(isValidCashUnit('SYP', bad)).toBe(false);
    }
  });
});

describe('rates and conversion through the base', () => {
  it('validates rate strings and the give ≤ receive rule', () => {
    expect(isRateText('145.25')).toBe(true);
    for (const bad of ['0', '-1', '1e2', '1,5', '']) expect(isRateText(bad)).toBe(false);
    expect(isValidPair({ receive: '145.25', give: '144.5' })).toBe(true);
    expect(isValidPair({ receive: '145', give: '146' })).toBe(false);
  });

  it('treats the base as 1 and refuses a missing rate', () => {
    expect(rateOf(RATES, 'USD', 'give').toString()).toBe('1');
    expect(() => rateOf({ base: 'USD', rates: {} }, 'TRY', 'receive')).toThrow(MissingRateError);
  });

  it('converts in both directions at full precision', () => {
    // 100 USD → 14,525.00 SYP at receive.
    expect(
      convert(RATES, 'USD', 'SYP', dec(10_000n), { from: 'receive', to: 'receive' }).toString(),
    ).toBe('1452500');
    // 1,452.50 SYP → 10 USD.
    expect(toBase(RATES, 'SYP', dec(145_250n), 'receive').toString()).toBe('1000');
    // Change leaves the base at give: 10 USD of change in SYP is 1,445.00.
    expect(
      convert(RATES, 'USD', 'SYP', dec(1_000n), { from: 'receive', to: 'give' }).toString(),
    ).toBe('144500');
  });

  it('crosses TRY and SYP through the base, never a stored pair', () => {
    // 145.25 / 41.27 SYP per TRY, kept at 40 significant digits.
    const cross = crossRate(RATES, 'TRY', 'SYP', 'receive');
    expect(cross.toSignificantDigits(12).toString()).toBe('3.51950569421');
    expect(cross.precision()).toBeGreaterThan(30);
    // 200 TRY in SYP and back gives 200 TRY to the minor unit.
    const syp = convert(RATES, 'TRY', 'SYP', dec(20_000n), { from: 'receive', to: 'receive' });
    const back = convert(RATES, 'SYP', 'TRY', syp, { from: 'receive', to: 'receive' });
    expect(toMinor(back)).toBe(20_000n);
  });
});

describe('cash-unit rounding with ties to the patient', () => {
  it('rounds to the nearest unit', () => {
    expect(roundToUnit(dec('1465350'), 1_000n, 'to_patient')).toBe(1_465_000n);
    expect(roundToUnit(dec('1465650'), 1_000n, 'to_patient')).toBe(1_466_000n);
  });

  it('breaks a tie up when the patient receives and down when the patient pays', () => {
    expect(roundToUnit(dec('1500'), 1_000n, 'to_patient')).toBe(2_000n);
    expect(roundToUnit(dec('1500'), 1_000n, 'from_patient')).toBe(1_000n);
    expect(roundToUnit(dec('250'), 500n, 'to_patient')).toBe(500n);
  });

  it('floors and ceils to a unit, also for a unit of 50 SYP', () => {
    expect(floorToUnit(dec('9499'), 5_000n)).toBe(5_000n);
    expect(ceilToUnit(dec('5001'), 5_000n)).toBe(10_000n);
    expect(ceilToUnit(dec('5000'), 5_000n)).toBe(5_000n);
    expect(() => floorToUnit(dec('1'), 0n)).toThrow();
  });

  it('cuts exact amounts to minor units half-even', () => {
    expect(toMinor(dec('2.5'))).toBe(2n);
    expect(toMinor(dec('3.5'))).toBe(4n);
  });
});

describe('percentages', () => {
  it('are decimal strings from 0 to 100 with two decimals at most', () => {
    expect(isPercentText('10')).toBe(true);
    expect(isPercentText('2.5')).toBe(true);
    for (const bad of ['101', '1.234', '-1', '1e1', '']) expect(isPercentText(bad)).toBe(false);
    expect(percentOf(150_000n, '10').toString()).toBe('15000');
  });
});
