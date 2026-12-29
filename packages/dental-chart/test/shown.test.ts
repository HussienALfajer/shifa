// What of the mouth is shown (spec B-01b criterion 1), and the same mouth once the plan is done (8).
import { describe, expect, it } from 'vitest';
import { marksOf, type Shown, shownOf, standing, treatedMarks } from '../src/index.ts';
import { Chart, line } from './chart.ts';

const shown = (c: Chart, what: Shown, tooth: number) =>
  shownOf(c.mouth.records, what)
    .filter((r) => r.tooth === tooth)
    .map((r) => line(r.values))
    .toSorted();
const after = (c: Chart, tooth: number) =>
  treatedMarks(marksOf(c.mouth.teeth, standing(c.mouth.records)))[tooth];

describe('the filters', () => {
  const c = new Chart()
    .caries(46)
    .add(46, 'root_canal', { status: 'existing' })
    .plan(46, 'crown')
    .add(16, 'crown', { status: 'here_before' })
    .add(17, 'filling', { surfaces: ['O'], status: 'elsewhere' })
    .add(26, 'filling', { surfaces: ['O'], status: 'done_here' })
    .add(35, 'missing')
    .plan(35, 'implant');

  it('«الكل» leaves nothing that stands out', () => {
    expect(shownOf(c.mouth.records, 'all')).toEqual(standing(c.mouth.records));
  });
  it('«الموجود» is all but the plan', () => {
    expect(shown(c, 'existing', 46)).toEqual(['caries O', 'root_canal']);
    expect(shown(c, 'existing', 35)).toEqual(['missing']);
  });
  it('«الخطة» is the plan, on teeth that keep their shape', () => {
    expect(shown(c, 'planned', 46)).toEqual(['planned crown']);
    expect(shown(c, 'planned', 16)).toEqual(['crown']);
    expect(shown(c, 'planned', 17)).toEqual([]);
    expect(shown(c, 'planned', 35)).toEqual(['missing', 'planned implant']);
  });
  it('«عُمل عندنا» is what this clinic did, today or before, and the gaps', () => {
    expect(shown(c, 'here', 46)).toEqual([]);
    expect(shown(c, 'here', 16)).toEqual(['crown']);
    expect(shown(c, 'here', 17)).toEqual([]);
    expect(shown(c, 'here', 26)).toEqual(['filling O']);
    expect(shown(c, 'here', 35)).toEqual(['missing']);
  });
  it('has nothing that ended', () => {
    const w = new Chart().open('a', '2026-10-01').caries(24).open('b', '2026-11-01');
    w.add(24, 'crown', { status: 'done_here' });
    expect(shown(w, 'existing', 24)).toEqual(['crown']);
  });
});

describe('after the treatment', () => {
  it('a planned filling takes the caries on its surfaces, and no other', () => {
    const c = new Chart().caries(46, ['O', 'M']).plan(46, 'filling', { surfaces: ['O'] });
    expect(after(c, 46)).toMatchObject({ fill: ['O'], caries: ['M'], planFill: [] });
  });
  it('a crown covers what is under it, and a canal treatment stays inside', () => {
    const c = new Chart().caries(46).plan(46, 'root_canal').plan(46, 'crown');
    expect(after(c, 46)).toMatchObject({ caries: [], fill: [], crown: true, canal: true });
    expect(after(c, 46)).toMatchObject({ crownPlan: false, canalPlan: false });
  });
  it('an extracted tooth is out, with nothing left on it', () => {
    const c = new Chart().caries(48).add(48, 'crown', { status: 'existing' }).plan(48, 'extracted');
    expect(after(c, 48)).toMatchObject({ gone: 'extracted', out: false, crown: false, caries: [] });
  });
  it('an implant stands where the tooth was, with its crown when that is planned', () => {
    const c = new Chart().add(35, 'missing').plan(35, 'implant');
    expect(after(c, 35)).toMatchObject({ implant: true, gone: null, crown: false });
    c.plan(35, 'crown');
    expect(after(c, 35)).toMatchObject({ implant: true, implantPlan: false, crown: true });
  });
  it('an extraction and an implant on one tooth end in the implant', () => {
    const c = new Chart().caries(36).plan(36, 'extracted').plan(36, 'implant');
    expect(after(c, 36)).toMatchObject({ implant: true, gone: null, out: false, caries: [] });
  });
  it('a planned bridge stands, over the gap it fills', () => {
    const c = new Chart().add(35, 'missing');
    c.go(
      c.bridging([
        [34, 'abutment'],
        [35, 'pontic'],
        [36, 'abutment'],
      ]),
    );
    expect(after(c, 35)).toMatchObject({ gone: 'missing', pontic: true, bridge: 'existing' });
    expect(after(c, 34)).toMatchObject({ crown: true, crownPlan: false, bridge: 'existing' });
  });
  it('leaves a tooth without a plan as it is', () => {
    const c = new Chart().caries(46).add(16, 'crown', { status: 'existing' });
    const now = marksOf(c.mouth.teeth, standing(c.mouth.records));
    expect(treatedMarks(now)).toEqual(now);
  });
});
