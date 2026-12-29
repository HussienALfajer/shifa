// Which treatments fit a planned record (spec B-02a criteria 1–3, 6) and Shifa's ready list.
import { DETAILS, ITEM_RULES, ITEMS } from '@shifa/dental-chart';
import { describe, expect, it } from 'vitest';
import {
  countOf,
  fitsRecords,
  kindOfTooth,
  needsNoRecord,
  type PlannedUnit,
  READY,
  readyTreatment,
} from '../src/index.ts';

const on = (
  item: PlannedUnit['values']['item'],
  tooth: number | null,
  detail: string | null = null,
  area: PlannedUnit['area'] = null,
): PlannedUnit => ({ tooth, area, values: { item, detail } });
const fitting = (...units: PlannedUnit[]) =>
  READY.filter((r) => fitsRecords(r, units)).map((r) => r.key);

describe('treatments that fit a record', () => {
  it.each([
    ['a molar root', [on('root_canal', 46)], ['root_molar', 'root_again']],
    ['a premolar root', [on('root_canal', 15)], ['root_premolar', 'root_again']],
    ['a front root', [on('root_canal', 11)], ['root_front', 'root_again']],
    ['a milk root', [on('root_canal', 75)], ['milk_root']],
    ['a zirconia crown', [on('crown', 46, 'zirconia')], ['crown_zirconia']],
    [
      'a crown of no said material',
      [on('crown', 46)],
      ['crown_zirconia', 'crown_porcelain_metal', 'crown_emax', 'crown_metal', 'crown_temporary'],
    ],
    [
      'a composite filling',
      [on('filling', 15, 'composite')],
      ['filling_one', 'filling_two', 'filling_large'],
    ],
    ['an amalgam filling', [on('filling', 46, 'amalgam')], ['filling_amalgam']],
    [
      'a wisdom tooth',
      [on('extracted', 48)],
      ['extraction', 'extraction_surgical', 'extraction_wisdom'],
    ],
    ['a front tooth to extract', [on('extracted', 11)], ['extraction', 'extraction_surgical']],
    ['a milk tooth to extract', [on('extracted', 55)], ['milk_extraction']],
    [
      'a zirconia bridge',
      [35, 36, 37].map((n) => on('bridge', n, 'zirconia')),
      ['bridge_zirconia'],
    ],
    ['a full denture', [on('denture', null, 'full', 'upper')], ['denture_full']],
    ['scaling of the mouth', [on('scaling', null, null, 'mouth')], ['scaling', 'scaling_deep']],
    ['scaling of a quarter', [on('scaling', null, null, 'q2')], ['scaling_deep']],
    ['a veneer of a molar: none', [on('veneer', 16, 'porcelain')], []],
    ['no record', [], []],
  ])('%s', (_, units, keys) => {
    expect(fitting(...units)).toEqual(keys);
  });

  it('asks every unit of a bridge for its tooth', () => {
    const front = {
      fits: [{ item: 'bridge' as const, details: [] }],
      teeth: ['front' as const],
      per: 'unit' as const,
    };
    expect(fitsRecords(front, [on('bridge', 12), on('bridge', 11)])).toBe(true);
    expect(fitsRecords(front, [on('bridge', 13), on('bridge', 14)])).toBe(false);
  });

  it('counts by what the treatment is counted by', () => {
    const bridge = [35, 36, 37].map((n) => on('bridge', n));
    expect(countOf('unit', bridge)).toBe(3);
    expect(countOf('tooth', [on('crown', 16)])).toBe(1);
    expect(countOf('quadrant', [on('scaling', null, null, 'mouth')])).toBe(4);
    expect(countOf('quadrant', [on('scaling', null, null, 'upper')])).toBe(2);
    expect(countOf('quadrant', [on('crown', 16)])).toBe(0);
    expect(countOf('arch', [on('denture', null, 'full', 'mouth')])).toBe(2);
    expect(countOf('arch', [on('denture', null, 'full', 'lower')])).toBe(1);
    expect(countOf('arch', [on('scaling', null, null, 'q1')])).toBe(0);
    expect(countOf('mouth', [on('scaling', null, null, 'q1')])).toBe(0);
    expect(countOf('visit', [on('crown', 16)])).toBe(1);
    expect(countOf('tooth', [on('scaling', null, null, 'mouth')])).toBe(0);
    expect(countOf('tooth', [])).toBe(0);
  });

  it('names the kind of a tooth', () => {
    expect([11, 23, 14, 45, 16, 38, 55, 71].map(kindOfTooth)).toEqual([
      'front',
      'front',
      'premolar',
      'premolar',
      'molar',
      'molar',
      'milk',
      'milk',
    ]);
  });
});

describe('the ready list', () => {
  it('has about 50 treatments, each named once and priced nowhere', () => {
    expect(READY.length).toBeGreaterThanOrEqual(45);
    expect(READY.length).toBeLessThanOrEqual(60);
    expect(new Set(READY.map((r) => r.key)).size).toBe(READY.length);
    expect(new Set(READY.map((r) => r.name)).size).toBe(READY.length);
    for (const r of READY) {
      expect(r).not.toHaveProperty('price');
      expect(r.name.length).toBeLessThanOrEqual(60);
      expect(r.plain.length).toBeLessThanOrEqual(120);
      expect(r.minutes % 5).toBe(0);
    }
    expect(readyTreatment('crown_zirconia')?.nameEn).toBe('Zirconia crown');
    expect(readyTreatment('nothing')).toBeUndefined();
  });

  it('names only materials its item has, and every one that is not on the chart can be added', () => {
    for (const r of READY) {
      for (const { item, details } of r.fits) {
        expect(ITEM_RULES[item].details ?? []).toEqual(expect.arrayContaining([...details]));
      }
      if (r.fits.length === 0) expect(needsNoRecord(r)).toBe(true);
    }
  });

  it('has a treatment for whatever can be planned, of every material', () => {
    const treatable = ITEMS.filter((i) => ITEM_RULES[i].found !== true);
    for (const item of treatable) {
      for (const detail of [
        null,
        ...DETAILS.filter((d) => ITEM_RULES[item].details?.includes(d)),
      ]) {
        const { on: where } = ITEM_RULES[item];
        const unit = where === 'area' ? on(item, null, detail, 'upper') : on(item, 13, detail);
        const milk = on(item, 73, detail);
        expect([...fitting(unit), ...fitting(milk)], `${item} ${String(detail)}`).not.toEqual([]);
      }
    }
  });
});
