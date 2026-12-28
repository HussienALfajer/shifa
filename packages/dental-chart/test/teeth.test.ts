// Which teeth stand (spec B-01a criteria 5, 6, 7).
import { describe, expect, it } from 'vitest';
import {
  archOf,
  dentitionOf,
  isTooth,
  MILK_TEETH,
  mouthOf,
  PERMANENT_TEETH,
  sharesPlace,
  spanOf,
  startingTeeth,
  teethIn,
} from '../src/index.ts';
import { Chart } from './chart.ts';

describe('the numbers', () => {
  it('are 32 permanent and 20 milk teeth', () => {
    expect([PERMANENT_TEETH.length, MILK_TEETH.length]).toEqual([32, 20]);
    expect([11, 48, 51, 85].every(isTooth)).toBe(true);
    expect([0, 10, 19, 49, 56, 86, 91].some(isTooth)).toBe(false);
  });
  it.each([
    [55, 15],
    [15, 55],
    [81, 41],
    [16, null],
    [48, null],
  ])('%i shares its place with %s', (n, other) => {
    expect(sharesPlace(n)).toBe(other);
  });
});

describe('the dentition by age', () => {
  it.each([
    [0, 'primary'],
    [5, 'primary'],
    [6, 'mixed'],
    [12, 'mixed'],
    [13, 'permanent'],
    [70, 'permanent'],
    [null, 'permanent'],
  ])('%s years: %s', (age, dentition) => {
    expect(dentitionOf(age)).toBe(dentition);
    expect(new Chart(age).mouth.teeth.dentition).toBe(dentition);
  });
  it('draws the arches from the patient’s right to left', () => {
    expect(archOf(startingTeeth('permanent'), true)).toEqual([
      18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
    ]);
    expect(archOf(startingTeeth('primary'), false)).toEqual([
      85, 84, 83, 82, 81, 71, 72, 73, 74, 75,
    ]);
    expect(archOf(startingTeeth('mixed'), true)).toEqual([
      17, 16, 55, 54, 53, 12, 11, 21, 22, 63, 64, 65, 26, 27,
    ]);
  });
  it('knows an unbroken span', () => {
    const adult = startingTeeth('permanent');
    expect(spanOf(adult, [21, 12, 11])).toEqual([12, 11, 21]);
    expect(spanOf(adult, [14, 16])).toBeNull();
    expect(spanOf(adult, [16, 46])).toBeNull();
    expect(spanOf(adult, [16, 16])).toBeNull();
    expect(spanOf(adult, [55, 54])).toBeNull();
  });
});

describe('the dentist’s word on the teeth', () => {
  const said = (c: Chart, dentition: 'primary' | 'mixed' | 'permanent', milkTeeth: number[]) =>
    ({ kind: 'dentition', recordId: c.id('teeth'), teeth: { dentition, milkTeeth } }) as const;

  it('stays, also when the age says otherwise', () => {
    const c = new Chart(13);
    c.go(said(c, 'permanent', [85]));
    expect(teethIn(c.mouth.teeth)).toContain(85);
    expect(teethIn(c.mouth.teeth)).not.toContain(45);
    expect(c.why(said(c, 'permanent', [85]))).toBe('already_recorded');
  });
  it('lets a milk tooth go: its findings stay with it, its plans end', () => {
    const c = new Chart(9);
    c.caries(85, ['O']).plan(85, 'filling', { surfaces: ['O'] });
    const without = MILK_TEETH.filter((n) => n % 10 >= 3 && n !== 85);
    expect(c.why(said(c, 'mixed', without))).toBe('would_end');
    c.go(said(c, 'mixed', without));
    expect(teethIn(c.mouth.teeth)).toContain(45);
    expect(c.lines(85)).toEqual(['caries O']);
    expect(c.record(85, 'filling').ended).toMatchObject({ how: 'replaced', on: '2026-12-28' });
    expect(c.why(c.adding(85, 'caries', { surfaces: ['M'] }))).toBe('not_for_dentition');
    const [teeth] = c.mouth.dentitions;
    c.go({ kind: 'undo', recordId: teeth?.id ?? '' });
    expect(c.lines(85)).toEqual(['caries O', 'planned filling O']);
    expect(teethIn(c.mouth.teeth)).toContain(85);
  });
  it('never leaves a recorded tooth without a place', () => {
    const c = new Chart(30).caries(18);
    expect(c.why(said(c, 'mixed', []))).toBe('recorded_tooth_lost');
    c.on('remove', 18, 'caries');
    expect(c.why(said(c, 'mixed', []))).toBeUndefined();
  });
  it('does not change a tooth in a bridge', () => {
    const c = new Chart(30).add(15, 'missing');
    c.go(
      c.bridging([
        [16, 'abutment'],
        [15, 'pontic'],
        [14, 'abutment'],
      ]),
    );
    expect(c.why(said(c, 'permanent', [55]))).toBe('tooth_in_bridge');
  });
});

describe('a birthday', () => {
  it('takes no recorded tooth away', () => {
    const c = new Chart(12).plan(85, 'filling', { surfaces: ['O'] });
    for (const age of [13, 40]) {
      const { teeth } = mouthOf(c.mouth.events, age);
      expect(teethIn(teeth)).toEqual(expect.arrayContaining([85, 48]));
      expect(teethIn(teeth)).not.toContain(75);
    }
  });
  it('nor does a corrected one hide a permanent tooth', () => {
    const c = new Chart(40).caries(16).caries(38);
    c.mouth = { ...c.mouth, age: 4 };
    c.caries(26);
    expect(teethIn(c.mouth.teeth)).toEqual(expect.arrayContaining([16, 26, 38]));
  });
});
