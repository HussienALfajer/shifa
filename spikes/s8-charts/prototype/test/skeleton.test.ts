import { describe, expect, it } from 'vitest';
import { unpack } from '../src/skeleton/body.ts';
import { boneFindings } from '../src/skeleton/example.ts';
import {
  begin,
  type Draft,
  isUnsaved,
  moveTo,
  otherSidePressed,
  reopen,
  sameSpot,
  save,
  whyNotSaved,
} from '../src/skeleton/model.ts';
import { plainPlace, told } from '../src/skeleton/patient.ts';
import { onBody, partsNear, REGIONS, region } from '../src/skeleton/regions.ts';
import { bonesOf, drawnSides, spotFor } from '../src/skeleton/solid.ts';
import { placeOf, whatOf } from '../src/skeleton/words.ts';

const swollen = (d: Draft): Draft => ({ ...d, signs: ['swelling'] });

describe('the places', () => {
  it('gives every place its own id and Arabic name', () => {
    expect(new Set(REGIONS.map((r) => r.id)).size).toBe(REGIONS.length);
    expect(new Set(REGIONS.map((r) => r.name)).size).toBe(REGIONS.length);
    for (const r of REGIONS) {
      expect(r.name.trim()).not.toBe('');
      expect(onBody(r).parent).toBeUndefined();
    }
  });

  it('finds every place on the solid skeleton, the patient right on its own side', () => {
    unpack();
    for (const r of REGIONS) {
      const sides = r.rule === 'paired' ? (['right', 'left'] as const) : (['midline'] as const);
      for (const side of sides) {
        const { at, reach } = spotFor(r.id, side);
        expect(at.toArray().every(Number.isFinite), r.id).toBe(true);
        expect(reach, r.id).toBeGreaterThan(0);
        if (side === 'right') expect(at.x, r.id).toBeLessThan(0);
        if (side === 'left') expect(at.x, r.id).toBeGreaterThan(0);
      }
    }
    expect(bonesOf('knee', 'right').length + bonesOf('radius', 'right').length).toBeGreaterThan(0);
  });

  it('has 24 vertebrae and a level under each', () => {
    expect(REGIONS.filter((r) => /^[CTL]\d+$/.test(r.id))).toHaveLength(24);
    expect(REGIONS.filter((r) => r.id.startsWith('level-')).length).toBeGreaterThanOrEqual(23);
    expect(region('level-L5-S1').name).toContain('S1');
  });
});

