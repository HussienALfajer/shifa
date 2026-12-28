// What a record ends, and what it gives back (spec B-01a criteria 11 to 13), the faults of the
// automated trial among them (docs/spikes/s8-automated-trial.md).
import { describe, expect, it } from 'vitest';
import { type Item, mustAsk, standing } from '../src/index.ts';
import { Chart } from './chart.ts';

describe('a treatment in the mouth', () => {
  it('ends the caries under a filling and the plan for it, and nothing beside them', () => {
    const c = new Chart().caries(36, ['O', 'B']).plan(36, 'filling', { surfaces: ['O', 'M'] });
    c.add(36, 'filling', { status: 'done_here', surfaces: ['O'] });
    expect(c.lines(36)).toEqual(['caries B', 'filling O', 'planned filling M']);
    expect(c.record(36, 'caries').ended).toBeNull();
    c.add(36, 'filling', { status: 'done_here', surfaces: ['B'] });
    expect(c.record(36, 'caries').ended).toMatchObject({
      how: 'replaced',
      byRecordId: c.record(36, 'filling').id,
    });
  });
  it.each(['crown', 'steel_crown'] as const)(
    'a %s ends all caries and what it makes needless',
    (item) => {
      const c = new Chart().caries(46, ['O']).caries(46, ['M']);
      c.plan(46, 'root_canal')
        .plan(46, item)
        .plan(46, 'filling', { surfaces: ['O'] });
      c.add(46, 'root_canal', { status: 'done_here' });
      expect(c.lines(46)).toEqual(
        ['caries M', 'caries O', 'root_canal', `planned ${item}`, 'planned filling O'].toSorted(),
      );
      const plan = c.record(46, item).id;
      c.add(46, item, { status: 'done_here' });
      expect(c.lines(46)).toEqual([item, 'root_canal'].toSorted());
      const ended = c.mouth.records.find((r) => r.id === plan)?.ended;
      expect(ended?.how).toBe('done');
    },
  );
  it('never touches a finding when it is only planned', () => {
    const c = new Chart()
      .caries(36)
      .plan(36, 'filling', { surfaces: ['O'] })
      .plan(36, 'crown');
    expect(c.lines(36)).toEqual(['caries O', 'planned crown', 'planned filling O']);
  });
  it('takes the place of the old one when it is new, and is refused when it is only seen', () => {
    const c = new Chart().add(11, 'crown', { status: 'here_before' });
    expect(c.why(c.adding(11, 'crown', { status: 'existing' }))).toBe('already_recorded');
    c.plan(11, 'crown').done(11, 'crown');
    expect(c.lines(11)).toEqual(['crown']);
    const [old] = c.mouth.records;
    expect(old?.ended).toMatchObject({ how: 'replaced', byRecordId: c.record(11, 'crown').id });
    expect(old?.values.status).toBe('here_before');
  });
  it('leaves the caries found on an old crown', () => {
    const c = new Chart().add(16, 'crown').caries(16, ['M']);
    expect(c.lines(16)).toEqual(['caries M', 'crown']);
  });
  it('leaves the caries found after the day it was done', () => {
    const c = new Chart().open('one', '2026-12-01').plan(16, 'crown').caries(16, ['O']);
    c.open('two', '2026-12-20').caries(16, ['M']);
    c.open('three', '2026-12-28').done(16, 'crown', '2026-12-05');
    expect(c.lines(16)).toEqual(['caries M', 'crown']);
  });
  it('keeps new caries beside the old as a record of its own', () => {
    const c = new Chart().caries(46, ['O'], { detail: 'shallow' });
    c.caries(46, ['O', 'M'], { detail: null });
    expect(c.lines(46)).toEqual(['caries M', 'caries O']);
    c.caries(46, ['M', 'D'], { detail: 'deep' });
    expect(c.lines(46)).toEqual(['caries DM', 'caries O'].map((l) => l.replace('DM', 'MD')));
    expect(c.why(c.adding(46, 'caries', { surfaces: ['M'] }))).toBe('already_recorded');
  });
  it('a finding that changed takes the place of the old one', () => {
    const c = new Chart().add(31, 'mobility', { detail: 'grade_1' });
    expect(c.why(c.adding(31, 'mobility', { detail: 'grade_1' }))).toBe('already_recorded');
    c.add(31, 'mobility', { detail: 'grade_2' });
    expect(c.lines(31)).toEqual(['mobility']);
    expect(c.mouth.records[0]?.ended?.how).toBe('replaced');
  });
});

