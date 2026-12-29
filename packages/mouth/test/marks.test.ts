// What each record looks like on its tooth; the same for both drawings.
import { ITEMS, mouthOf, type ToothEvent } from '@shifa/dental-chart';
import { describe, expect, it } from 'vitest';
import {
  dotOf,
  hasSign,
  marksOf,
  NO_MARKS,
  openGap,
  shownOn,
  signsOf,
  toneOf,
} from '../src/marks.ts';
import { hasPicture } from '../src/picture.tsx';
import { crowdedOf } from '../src/solid/crowded.ts';
import { besideNumber } from '../src/solid/places.ts';
import { adult, child, mixed, rec } from './build.ts';

const on = (...records: ReturnType<typeof rec>[]) => marksOf(adult, records)[16] ?? NO_MARKS;

describe('marksOf', () => {
  it('has every tooth that stands and no other', () => {
    expect(Object.keys(marksOf(adult, []))).toHaveLength(32);
    expect(Object.keys(marksOf(child, []))).toHaveLength(20);
    const teeth = Object.keys(marksOf(mixed, [])).map(Number);
    expect(teeth).toContain(55);
    expect(teeth).not.toContain(15);
  });

  it.each([
    [rec(16, 'caries', 'finding', ['O', 'D']), { caries: ['O', 'D'] }],
    [rec(16, 'filling', 'done_here', ['M']), { fill: ['M'] }],
    [rec(16, 'filling', 'planned', ['O']), { planFill: ['O'] }],
    [rec(16, 'veneer'), { fill: ['B'] }],
    [rec(16, 'veneer', 'planned'), { planFill: ['B'] }],
    [rec(16, 'crown', 'elsewhere'), { crown: true }],
    [rec(16, 'steel_crown', 'planned'), { crownPlan: true }],
    [rec(16, 'root_canal'), { canal: true }],
    [rec(16, 'root_canal', 'planned'), { canalPlan: true }],
    [rec(16, 'implant'), { implant: true }],
    [rec(16, 'implant', 'planned'), { implantPlan: true }],
    [rec(16, 'missing', 'finding'), { gone: 'missing' }],
    [rec(16, 'extracted'), { gone: 'extracted' }],
    [rec(16, 'extracted', 'planned'), { out: true }],
    [rec(16, 'bridge', 'existing', [], 'abutment'), { crown: true, bridge: 'existing' }],
    [
      rec(16, 'bridge', 'planned', [], 'pontic'),
      { crownPlan: true, bridge: 'planned', pontic: true },
    ],
    [
      rec(16, 'bridge', 'existing', [], 'cantilever'),
      { crown: true, bridge: 'existing', pontic: true },
    ],
  ])('paints %j', (record, marks) => {
    expect(on(record)).toEqual({ ...NO_MARKS, ...marks });
  });

  it('keeps what several records say, each surface once', () => {
    const m = on(
      rec(16, 'caries', 'finding', ['O']),
      rec(16, 'caries', 'finding', ['O', 'M']),
      rec(16, 'filling', 'existing', ['O']),
      rec(16, 'crown', 'planned'),
    );
    expect(m).toMatchObject({ caries: ['O', 'M'], fill: ['O'], crownPlan: true, crown: false });
  });

  it('draws neither what ended nor an extra tooth nor an area', () => {
    const ended = { ...rec(16, 'crown'), ended: { how: 'wrong' } };
    const extra = { ...rec(16, 'crown'), beside: true };
    expect(on(ended, extra, rec(null, 'denture'))).toEqual(NO_MARKS);
  });

  it('lets an implant stand where the tooth is gone', () => {
    const m = on(rec(16, 'extracted'), rec(16, 'implant'));
    expect(m).toMatchObject({ implant: true, gone: null });
    expect(openGap(m)).toBe(false);
  });
});

