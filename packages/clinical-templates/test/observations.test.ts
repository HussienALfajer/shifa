// Spec A-07 criterion 19, CLN-31 (slice A-07-07): the definitions a signed visit's vitals are
// extracted by. A published version is frozen by its content hash.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { OBSERVATIONS_2026_1, observationsOf } from '../src/index.ts';

const FROZEN = 'd2c9afb6ceec801eca274db870dc6f43f4a7cf8e4587d689634e5a70ae881568';

const NONE = {
  systolic: null,
  diastolic: null,
  pulse: null,
  temperature: null,
  weight: null,
  height: null,
  spo2: null,
  bmi: null,
};

describe('the observation definitions', () => {
  it('never change once published', () => {
    const hash = createHash('sha256').update(JSON.stringify(OBSERVATIONS_2026_1)).digest('hex');
    expect(hash).toBe(FROZEN);
  });

  it('are LOINC codes, one each', () => {
    const codes = Object.values(OBSERVATIONS_2026_1.items).map((i) => i.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(isLoinc(code), code).toBe(true);
  });
});

/** LOINC's own check digit (Mod 10), so a mistyped code fails. */
function isLoinc(code: string): boolean {
  const [digits = '', check] = code.split('-');
  const sum = [...digits.matchAll(/\d/g)]
    .map(Number)
    .reverse()
    .reduce((total, digit, i) => {
      const n = i % 2 === 0 ? digit * 2 : digit;
      return total + (n > 9 ? n - 9 : n);
    }, 0);
  return String((10 - (sum % 10)) % 10) === check;
}

describe('a set of vitals', () => {
  it('gives one value for each that was taken, with its mark', () => {
    const set = { ...NONE, systolic: '150', weight: '80.5', bmi: '26.3' };
    const found = observationsOf(set, { systolic: 'high', bmi: 'high' });
    expect(found).toEqual([
      {
        observed: 'systolic',
        code: '8480-6',
        unit: 'mm[Hg]',
        definitionVersion: '2026.1',
        value: '150',
        mark: 'high',
      },
      {
        observed: 'weight',
        code: '29463-7',
        unit: 'kg',
        definitionVersion: '2026.1',
        value: '80.5',
        mark: null,
      },
      {
        observed: 'bmi',
        code: '39156-5',
        unit: 'kg/m2',
        definitionVersion: '2026.1',
        value: '26.3',
        mark: 'high',
      },
    ]);
    expect(observationsOf(NONE, {})).toEqual([]);
  });
});
