import { describe, expect, it } from 'vitest';
import { PERMANENT, PRIMARY, SURFACES, toothArt } from '../src/art/tooth.ts';
import {
  addBridge,
  addSurfaces,
  allTeeth,
  archTeeth,
  clearTooth,
  emptyChart,
  entries,
  has,
  proposeUnits,
  pushedAside,
  record,
  removeBridge,
  sideEffect,
  spanOf,
  swapMilk,
  toggleSurfaces,
  toggleWhole,
  whyNoBridge,
  whyNot,
} from '../src/dental/model.ts';
import { adultMouth, lastExam, openExam } from '../src/examples.ts';
import {
  attachmentLoss,
  erase,
  keyOf,
  nextEmpty,
  path,
  put,
  step,
  summary,
  worse,
} from '../src/perio/model.ts';
import { surfaceName, toothName } from '../src/words.ts';

const mouth = emptyChart('permanent');

describe('the drawings', () => {
  it('draws 32 permanent and 20 milk teeth, each with five surfaces and its own name', () => {
    const teeth = [...PERMANENT, ...PRIMARY];
    expect(teeth).toHaveLength(52);
    expect(new Set(teeth.map(toothName)).size).toBe(52);
    for (const n of teeth) {
      const art = toothArt(n);
      for (const s of SURFACES) {
        expect(art.surfaces[s], `${String(n)} ${s}`).toMatch(/^M[\d.\s,-]+C?/u);
        expect(art.surfaces[s]).not.toContain('NaN');
      }
    }
  });

  it('puts the mesial side towards the midline on both sides of the mouth', () => {
    for (const n of [16, 46, 55, 85]) expect(toothArt(n).sides.M[0]).toBeGreaterThan(0);
    for (const n of [26, 36, 65, 75]) expect(toothArt(n).sides.M[0]).toBeLessThan(0);
  });

  it('names the tongue side palatal above and lingual below', () => {
    expect(surfaceName(16, 'L')).toBe('الحنكي');
    expect(surfaceName(46, 'L')).toBe('اللساني');
  });
});