describe('signs', () => {
  it('gives every item a paint or a sign, but for what is recorded on areas', () => {
    const areas = ['denture', 'scaling'];
    for (const item of ITEMS)
      expect(hasPicture(item) || hasSign(item), item).toBe(!areas.includes(item));
  });

  it('says each sign once, planned apart, and the note last', () => {
    const records = [
      rec(16, 'fracture', 'finding'),
      rec(16, 'fracture', 'finding'),
      rec(16, 'sealant', 'planned'),
      rec(16, 'crown'),
    ];
    expect(signsOf(adult, records, [16, 11])).toEqual({
      16: [
        { sign: 'fracture', planned: false },
        { sign: 'sealant', planned: true },
        { sign: 'note', planned: false },
      ],
      11: [{ sign: 'note', planned: false }],
    });
  });
});

describe('the legend and the dots', () => {
  it('shows the tones and signs that are on the mouth, and only those', () => {
    const records = [
      rec(16, 'caries', 'finding', ['O']),
      rec(26, 'extracted', 'planned'),
      rec(36, 'crown', 'planned'),
      rec(46, 'watch', 'finding'),
    ];
    expect(shownOn(marksOf(adult, records), signsOf(adult, records, [11]))).toEqual({
      tones: ['caries', 'planned', 'out'],
      signs: ['watch', 'note'],
    });
    expect(shownOn(marksOf(adult, []), {})).toEqual({ tones: [], signs: [] });
  });

  it('gives a record its tone, or none where a sign says it', () => {
    expect(toneOf({ item: 'filling', status: 'existing' })).toBe('fill');
    expect(toneOf({ item: 'filling', status: 'planned' })).toBe('planned');
    expect(toneOf({ item: 'extracted', status: 'planned' })).toBe('out');
    expect(toneOf({ item: 'mobility', status: 'finding' })).toBeNull();
  });

  it('puts a dot where the solid mouth does not show it from above', () => {
    const m = on(
      rec(16, 'caries', 'finding', ['M']),
      rec(16, 'filling', 'existing', ['B', 'O']),
      rec(16, 'filling', 'planned', ['D']),
    );
    expect(['M', 'O', 'D', 'B', 'L'].map((s) => dotOf(m, s as 'M'))).toEqual([
      'caries',
      null,
      'planned',
      'fill',
      null,
    ]);
    expect(dotOf(on(rec(16, 'missing', 'finding')), 'O')).toBe('missing');
    const planned = [
      rec(16, 'missing', 'finding'),
      rec(16, 'bridge', 'planned', [], 'pontic'),
      rec(16, 'implant', 'planned'),
    ];
    expect(dotOf(on(...planned), 'O')).toBe('implantPlan');
  });
});

describe('the signs of a tooth', () => {
  it('go beside its number where the next one stands close below', () => {
    const at = { x: 300, y: 200 };
    const next = (x: number, y: number) => besideNumber(at, [at, { x, y }], 700);
    expect(next(320, 235)).toBeGreaterThan(2);
    expect(next(320, 245)).toBe(0);
    expect(next(340, 235)).toBe(0);
    // Two signs where one fits stand one over the other, and never on the next number.
    expect([crowdedOf(1, 1), crowdedOf(2, 1), crowdedOf(2, 0)]).toEqual([
      'row',
      'column',
      undefined,
    ]);
    // Room for one at the sheet's edge, then for none.
    expect(besideNumber({ x: 40, y: 200 }, [{ x: 40, y: 235 }], 700)).toBe(1);
    expect(besideNumber({ x: 20, y: 200 }, [{ x: 20, y: 235 }], 700)).toBe(0);
  });
});

describe('the records of a chart', () => {
  it('are taken as the chart keeps them', () => {
    const crown: ToothEvent = {
      id: 'e1',
      commandId: 'c1',
      command: 'add',
      visitId: 'v1',
      recordId: 'r1',
      version: 1,
      day: '2026-12-28',
      tooth: 16,
      beside: false,
      area: null,
      subject: 'tooth',
      kind: 'added',
      values: {
        item: 'crown',
        status: 'existing',
        surfaces: [],
        detail: null,
        detailText: null,
        reason: null,
        reasonText: null,
        referred: false,
        groupId: null,
        role: null,
        doneOn: null,
      },
    };
    const { teeth, records } = mouthOf([crown], 40);
    expect(marksOf(teeth, records)[16]?.crown).toBe(true);
    const extra = mouthOf([{ ...crown, beside: true }], 40);
    expect(marksOf(teeth, extra.records)[16]?.crown).toBe(false);
  });
});
