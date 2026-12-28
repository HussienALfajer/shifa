// What the automated trial found wrong (docs/spikes/s8-automated-trial.md), one test for each fault
// that the records or the words decide. The touch and the keys are tried in e2e/trial.spec.ts.
import { describe, expect, it } from 'vitest';
import type { Surface } from '../src/art/tooth.ts';
import { ended, endPlanned, recordOn } from '../src/dental/done.ts';
import {
  addBridge,
  type Chart,
  clearTooth,
  emptyChart,
  has,
  proposeUnits,
  record,
  swapMilk,
  toggleSurfaces,
  toggleWhole,
  whyNoBridge,
  whyNot,
} from '../src/dental/model.ts';
import { createMood } from '../src/jaw/looks.ts';
import { createMouth } from '../src/jaw/mouth.ts';
import { gumNews, gumWords } from '../src/mouth/gum-today.tsx';
import { formOf, marks, measuredSites, only, openGap, treated } from '../src/mouth/records.ts';
import { sinceThen, stories } from '../src/mouth/stories.ts';
import { digitOf } from '../src/mouth/use-page.ts';
import { type Exam, path, put } from '../src/perio/model.ts';
import { undoneWords } from '../src/perio/use-entry.ts';

const mouth = emptyChart('permanent');
const caries = (n: number, on: readonly Surface[], c: Chart = mouth) =>
  toggleSurfaces(c, n, 'existing', on, 'caries');
const story = (c: Chart, n: number, exam: Exam = {}) =>
  stories(c, exam).find((s) => s.n === n && !s.gum);

describe('a treatment that was done', () => {
  it('ends the caries under a filling and the plan for it, and nothing beside them', () => {
    let c = caries(36, ['O', 'B']);
    c = toggleSurfaces(c, 36, 'planned', ['O', 'M'], 'filling');
    const done = recordOn(c, 36, 'existing', 'filling', ['O']);
    expect(record(done, 36).existing.surfaces).toEqual({ O: ['filling'], B: ['caries'] });
    expect(record(done, 36).planned.surfaces).toEqual({ M: ['filling'] });
    expect(ended(c, done, 36).map((e) => [e.key, e.surfaces])).toEqual([
      ['existing-caries', ['O']],
      ['planned-filling', ['O']],
    ]);
    const all = recordOn(caries(36, ['O']), 36, 'existing', 'filling', ['O']);
    expect(story(all, 36)).toBeUndefined();
  });

  it('ends the plan for a crown and for a root canal', () => {
    let c = toggleWhole(caries(46, ['O']), 46, 'planned', 'rootCanal');
    c = toggleWhole(c, 46, 'planned', 'crown');
    c = recordOn(c, 46, 'existing', 'rootCanal', []);
    expect(record(c, 46).planned.whole).toEqual(['crown']);
    expect(record(c, 46).existing.surfaces.O).toEqual(['caries']);
    c = recordOn(c, 46, 'existing', 'crown', []);
    expect(record(c, 46)).toMatchObject({ planned: { whole: [] }, existing: { surfaces: {} } });
  });

  it('leaves caries that was found on an old crown when the crown is pressed again', () => {
    const c = caries(16, ['M'], toggleWhole(mouth, 16, 'existing', 'crown'));
    expect(recordOn(c, 16, 'existing', 'crown', [])).toBe(c);
  });

  it('never touches what a plan says when a plan is recorded', () => {
    const c = caries(36, ['O']);
    const plan = recordOn(c, 36, 'planned', 'filling', ['O']);
    expect(record(plan, 36).existing.surfaces.O).toEqual(['caries']);
  });

  it('keeps the crown to come when its implant is in', () => {
    let c = toggleWhole(mouth, 36, 'existing', 'missing');
    c = toggleWhole(c, 36, 'planned', 'implant');
    c = toggleWhole(c, 36, 'planned', 'crown');
    c = recordOn(c, 36, 'existing', 'implant', []);
    expect(record(c, 36)).toMatchObject({
      existing: { whole: ['implant'] },
      planned: { whole: ['crown'] },
    });
    expect(story(c, 36)?.after).toBe('نركّب تاجًا على الزرعة.');
  });

  it('does not come back as a plan with a tooth that is kept after all', () => {
    let c = toggleSurfaces(mouth, 36, 'planned', ['O'], 'filling');
    c = toggleWhole(c, 36, 'planned', 'extracted');
    c = recordOn(c, 36, 'existing', 'filling', ['O']);
    expect(recordOn(c, 36, 'existing', 'filling', ['O'])).toBe(c);
    c = toggleWhole(c, 36, 'planned', 'extracted');
    expect(record(c, 36).planned).toEqual({ surfaces: {}, whole: [] });
  });

  it('leaves nothing of the old tooth on its implant', () => {
    let c = toggleWhole(toggleWhole(mouth, 36, 'existing', 'crown'), 36, 'planned', 'extracted');
    c = toggleWhole(c, 36, 'planned', 'implant');
    expect(marks(treated(c))[36]).toMatchObject({ implant: true, crown: false });
    // Today the patient still has the tooth, on its own roots.
    expect(formOf(marks(only(c, 'existing')))[36]).toMatchObject({
      gone: false,
      implantPlan: false,
    });
  });

  it('ends the planned bridge when the same bridge is in the mouth', () => {
    const c = toggleWhole(mouth, 45, 'existing', 'missing');
    const units = proposeUnits(c, [46, 45, 44]);
    const both = addBridge(addBridge(c, 'planned', units), 'existing', units);
    expect(both.bridges).toHaveLength(2);
    expect(endPlanned(both, both.bridges.at(-1)).bridges.map((b) => b.layer)).toEqual(['existing']);
  });
});

