// The still mouth of the patient's app and of the clinic's preview (OD-335, slice B-01-08): what is laid
// over the picture of a jaw. packages/shifa_ui/test/mouth_test.dart holds the same rules in Dart.
import { readFileSync } from 'node:fs';
import { archOf, startingTeeth } from '@shifa/dental-chart';
import { describe, expect, it } from 'vitest';
import { type Marks, NO_MARKS } from '../src/marks.ts';
import { badgesOf, cutsOf, type DrawnTooth, inJaw, stillOf } from '../src/still/draw.ts';
import { packed, unpacked } from '../src/still/pack.ts';

const jaw = (name: string) => {
  const file = readFileSync(new URL(`../../shifa_ui/assets/mouth/${name}.bin`, import.meta.url));
  return unpacked(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
};
const tooth = (
  n: number,
  marks: Partial<Marks> = {},
  more: Partial<DrawnTooth> = {},
): DrawnTooth => ({
  tooth: n,
  beside: false,
  dot: null,
  has: [],
  plan: [],
  kinds: { plan: 'plan' },
  marks: { ...NO_MARKS, ...marks },
  ...more,
});
const LOWER = archOf(startingTeeth('permanent'), false);
const lower = jaw('permanent-lower');
/** The names of the pictures that are laid, in their order. */
const laid = (told: readonly DrawnTooth[], teeth = LOWER) => {
  const names = new Map(
    [...lower.teeth].flatMap(([n, t]) =>
      Object.entries(t.parts).map(([name, { bytes }]) => [
        bytes.byteOffset,
        `${String(n)} ${name}`,
      ]),
    ),
  );
  const all = teeth.map((n) => told.find((t) => t.tooth === n) ?? tooth(n));
  return cutsOf(lower, all).map(({ cut }) => names.get(cut.bytes.byteOffset));
};

describe('the picture of a jaw', () => {
  it('is read as it was written', () => {
    const again = unpacked(packed(lower).buffer);
    expect([...again.teeth.keys()]).toEqual([...lower.teeth.keys()]);
    expect(again.base.at).toEqual(lower.base.at);
    expect(again.teeth.get(46)?.parts['crown']?.bytes).toEqual(
      lower.teeth.get(46)?.parts['crown']?.bytes,
    );
  });

  it('shows a gap by what stands beside it', () => {
    expect(laid([tooth(46, { gone: 'missing' })])).toEqual(['46 gone00']);
    expect(laid([tooth(46, { gone: 'missing' }), tooth(45, { gone: 'extracted' })])).toEqual([
      '46 gone01',
      '45 gone10',
    ]);
  });

  it('fills a gap with an implant or a bridge, and not with what is planned', () => {
    expect(laid([tooth(46, { gone: 'missing', implant: true })])).toEqual([
      '46 gone00',
      '46 implant',
    ]);
    expect(laid([tooth(46, { gone: 'missing', bridge: 'existing', pontic: true })])).toEqual([
      '46 crown',
    ]);
    expect(laid([tooth(46, { gone: 'missing', bridge: 'planned', pontic: true })])).toEqual([
      '46 gone00',
    ]);
    expect(laid([tooth(46, { crownPlan: true, canalPlan: true, planFill: ['O'] })])).toEqual([]);
  });

  it('puts a milk tooth in the place of the one that follows it, with its own paint', () => {
    const teeth = LOWER.map((n) => (n === 45 ? 85 : n));
    expect(laid([tooth(85, { caries: ['O'], fill: ['D'], out: true })], teeth)).toEqual([
      '85 instead00',
      '85 fillD',
      '85 decayO',
      '85 out',
    ]);
  });
});

describe('the badges', () => {
  const at46 = lower.teeth.get(46);
  const kinds = (t: DrawnTooth) => (at46 ? badgesOf(t, at46) : []).map((b) => b.kind);
  it.each([
    [tooth(46), []],
    [tooth(46, {}, { has: ['x'] }), ['has']],
    [tooth(46, { crown: true }, { has: ['x'] }), []],
    [tooth(46, { gone: 'missing' }, { has: ['x'] }), ['gone']],
    [tooth(46, { gone: 'missing', implant: true }, { has: ['x'] }), []],
    [tooth(46, { gone: 'missing', implantPlan: true }, { plan: ['x'] }), ['gone', 'plan']],
    [tooth(46, { caries: ['O'] }), []],
    [tooth(46, { caries: ['V'] }), ['found']],
    [tooth(46, { caries: ['O'], crownPlan: true }, { plan: ['x'] }), ['plan']],
    // A treatment without a shape of its own, and an extraction, which is crossed out.
    [tooth(46, {}, { plan: ['x'] }), ['plan']],
    [tooth(46, { out: true, implantPlan: true }, { plan: ['x'], kinds: { plan: 'out' } }), []],
    [tooth(46, { out: true }, { dot: 'watch' }), ['watch']],
    [tooth(46, { bridge: 'planned' }, { dot: 'found', plan: ['x'] }), ['plan', 'found']],
  ])('%#', (t, expected) => {
    expect(kinds(t)).toEqual(expected);
  });
});

it('chooses the picture by the last molars, and leaves an extra tooth out', () => {
  const of = (...n: number[]) => stillOf(n.map((one) => tooth(one)));
  expect(of(18, 11, 55)).toBe('permanent');
  expect(of(17, 55)).toBe('mixed');
  expect(of(16, 55)).toBe('mixed');
  expect(of(55, 51)).toBe('primary');
  expect(inJaw([tooth(11), tooth(11, {}, { beside: true }), tooth(41)], true)).toHaveLength(1);
});