describe('a finding', () => {
  it('is never saved without a side, and the press on the drawing does not say it', () => {
    const draft = swollen(begin('knee', 'left'));
    expect(draft.side).toBeUndefined();
    expect(whyNotSaved(draft)).toBe('اختر الجهة أولًا');
    expect(save([], draft)).toEqual([]);
    expect(save([], { ...draft, side: 'left' })).toHaveLength(1);
  });

  it('knows the side only where there is one', () => {
    expect(begin('head', 'midline').side).toBe('midline');
    expect(begin('lumbar', 'midline').side).toBeUndefined();
  });

  it('needs a pain or a sign, an intensity, and the side of where the pain goes', () => {
    const base = { ...begin('knee', 'right'), side: 'right' as const };
    expect(whyNotSaved(base)).toBeDefined();
    const pain = { kind: 'ache', intensity: undefined, radiates: false, to: undefined } as const;
    expect(whyNotSaved({ ...base, pain })).toContain('شدة');
    expect(whyNotSaved({ ...base, pain: { ...pain, intensity: 0 } })).toBeUndefined();
    const going = { ...pain, intensity: 4, radiates: true };
    expect(whyNotSaved({ ...base, pain: going })).toBeDefined();
    const to = { region: 'leg', side: undefined };
    expect(whyNotSaved({ ...base, pain: { ...going, to } })).toBeDefined();
    expect(
      whyNotSaved({ ...base, pain: { ...going, to: { ...to, side: 'right' } } }),
    ).toBeUndefined();
  });

  it('keeps the side for a finer place of the same hand and asks again for another limb', () => {
    const hand = { ...begin('hand', 'right'), side: 'right' as const };
    expect(moveTo(hand, 'hand-4-pip').side).toBe('right');
    expect(moveTo(hand, 'knee').side).toBeUndefined();
  });

  it('does not carry a side between places that have nothing in common', () => {
    const at = (id: string) => ({ ...begin(id, 'right'), side: 'right' as const });
    expect(moveTo(at('knee'), 'elbow').side).toBeUndefined();
    expect(moveTo(at('neck'), 'lumbar').side).toBeUndefined();
    expect(moveTo(at('lumbar'), 'level-L4-L5').side).toBe('right');
    expect(moveTo(at('foot'), 'heel').side).toBe('right');
  });

  it('says when the side is not the one that was pressed, and not for a saved record opened again', () => {
    expect(otherSidePressed('knee', 'left', 'right')).toBe('right');
    expect(otherSidePressed('knee', 'both', 'right')).toBeUndefined();
    const again = reopen({ ...swollen(begin('knee', 'right')), id: 1, side: 'left' });
    expect(otherSidePressed('knee', again.side, again.pressed)).toBeUndefined();
  });

  it('offers by name what is too fine to press', () => {
    expect(partsNear('lumbar').map((r) => r.id)).toContain('level-L5-S1');
    expect(partsNear('foot-3-pip').map((r) => r.id)).toContain('foot-3-dip');
    expect(partsNear('ankle').map((r) => r.id)).toContain('heel');
    expect(partsNear('knee').map((r) => r.id)).toContain('patella');
    expect(partsNear('elbow').length).toBeLessThan(2);
  });

  it('is changed in place, and a new one gets the next number', () => {
    const all = boneFindings();
    const [first] = all;
    if (!first) throw new Error('no example');
    const changed = save(all, { ...first, signs: ['fracture'] });
    expect(changed).toHaveLength(all.length);
    expect(changed[0]?.signs).toEqual(['fracture']);
    const added = save(all, { ...swollen(begin('hip', 'left')), side: 'left' });
    expect(added.at(-1)?.id).toBe(4);
  });

  it('reads as words, with its side', () => {
    const [knee, back] = boneFindings();
    if (!knee || !back) throw new Error('no example');
    expect(placeOf(knee.region, knee.side)).toBe('الركبة، يسار');
    expect(whatOf(back)).toContain('5 من 10');
    expect(whatOf(back)).toContain('يمتد إلى');
    expect(drawnSides('knee', 'both')).toEqual(['right', 'left']);
  });

  it('is the same place only on the same side, and the pressed side counts until one is said', () => {
    const [knee] = boneFindings();
    if (!knee) throw new Error('no example');
    expect(sameSpot(knee, begin('knee', 'right'))).toBe(false);
    expect(sameSpot(knee, begin('knee', 'left'))).toBe(true);
    expect(sameSpot(knee, { ...begin('knee', 'right'), side: 'both' })).toBe(true);
    expect(sameSpot(knee, begin('patella', 'left'))).toBe(false);
  });

  it('is unsaved once something was said, or once a saved one was changed', () => {
    const all = boneFindings();
    const [knee] = all;
    if (!knee) throw new Error('no example');
    expect(isUnsaved(all, begin('hip', 'left'))).toBe(false);
    expect(isUnsaved(all, swollen(begin('hip', 'left')))).toBe(true);
    expect(isUnsaved(all, reopen(knee))).toBe(false);
    expect(isUnsaved(all, { ...reopen(knee), side: 'right' })).toBe(true);
  });

  it('is told to the patient in everyday words, with no more than was recorded', () => {
    const [knee, back, finger] = boneFindings();
    if (!knee || !back || !finger) throw new Error('no example');
    expect(plainPlace(knee.region, knee.side)).toBe('الركبة اليسرى');
    expect(plainPlace(finger.region, finger.side)).toBe('المفصل الأوسط في بنصر اليد اليمنى');
    expect(told(back)).toBe('تشعر هنا بألم ثقيل، وشدته 5 من 10. ويمتد إلى الساق اليمنى.');
    for (const r of REGIONS)
      expect(plainPlace(r.id, 'midline'), r.id).not.toMatch(/undefined|[A-Z]/);
  });

  it('stands a level at its disc, between its two vertebrae', () => {
    unpack();
    const y = (id: string) => spotFor(id, 'midline').at.y;
    expect(y('L1')).toBeGreaterThan(y('level-L1-L2'));
    expect(y('level-L4-L5')).toBeGreaterThan(y('level-L5-S1'));
    expect(y('level-L4-L5')).toBeLessThan(y('level-L3-L4'));
  });
});