describe('a milk tooth that fell', () => {
  it('keeps its record, which comes back with it', () => {
    const child = caries(85, ['O'], emptyChart('mixed'));
    const through = swapMilk(child, 85);
    expect(record(through, 85).existing.surfaces.O).toEqual(['caries']);
    expect(marks(through)[45]?.caries).toEqual([]);
    expect(swapMilk(through, 45)).toEqual(child);
  });

  it('does not change places while a bridge stands there', () => {
    let c = emptyChart('mixed');
    for (const n of [55, 54, 53]) c = swapMilk(c, n);
    c = toggleWhole(c, 14, 'existing', 'missing');
    c = addBridge(c, 'planned', proposeUnits(c, [15, 14, 13]));
    expect(c.bridges).toHaveLength(1);
    expect(swapMilk(c, 15)).toBe(c);
  });
});

describe('a bridge on implants', () => {
  const gap = [16, 15, 14].reduce((c, n) => toggleWhole(c, n, 'existing', 'missing'), mouth);
  const two = [16, 14].reduce((c, n) => toggleWhole(c, n, 'planned', 'implant'), gap);
  const units = proposeUnits(two, [16, 15, 14]);
  const built = addBridge(two, 'planned', units);

  it('can be planned on implants that are planned, and not recorded as there yet', () => {
    expect(units.map((u) => u.role)).toEqual(['abutment', 'pontic', 'abutment']);
    expect(built.bridges).toHaveLength(1);
    expect(whyNoBridge(gap, 'planned', units)).toBeDefined();
    expect(whyNoBridge(two, 'existing', units)).toContain('لم توضع بعد');
  });

  it('holds its implants, and stands on them once treated', () => {
    expect(whyNot(built, 16, 'planned', 'implant')).toBeDefined();
    expect(has(record(clearTooth(built, 16), 16).planned, 'implant')).toBe(true);
    const after = marks(treated(built));
    expect(after[16]).toMatchObject({ implant: true, crown: true, gone: undefined });
    expect(story(built, 16)?.after).toBe(
      'نضع زرعة مكان السن المفقود. ثم نثبّت عليها جسرًا يملأ الفراغ المجاور.',
    );
    expect(story(built, 15)?.after).toContain('يثبت على ما بجانبه');
  });

  it('is never left on a place that cannot hold it, nor over an implant', () => {
    let c = toggleWhole(mouth, 15, 'existing', 'missing');
    c = toggleWhole(c, 16, 'planned', 'extracted');
    c = toggleWhole(c, 16, 'existing', 'extracted');
    c = toggleWhole(c, 16, 'planned', 'implant');
    c = addBridge(c, 'planned', proposeUnits(c, [16, 15, 14]));
    expect(c.bridges).toHaveLength(1);
    expect(whyNot(c, 16, 'existing', 'extracted')).toContain('دعامة');
    expect(whyNot(c, 15, 'planned', 'implant')).toContain('دمية');
    let there = toggleWhole(
      toggleWhole(mouth, 15, 'existing', 'missing'),
      16,
      'existing',
      'missing',
    );
    there = toggleWhole(there, 16, 'existing', 'implant');
    there = addBridge(there, 'planned', proposeUnits(there, [16, 15, 14]));
    expect(there.bridges).toHaveLength(1);
    expect(whyNot(there, 16, 'existing', 'implant')).toContain('دعامة');
  });

  it('lets the tooth go whose place an implant will take', () => {
    let c = toggleWhole(mouth, 15, 'existing', 'missing');
    c = toggleWhole(c, 16, 'planned', 'extracted');
    c = toggleWhole(c, 16, 'planned', 'implant');
    c = addBridge(c, 'planned', proposeUnits(c, [16, 15, 14]));
    expect(c.bridges).toHaveLength(1);
    expect(whyNot(c, 16, 'existing', 'extracted')).toBeUndefined();
    expect(has(record(toggleWhole(c, 16, 'existing', 'extracted'), 16).planned, 'implant')).toBe(
      true,
    );
  });
});