describe('the dental chart', () => {
  it('lays an arch from the patient’s right to left', () => {
    expect(archTeeth(mouth, true)).toEqual([
      18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
    ]);
    expect(allTeeth(emptyChart('primary'))).toHaveLength(20);
  });

  it('keeps what exists when a treatment is planned on the same surface (DEN-04)', () => {
    let c = toggleSurfaces(mouth, 14, 'existing', ['D'], 'caries');
    c = toggleSurfaces(c, 14, 'planned', ['D', 'O'], 'filling');
    expect(record(c, 14).existing.surfaces).toEqual({ D: ['caries'] });
    expect(entries(record(c, 14)).map((e) => [e.layer, e.item, e.surfaces.length])).toEqual([
      ['existing', 'caries', 1],
      ['planned', 'filling', 2],
    ]);
  });

  it('records new caries beside an old filling on the same surface', () => {
    let c = toggleSurfaces(mouth, 36, 'existing', ['O'], 'filling');
    c = toggleSurfaces(c, 36, 'existing', ['O', 'M'], 'caries');
    expect(record(c, 36).existing.surfaces).toEqual({ O: ['filling', 'caries'], M: ['caries'] });
  });

  it('brings back what a mistaken press pushed aside', () => {
    const filled = toggleSurfaces(mouth, 16, 'existing', ['M', 'O'], 'filling');
    const gone = toggleWhole(filled, 16, 'existing', 'missing');
    expect(sideEffect(filled, gone, [16])).toBe('lost');
    const back = toggleWhole(gone, 16, 'existing', 'missing');
    expect(sideEffect(gone, back, [16])).toBe('restored');
    expect(record(back, 16)).toEqual(record(filled, 16));

    const planned = toggleWhole(filled, 16, 'planned', 'crown');
    let out = toggleWhole(planned, 16, 'planned', 'extracted');
    out = toggleSurfaces(out, 16, 'existing', ['D'], 'caries');
    out = toggleWhole(out, 16, 'planned', 'extracted');
    expect(has(record(out, 16).planned, 'crown')).toBe(true);
    expect(record(out, 16).existing.surfaces.D).toEqual(['caries']);
  });

  it('takes a mark off with a second press and leaves no trace of a healthy tooth', () => {
    const c = toggleSurfaces(mouth, 14, 'existing', ['D'], 'caries');
    expect(toggleSurfaces(c, 14, 'existing', ['D'], 'caries').teeth).toEqual({});
    expect(clearTooth(c, 14).teeth).toEqual({});
  });

  it('records on several surfaces at once, and a second press takes nothing away', () => {
    const one = addSurfaces(emptyChart('permanent'), 16, 'existing', ['O'], 'filling');
    const three = addSurfaces(one, 16, 'existing', ['M', 'O', 'D'], 'filling');
    const goal = toggleSurfaces(
      emptyChart('permanent'),
      16,
      'existing',
      ['M', 'O', 'D'],
      'filling',
    );
    expect(three).toEqual(goal);
    expect(addSurfaces(three, 16, 'existing', ['O'], 'filling')).toBe(three);
  });

  it('tells beforehand what a record on the whole tooth would take away', () => {
    const rotten = addSurfaces(emptyChart('permanent'), 46, 'existing', ['O'], 'caries');
    expect(pushedAside(rotten, 46, 'existing', 'extracted').map((e) => e.item)).toEqual(['caries']);
    expect(pushedAside(rotten, 46, 'existing', 'crown')).toEqual([]);
    expect(pushedAside(rotten, 36, 'existing', 'extracted')).toEqual([]);
    const planned = toggleWhole(emptyChart('permanent'), 48, 'planned', 'extracted');
    expect(pushedAside(planned, 48, 'existing', 'extracted')).toEqual([]);
    const both = addSurfaces(planned, 48, 'existing', ['O'], 'caries');
    expect(pushedAside(both, 48, 'existing', 'extracted').map((e) => e.key)).toEqual([
      'existing-caries',
    ]);
  });

  it('refuses what cannot be, and says why', () => {
    const c = toggleWhole(mouth, 36, 'existing', 'missing');
    expect(whyNot(c, 36, 'existing', 'caries')).toBeDefined();
    expect(toggleSurfaces(c, 36, 'existing', ['O'], 'caries')).toBe(c);
    expect(whyNot(mouth, 36, 'planned', 'implant')).toBeDefined();
    expect(whyNot(c, 36, 'planned', 'implant')).toBeUndefined();
    expect(whyNot(emptyChart('primary'), 75, 'existing', 'implant')).toBeDefined();
  });

  it('builds a bridge over a gap, holds its abutments, and removes it whole', () => {
    const c = toggleWhole(mouth, 45, 'existing', 'missing');
    const span = spanOf(c, [44, 46, 45]) ?? [];
    expect(span).toEqual([46, 45, 44]);
    const units = proposeUnits(c, span);
    expect(units.map((u) => u.role)).toEqual(['abutment', 'pontic', 'abutment']);
    expect(whyNoBridge(mouth, 'planned', proposeUnits(mouth, span))).toBeDefined();
    const built = addBridge(c, 'planned', units);
    expect(built.bridges).toHaveLength(1);
    expect(whyNot(built, 46, 'existing', 'missing')).toBeDefined();
    expect(whyNot(built, 45, 'existing', 'missing')).toBeDefined();
    expect(has(record(clearTooth(built, 45), 45).existing, 'missing')).toBe(true);
    expect(removeBridge(built, built.bridges[0]?.id ?? -1).bridges).toEqual([]);
    expect(spanOf(c, [44, 46])).toBeUndefined();
    expect(spanOf(c, [11, 41])).toBeUndefined();
  });

  it('lets a failing abutment be planned out, and a planned gap be extracted', () => {
    const units = [
      { n: 46, role: 'abutment' },
      { n: 45, role: 'pontic' },
      { n: 44, role: 'abutment' },
    ] as const;
    const old = addBridge(toggleWhole(mouth, 45, 'existing', 'missing'), 'existing', units);
    expect(whyNot(old, 46, 'planned', 'extracted')).toBeUndefined();
    expect(whyNot(old, 46, 'existing', 'extracted')).toBeDefined();

    const plan = addBridge(toggleWhole(mouth, 45, 'planned', 'extracted'), 'planned', units);
    expect(plan.bridges).toHaveLength(1);
    expect(whyNot(plan, 45, 'planned', 'extracted')).toBeDefined();
    const done = toggleWhole(plan, 45, 'existing', 'extracted');
    expect(has(record(done, 45).existing, 'extracted')).toBe(true);
    expect(sideEffect(plan, done, [45])).toBeUndefined();
    expect(whyNot(done, 45, 'existing', 'extracted')).toBeDefined();
    expect(whyNot(plan, 44, 'planned', 'extracted')).toBeDefined();
  });

  it('swaps a milk tooth for the permanent one in its place and back', () => {
    const child = emptyChart('mixed');
    const through = swapMilk(child, 85);
    expect(allTeeth(through)).toContain(45);
    expect(allTeeth(through)).not.toContain(85);
    expect(allTeeth(swapMilk(through, 45))).toContain(85);
    expect(swapMilk(child, 46)).toBe(child);
  });

  it('does not keep the crown of a planned implant that is taken back', () => {
    let c = toggleWhole(mouth, 44, 'existing', 'missing');
    c = toggleWhole(c, 44, 'planned', 'implant');
    c = toggleWhole(c, 44, 'planned', 'crown');
    c = toggleWhole(c, 44, 'planned', 'implant');
    expect(has(record(c, 44).planned, 'crown')).toBe(false);
  });
});