describe('a tooth that goes', () => {
  const full = () =>
    new Chart()
      .caries(46)
      .add(46, 'periapical_lesion')
      .add(46, 'crown')
      .plan(46, 'root_canal')
      .plan(46, 'filling', { surfaces: ['M'] });

  it('takes all that was on it, and all that was planned to keep it', () => {
    const c = full().add(46, 'extracted', { status: 'done_here' });
    expect(c.lines(46)).toEqual(['extracted']);
  });
  it('planned, it only takes the plans to keep it', () => {
    const c = full().plan(46, 'extracted');
    expect(c.lines(46)).toEqual(['crown', 'periapical_lesion', 'planned extracted']);
  });
  it('taken off, gives all back with its own day and details', () => {
    const c = full();
    const before = standing(c.mouth.records).map((r) => [r.id, r.since, r.values]);
    c.open('later', '2027-01-05').add(46, 'extracted', { status: 'done_here' });
    c.on('remove', 46, 'extracted');
    expect(standing(c.mouth.records).map((r) => [r.id, r.since, r.values])).toEqual(before);
    expect(c.record(46, 'extracted').ended).toMatchObject({ how: 'undone', on: '2027-01-05' });
  });
  it('leaves the implant and the crown to come', () => {
    const c = new Chart().plan(36, 'extracted').plan(36, 'implant').plan(36, 'crown');
    c.done(36, 'extracted');
    expect(c.lines(36)).toEqual(['extracted', 'planned crown', 'planned implant']);
    c.done(36, 'implant');
    expect(c.lines(36)).toEqual(['implant', 'planned crown']);
    c.done(36, 'crown');
    expect(c.lines(36)).toEqual(['crown', 'implant']);
  });
  it('leaves the space maintainer, and the impacted tooth under a gap', () => {
    const c = new Chart(9).plan(75, 'extracted').plan(75, 'space_maintainer');
    c.done(75, 'extracted').done(75, 'space_maintainer');
    expect(c.lines(75)).toEqual(['extracted', 'space_maintainer']);
    const adult = new Chart().add(38, 'impacted').add(38, 'missing');
    expect(adult.lines(38)).toEqual(['impacted', 'missing']);
    adult.plan(38, 'extracted').done(38, 'extracted');
    expect(adult.lines(38)).toEqual(['extracted']);
  });
  it('leaves nothing of the old tooth under an implant', () => {
    const c = full().add(46, 'implant', { status: 'done_here' });
    expect(c.lines(46)).toEqual(['implant']);
  });
});

