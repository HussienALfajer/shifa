// Slice A-07-10 checkpoint 1: the pure core of DecimalField. Decimals stay text from the keyboard
// to the request (OD-214): no float, no silent rounding.
import { describe, expect, it } from 'vitest';
import {
  acceptedDecimal,
  checkDecimal,
  compareDecimals,
  formatGrouped,
  neighbours,
  normalizeDecimalInput,
  tidyDecimal,
} from './decimal-text.ts';

describe('normalizeDecimalInput', () => {
  it.each([
    ['', ''],
    ['37.9', '37.9'],
    ['٣٧٫٩', '37.9'],
    ['۳۷٫۹', '37.9'],
    ['٣٧.٩', '37.9'],
    ['64,5', '64.5'],
    ['64،5', '64.5'],
    ['64.', '64.'],
    ['64,', '64.'],
    ['-', '-'],
    ['−5', '-5'],
    [' 37.9 ', '37.9'],
    ['1 250.5', '1250.5'],
    ['1\u00a0250\u202f000', '1250000'],
    ['\u200f37.9\u200e', '37.9'],
    ['1,250.5', '1250.5'],
    ['1,250,000', '1250000'],
    ['-1,250.50', '-1250.50'],
    ['١٬٢٥٠٫٥', '1250.5'],
    ['١٬٢٥٠', '1250'],
    // One comma could be the decimal mark: read as one, and never guessed as a thousand.
    ['1,250', '1.250'],
    // Not a number in either reading: left as typed, for the field to refuse.
    ['1,2,3', '1,2,3'],
    ['1.250,5', '1.250,5'],
    ['37.9 kg', '37.9kg'],
  ])('%j reads %j', (raw, text) => {
    expect(normalizeDecimalInput(raw)).toBe(text);
  });

  it.each([
    ['1,250', '1250'],
    ['12,500', '12500'],
    ['1,25', '1.25'],
    ['0,250', '0.250'],
  ])('pasted into an amount, %j reads %j', (raw, text) => {
    expect(normalizeDecimalInput(raw, { grouped: true })).toBe(text);
  });
});

describe('checkDecimal', () => {
  const vital = { scale: 1, min: '25', max: '45' };
  it.each([
    ['', vital, 'ok'],
    ['37.9', vital, 'ok'],
    ['25', vital, 'ok'],
    ['45.0', vital, 'ok'],
    ['45.1', vital, 'above_max'],
    ['52', vital, 'above_max'],
    ['24.9', vital, 'below_min'],
    ['9', vital, 'below_min'],
    ['37.95', vital, 'scale'],
    // A place more is refused even when it is a zero: what was typed is what is kept.
    ['37.90', vital, 'scale'],
    ['64.', vital, 'incomplete'],
    ['.5', { scale: 1 }, 'incomplete'],
    ['.', { scale: 1 }, 'incomplete'],
    ['-5', { scale: 1 }, 'negative'],
    ['-', { scale: 1 }, 'negative'],
    ['-', { scale: 1, allowNegative: true }, 'incomplete'],
    ['-5', { scale: 1, allowNegative: true }, 'ok'],
    ['-5.5', { scale: 1, min: '-5', allowNegative: true }, 'below_min'],
    ['-4.5', { scale: 1, min: '-5', max: '-4', allowNegative: true }, 'ok'],
    ['3.', { scale: 0 }, 'scale'],
    ['3.5', { scale: 0 }, 'scale'],
    ['37.9kg', vital, 'malformed'],
    ['1.2.3', vital, 'malformed'],
    ['1e3', { scale: 2 }, 'malformed'],
    // Beyond a float's precision: compared as text.
    ['0.30000000000000004', { scale: 17, max: '0.3' }, 'above_max'],
    ['9007199254740993', { scale: 0, max: '9007199254740992' }, 'above_max'],
  ] as const)('%j with %j is %s', (text, rules, result) => {
    expect(checkDecimal(text, rules)).toBe(result);
  });
});

describe('the other readings', () => {
  it.each([
    ['1', '1.0', 0],
    ['1.05', '1.5', -1],
    ['10', '9.99', 1],
    ['-2', '-1', -1],
    ['-0', '0', 0],
  ])('compareDecimals %s and %s is %i', (a, b, result) => {
    expect(compareDecimals(a, b)).toBe(result);
  });

  it.each([
    ['', ''],
    ['64.', '64'],
    ['.5', '0.5'],
    ['-.5', '-0.5'],
    ['007', '7'],
    ['0', '0'],
    ['-0', '0'],
    ['-0.0', '0.0'],
    // Trailing zeros are the writer's: «12.50» stays.
    ['12.50', '12.50'],
    ['-', null],
    ['.', null],
    ['1,2,3', null],
    ['37.9kg', null],
  ])('tidyDecimal %j is %j', (text, result) => {
    expect(tidyDecimal(text)).toBe(result);
  });

  it.each([
    ['', ''],
    ['64.', '64'],
    ['012.5', '12.5'],
    ['100.01', null],
    ['-1', null],
    ['12.345', null],
    ['12x', null],
  ])('acceptedDecimal %j is %j', (text, result) => {
    expect(acceptedDecimal(text, { scale: 2, min: '0', max: '100' })).toBe(result);
  });

  it.each([
    ['1250000', '1,250,000'],
    ['1250.5', '1,250.5'],
    ['-1250000.50', '-1,250,000.50'],
    ['999', '999'],
    ['', ''],
    ['12a', '12a'],
  ])('formatGrouped %j is %j', (text, result) => {
    expect(formatGrouped(text)).toBe(result);
  });

  it.each([
    ['37.95', 1, ['37.9', '38.0']],
    ['12.505', 2, ['12.50', '12.51']],
    ['3.5', 0, ['3', '4']],
    ['0.0000001', 2, ['0.00', '0.01']],
    ['-3.5', 0, ['-4', '-3']],
    ['37.90', 1, ['37.9']],
  ] as const)('neighbours of %s at scale %i', (text, scale, result) => {
    expect(neighbours(text, scale)).toEqual(result);
  });
});