describe('the perio exam', () => {
  const way = path([12, 11, 21]);

  it('goes along the cheek side and back along the tongue side', () => {
    expect(way).toHaveLength(18);
    expect(way.slice(0, 3).map(keyOf)).toEqual(['12-buccal-D', '12-buccal-C', '12-buccal-M']);
    expect(way.slice(6, 10).map(keyOf)).toEqual([
      '21-buccal-M',
      '21-buccal-C',
      '21-buccal-D',
      '21-lingual-D',
    ]);
    expect(way.at(-1)).toEqual({ n: 12, side: 'lingual', site: 'D' });
    const [first] = way;
    if (!first) throw new Error('no site');
    expect(step(way, first, -1)).toBeUndefined();
  });

  it('goes on to the next empty site, and round to a gap left behind', () => {
    const [a, b, c] = way;
    if (!a || !b || !c) throw new Error('no site');
    const gap = put(put({}, a, { depth: 2 }), c, { depth: 2 });
    expect(nextEmpty(way, gap, 'depth', a)).toEqual(b);
    const full = way.reduce((e, s) => put(e, s, { depth: 2 }), {});
    expect(nextEmpty(way, full, 'depth', a)).toBeUndefined();
    expect(nextEmpty(way, erase(full, b, 'depth'), 'depth', way.at(-1))).toEqual(b);
  });

  it('adds the depth to the recession, and takes off gum that covers the crown', () => {
    expect(attachmentLoss({ depth: 5, margin: 2 })).toBe(7);
    expect(attachmentLoss({ depth: 5, margin: -2 })).toBe(3);
    expect(attachmentLoss({ depth: 5 })).toBeUndefined();
  });

  it('counts depths and bleeding over the measured sites only', () => {
    const [a, b, c] = way;
    if (!a || !b || !c) throw new Error('no site');
    let exam = put({}, a, { depth: 4, bleeding: true });
    exam = put(exam, b, { depth: 6 });
    expect(summary({}, way).bleeding).toBeUndefined();
    // Nobody said yet whether b bled: no percentage is made up.
    expect(summary(exam, way)).toMatchObject({ bled: 1, unasked: 1, bleeding: undefined });
    exam = put(exam, b, { bleeding: false });
    expect(summary(exam, way)).toEqual({
      measured: 2,
      total: 18,
      deep: 2,
      veryDeep: 1,
      bled: 1,
      unasked: 0,
      bleeding: 50,
    });
    expect(summary(erase(exam, b, 'depth'), way).measured).toBe(1);
    expect(worse(exam, { [keyOf(a)]: { depth: 3 }, [keyOf(b)]: { depth: 4 } }, way)).toEqual([b]);
  });

  it('gives the example two exams of the same mouth', () => {
    const chart = adultMouth();
    expect(lastExam(chart)).toEqual(lastExam(chart));
    expect(Object.keys(lastExam(chart))).toHaveLength(168);
    expect(Object.keys(openExam(chart)).length).toBeLessThan(168);
  });
});
