// The mouth on an earlier day (spec B-01b criterion 2, whose storage this slice keeps).
import { describe, expect, it } from 'vitest';
import { mouthOn, standing, teethIn } from '../src/index.ts';
import { Chart, line } from './chart.ts';

const on = (c: Chart, day: string, tooth: number) =>
  standing(mouthOn(c.mouth, day).records)
    .filter((r) => r.tooth === tooth)
    .map((r) => line(r.values))
    .toSorted();

describe('the mouth on a day', () => {
  const c = new Chart().open('one', '2026-10-01').caries(46).plan(46, 'crown');
  c.open('two', '2026-11-10').done(46, 'crown', '2026-11-05');
  c.open('three', '2026-12-01').add(46, 'extracted', { status: 'done_here' });

  it.each([
    ['2026-09-30', []],
    ['2026-10-01', ['caries O', 'planned crown']],
    ['2026-11-04', ['caries O', 'planned crown']],
    ['2026-11-05', ['crown']],
    ['2026-12-01', ['extracted']],
    ['2027-01-01', ['extracted']],
  ])('%s: %j', (day, lines) => {
    expect(on(c, day, 46)).toEqual(lines);
  });
  it('leaves out what was found to be wrong later, and draws what it had ended', () => {
    const w = new Chart().open('one', '2026-10-01').caries(24);
    w.open('two', '2026-10-15').add(24, 'extracted', { status: 'done_here' });
    w.open('three', '2026-11-01').wrong(24, 'extracted');
    expect(on(w, '2026-10-20', 24)).toEqual(['caries O']);
  });
  it('keeps ended, on its own day, what a plan had ended before it was done', () => {
    const w = new Chart().open('one', '2026-10-01').plan(24, 'veneer').plan(24, 'extracted');
    w.open('two', '2026-12-01').done(24, 'extracted');
    expect(on(w, '2026-11-01', 24)).toEqual(['planned extracted']);
  });
  it('counts a treatment done elsewhere, of no known day, from when it was told', () => {
    const w = new Chart().open('one', '2026-10-01').add(11, 'crown', { status: 'here_before' });
    expect([on(w, '2026-09-01', 11), on(w, '2026-10-01', 11)]).toEqual([[], ['crown']]);
  });
  it('has the teeth of that day', () => {
    const child = new Chart(10).open('one', '2026-10-01').caries(85);
    child.go({
      kind: 'dentition',
      recordId: 'teeth',
      teeth: { dentition: 'mixed', milkTeeth: [85, 75] },
    });
    child.open('two', '2026-12-01').go({
      kind: 'dentition',
      recordId: 'later',
      teeth: { dentition: 'mixed', milkTeeth: [75] },
    });
    expect(teethIn(child.mouth.teeth)).toContain(45);
    expect(teethIn(mouthOn(child.mouth, '2026-11-01').teeth)).toContain(85);
    expect(mouthOn(child.mouth, '2020-01-01', 3).teeth.dentition).toBe('primary');
  });
});