describe('what is given back', () => {
  it('stays ended by what treated it meanwhile', () => {
    const c = new Chart().plan(36, 'filling', { surfaces: ['O'] }).plan(36, 'extracted');
    c.add(36, 'filling', { status: 'done_here', surfaces: ['O'] });
    c.on('remove', 36, 'extracted');
    expect(c.lines(36)).toEqual(['filling O']);
    const [plan] = c.mouth.records;
    expect(plan?.ended).toMatchObject({ how: 'done', byRecordId: c.record(36, 'filling').id });
  });
  it('comes back once what ended it again is itself taken back', () => {
    const c = new Chart().open('one', '2026-12-01').add(13, 'veneer').open('two', '2026-12-28');
    c.wrong(13, 'veneer').add(13, 'missing').on('undo', 13, 'veneer');
    expect(c.lines(13)).toEqual(['missing']);
    c.on('undo', 13, 'missing');
    expect(c.lines(13)).toEqual(['veneer']);
  });
  it('comes back on the surfaces a change leaves, and goes on those it gains', () => {
    const c = new Chart().caries(36, ['O', 'M', 'D']);
    c.add(36, 'filling', { status: 'done_here', surfaces: ['O'] });
    expect(c.lines(36)).toEqual(['caries MD', 'filling O']);
    const { id: recordId } = c.record(36, 'filling');
    c.go({ kind: 'change', recordId, said: { surfaces: ['M'] } });
    expect(c.lines(36)).toEqual(['caries OD', 'filling M']);
    c.go({ kind: 'change', recordId, said: { surfaces: ['O', 'M', 'D'] } });
    expect(c.lines(36)).toEqual(['filling OMD']);
    c.go({ kind: 'undo', recordId });
    expect(c.lines(36)).toEqual(['caries OD', 'filling M']);
    c.go({ kind: 'remove', recordId });
    expect(c.lines(36)).toEqual(['caries OMD']);
  });
  it('writes only the difference', () => {
    const c = new Chart().caries(36, ['O']);
    c.add(36, 'filling', { status: 'done_here', surfaces: ['O'] });
    const before = c.mouth.events.length;
    const { id: recordId } = c.record(36, 'filling');
    c.go({ kind: 'change', recordId, said: { detail: 'composite' } });
    expect(c.mouth.events.length).toBe(before + 1);
  });
});

describe('scaling and dentures', () => {
  const wide = (c: Chart, item: Item, area: 'mouth' | 'upper' | 'lower' | 'q1', said = {}) =>
    ({
      kind: 'add',
      item,
      said,
      groupId: null,
      parts: [{ recordId: c.id(item), tooth: null, beside: false, area, role: null }],
    }) as const;
  const left = (c: Chart) =>
    standing(c.mouth.records).map((r) => `${r.values.status} ${r.values.item} ${String(r.area)}`);

  it('scaling of the mouth ends the plan of its parts, and never an older one', () => {
    const c = new Chart();
    c.go(wide(c, 'scaling', 'q1', { status: 'planned' }));
    c.go(wide(c, 'scaling', 'mouth', { status: 'done_here' }));
    c.go(wide(c, 'scaling', 'mouth', { status: 'done_here' }));
    expect(left(c)).toEqual(['done_here scaling mouth', 'done_here scaling mouth']);
  });
  it('a new denture takes the place of the old one of its arch', () => {
    const c = new Chart();
    c.go(wide(c, 'denture', 'upper', { detail: 'partial' }));
    c.go(wide(c, 'denture', 'lower', { detail: 'full' }));
    expect(c.why(wide(c, 'denture', 'upper', { detail: 'full' }))).toBe('already_recorded');
    c.go(wide(c, 'denture', 'upper', { detail: 'full', status: 'done_here' }));
    expect(left(c)).toEqual(['existing denture lower', 'done_here denture upper']);
    expect(c.why(wide(c, 'denture', 'q1', { detail: 'full' }))).toBe('wrong_place');
    expect(c.why(wide(c, 'denture', 'mouth'))).toBe('needs_detail');
  });
});

describe('what is asked first', () => {
  const asked = (c: Chart, item: Item) => {
    const decided = c.ask(c.adding(46, item, { status: 'done_here' }));
    if (!('refused' in decided) || decided.refused.code !== 'would_end') return [];
    const ids = decided.refused.recordIds;
    const records = c.mouth.records.filter((r) => ids.includes(r.id));
    return mustAsk(
      item,
      records.map((record) => ({ record, how: 'replaced', surfaces: null })),
    ).map((e) => e.record.values.item);
  };
  it('is not the caries under a crown nor its plan', () => {
    const c = new Chart()
      .caries(46)
      .plan(46, 'crown')
      .plan(46, 'filling', { surfaces: ['O'] });
    expect(asked(c, 'crown')).toEqual(['filling']);
    expect(asked(c, 'extracted')).toEqual(['caries', 'crown', 'filling']);
  });
  it('and nothing ends that the person was not shown', () => {
    const c = new Chart().caries(46);
    const decided = c.ask(c.adding(46, 'crown', { status: 'done_here' }));
    expect(decided).toEqual({
      refused: { code: 'would_end', recordIds: [c.record(46, 'caries').id] },
    });
  });
});
