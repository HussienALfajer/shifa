// Spec A-07 criteria 8, 9, 44, 62 (slice A-07-03; CLN-06, CLN-32, CLN-37): the plausible limits and
// the places of each vital, the marks at a range's bounds, BMI v1 with exact decimals and its adult
// categories, and the platform's ranges, frozen once published.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  BMI_FORMULA_VERSION,
  bmiCategory,
  bmiOf,
  canonicalVital,
  isClassified,
  markOf,
  PUBLISHED_VITAL_RANGES,
  RANGED_VITALS,
  VITAL_BANDS,
  VITAL_RULES,
  VITALS,
  vitalProblem,
} from '../src/index.ts';

describe('the values a vital may have', () => {
  it.each([
    ['systolic', '40', '300', '39', '301'],
    ['diastolic', '20', '200', '19', '201'],
    ['pulse', '20', '250', '19', '251'],
    ['temperature', '25.0', '45.0', '24.9', '45.1'],
    ['weight', '0.3', '400.0', '0.2', '400.1'],
    ['height', '20', '250', '19', '251'],
    ['spo2', '40', '100', '39', '101'],
  ] as const)('%s: %s to %s, both included', (vital, min, max, below, above) => {
    expect([VITAL_RULES[vital].min, VITAL_RULES[vital].max]).toEqual([min, max]);
    expect(vitalProblem(vital, min)).toBeNull();
    expect(vitalProblem(vital, max)).toBeNull();
    expect(vitalProblem(vital, below)).toBe('implausible');
    expect(vitalProblem(vital, above)).toBe('implausible');
  });

  it.each([
    ['pulse', '71.5'],
    ['pulse', '71.0'],
    ['temperature', '36.65'],
    ['temperature', '36,6'],
    ['temperature', '٣٦'],
    ['temperature', '3e1'],
    ['temperature', ' 36'],
    ['temperature', '036'],
    ['temperature', '36.'],
    ['weight', '-70'],
    ['weight', ''],
  ] as const)('%s of «%s» is not a value of its scale', (vital, text) => {
    expect(vitalProblem(vital, text)).toBe('scale');
  });

  it('keeps a value with exactly the places of its vital', () => {
    expect(canonicalVital('temperature', '37')).toBe('37.0');
    expect(canonicalVital('weight', '70.5')).toBe('70.5');
    expect(canonicalVital('pulse', '71')).toBe('71');
  });
});

describe('the marks', () => {
  it('count both bounds as normal', () => {
    const range = { low: '36.0', high: '37.4' };
    expect(['35.9', '36.0', '37.4', '37.5'].map((v) => markOf(v, range))).toEqual([
      'low',
      'normal',
      'normal',
      'high',
    ]);
  });

  it('are «غير مصنّف» without a range', () => {
    expect(markOf('37.0', null)).toBe('unclassified');
  });
});

describe('BMI v1 (criterion 44)', () => {
  it.each([
    ['64.0', '160', '25.0'],
    ['70', '175', '22.9'],
    ['70.5', '175', '23.0'],
    ['3.4', '50', '13.6'],
    // 24.95 exactly: half rounds up.
    ['99.8', '200', '25.0'],
    ['0.3', '250', '0.0'],
    ['400', '20', '10000.0'],
  ])('%s kg and %s cm: %s', (weight, height, bmi) => {
    expect(BMI_FORMULA_VERSION).toBe(1);
    expect(bmiOf(weight, height)).toBe(bmi);
  });

  it.each([
    ['18.4', 'underweight'],
    ['18.5', 'normal'],
    ['24.9', 'normal'],
    ['25.0', 'overweight'],
    ['29.9', 'overweight'],
    ['30.0', 'obese'],
  ])('%s of an adult: %s', (bmi, category) => {
    expect(bmiCategory(bmi, 'adult')).toBe(category);
  });

  it('is never classified under 18', () => {
    expect(bmiCategory('30.0', 'child')).toBeNull();
    expect(bmiCategory('30.0', 'infant')).toBeNull();
    expect(VITAL_BANDS.map((band) => isClassified('bmi', band))).toEqual([false, false, true]);
    expect(isClassified('pulse', 'infant')).toBe(true);
  });
});

describe('the platform’s published ranges (criterion 9, OD-233)', () => {
  /** Each published version's content hash; a published one never changes. */
  const FROZEN: Readonly<Record<string, string>> = {
    '2026.1': 'c62a1dbe187268f6dc3878008e3ec081eca7aab1c4884bbd67f25f62eb162f3e',
  };
  const hashOf = (value: unknown) =>
    createHash('sha256').update(JSON.stringify(value)).digest('hex');

  it('are frozen by version', () => {
    expect(
      Object.fromEntries(PUBLISHED_VITAL_RANGES.map((s) => [s.version, hashOf(s.ranges)])),
    ).toEqual(FROZEN);
  });

  it('hold ordered bounds inside the plausible limits, and nothing for a child in the first', () => {
    const first = PUBLISHED_VITAL_RANGES[0]?.ranges;
    expect([first?.infant, first?.child]).toEqual([{}, {}]);
    for (const { ranges } of PUBLISHED_VITAL_RANGES) {
      for (const band of VITAL_BANDS) {
        for (const vital of RANGED_VITALS) {
          const range = ranges[band][vital];
          if (!range) continue;
          expect(isClassified(vital, band)).toBe(true);
          expect([vitalProblem(vital, range.low), vitalProblem(vital, range.high)]).toEqual([
            null,
            null,
          ]);
          expect(markOf(range.low, range)).toBe('normal');
          expect(canonicalVital(vital, range.high)).toBe(range.high);
        }
      }
    }
  });

  it('cover every measured vital but weight and height', () => {
    expect([...VITALS.filter((v) => v !== 'weight' && v !== 'height'), 'bmi']).toEqual([
      ...RANGED_VITALS,
    ]);
  });
});