describe('what the picture shows', () => {
  const lost = toggleWhole(mouth, 45, 'existing', 'extracted');
  const units = proposeUnits(lost, [46, 45, 44]);

  it('keeps the gap a gap under a bridge that is only planned', () => {
    expect(openGap(marks(addBridge(lost, 'planned', units))[45])).toBe(true);
    expect(openGap(marks(addBridge(lost, 'existing', units))[45])).toBe(false);
  });

  it.each([
    ['planned, once treated', treated(toggleWhole(lost, 45, 'planned', 'implant'))],
    ['in the mouth', toggleWhole(mouth, 45, 'existing', 'implant')],
  ])('draws an implant without a crown, %s', (_, c) => {
    const m = createMouth(createMood(), marks(c), {});
    const place = m.seats.get(45)?.jaw.teeth.get(45);
    m.paint(marks(c), 'after');
    expect(place?.root).toBeDefined();
    expect(place?.crown).toBeUndefined();
    expect(place?.group.visible).toBe(true);
    m.end();
  });

  it('draws the crowns of a bridge on planned implants', () => {
    const c = [46, 44].reduce(
      (x, n) => toggleWhole(toggleWhole(x, n, 'existing', 'missing'), n, 'planned', 'implant'),
      lost,
    );
    const rec = marks(addBridge(c, 'planned', proposeUnits(c, [46, 45, 44])));
    expect(formOf(rec)[46]).toMatchObject({ gone: true, bridge: 'planned' });
    const m = createMouth(createMood(), rec, {});
    for (const n of [46, 45, 44]) expect(m.seats.get(n)?.jaw.teeth.get(n)?.crown).toBeDefined();
    m.end();
  });

  it('leaves the crowns and bridges that are there in the picture of the plan', () => {
    let c = addBridge(lost, 'existing', units);
    c = toggleWhole(c, 11, 'existing', 'crown');
    const plan = marks(only(c, 'planned'));
    expect(plan[11]?.crown).toBe(true);
    expect(plan[45]).toMatchObject({ bridge: 'existing', pontic: true });
    expect(only(addBridge(lost, 'planned', units), 'existing').bridges).toEqual([]);
  });
});

describe('what the patient is told', () => {
  it('names the bridge on a tooth that holds it and has caries', () => {
    let c = toggleWhole(caries(46, ['O']), 45, 'existing', 'missing');
    c = toggleSurfaces(c, 46, 'planned', ['O'], 'filling');
    c = addBridge(c, 'planned', proposeUnits(c, [46, 45, 44]));
    expect(story(c, 46)?.after).toBe(
      'نزيل النخر ونضع حشوة. نغطيه بتاج يحمل الجسر الذي يملأ الفراغ المجاور.',
    );
  });

  it('says a root canal is done again where one was done', () => {
    const c = toggleWhole(
      toggleWhole(mouth, 26, 'existing', 'rootCanal'),
      26,
      'planned',
      'rootCanal',
    );
    expect(story(c, 26)?.after).toMatch(/^نعيد/);
    expect(marks(c)[26]?.canal).toBe(true);
  });

  it('never leaves a very deep pocket out for a shallow one that got worse', () => {
    const at = (n: number) => `${String(n)}-buccal-C`;
    const deep = [17, 16, 15, 14, 13, 12];
    const now: Exam = {
      ...Object.fromEntries(deep.map((n) => [at(n), { depth: 6 }])),
      [at(45)]: { depth: 4 },
    };
    const told = stories(mouth, now, { [at(45)]: { depth: 2 } }).map((s) => s.n);
    expect(told.toSorted()).toEqual(deep.toSorted());
  });

  it('tells a pocket at an implant as one, without the limit of a natural tooth', () => {
    const c = toggleWhole(mouth, 36, 'existing', 'implant');
    const exam: Exam = { '36-buccal-C': { depth: 6 }, '46-buccal-C': { depth: 5 } };
    const [first, second] = stories(c, exam);
    expect(first).toMatchObject({ n: 36, title: 'جيب حول زرعة', implant: true });
    expect(first?.now).not.toContain('السليم');
    // The first pocket of a tooth is still explained in full.
    expect(second?.now).toContain('العمق السليم');
    expect(sinceThen(4, 6, '1', true)).not.toContain('الحد السليم');
  });

  it('says nothing of a bleeding nobody looked for', () => {
    const way = measuredSites(mouth, []);
    const [a, b] = way;
    if (!a || !b) throw new Error('no site');
    const words = (exam: Exam) => gumWords(gumNews(exam, {}, undefined, way) ?? never()).join(' ');
    const open = put(put({}, a, { depth: 2 }), b, { depth: 3 });
    expect(words(open)).not.toMatch(/نزف|تنزف/);
    const some = put(open, a, { bleeding: true });
    expect(words(some)).toContain('نزفت اللثة في موضع واحد');
    expect(words(put(some, b, { bleeding: false }))).toContain('50%');
    const dry = put(put(open, a, { bleeding: false }), b, { bleeding: false });
    expect(words(dry)).toContain('لم تنزف');
  });
});
function never(): never {
  throw new Error('no news');
}

describe('the gum exam', () => {
  it('says what an undo took back, on a tooth that is not shown too', () => {
    const whole = path([17]);
    const at = { n: 17, side: 'buccal', site: 'M' } as const;
    const said = (from: Exam, to: Exam, way = whole) =>
      undoneWords({ exam: to, at, last: undefined }, from, way);
    const five = put({}, at, { depth: 5 });
    expect(said(five, {})).toBe('أُلغي: السن 17، الدهليزي، الإنسي، العمق 5.');
    expect(said(five, put({}, at, { depth: 3 }))).toContain('العمق 5، وعاد 3');
    expect(said({}, five)).toContain('حذف العمق، وعاد 5');
    expect(said(put(five, at, { bleeding: true }), five)).toContain('النزف');
    expect(said(five, {}, path([16]))).toContain('غير معروض');
    const skip = { exam: {}, at, last: undefined, skipped: 17 };
    expect(undoneWords(skip, {}, path([16]))).toContain('عاد إلى الفحص');
  });

  it('reads the digits of every keyboard that is used here', () => {
    expect(['3', '٣', '۳', '٠'].map(digitOf)).toEqual(['3', '3', '3', '0']);
    expect(['B', '+', 'F1', ''].map(digitOf)).toEqual(Array(4).fill(undefined));
  });
});
