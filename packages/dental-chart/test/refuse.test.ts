// What cannot be recorded, and why (spec B-01a criteria 14 to 16).
import { describe, expect, it } from 'vitest';
import { bridgeUnits, type Item, type Said } from '../src/index.ts';
import { Chart } from './chart.ts';

const planned = { status: 'planned' } as const;
type Case = [string, (c: Chart) => Chart, number, Item, Partial<Said>, string];
const nothing = (c: Chart) => c;
const O = { surfaces: ['O'] } as const;

const CASES: Case[] = [
  ['a filling on an extracted tooth', (c) => c.add(36, 'extracted'), 36, 'filling', O, 'no_tooth'],
  ['a filling on a missing one', (c) => c.add(36, 'missing'), 36, 'filling', O, 'no_tooth'],
  ['caries on an implant', (c) => c.add(36, 'implant'), 36, 'caries', O, 'implant_here'],
  ['a sign on an implant', (c) => c.add(36, 'implant'), 36, 'mobility', {}, 'implant_here'],
  ['a sign on a gap', (c) => c.add(36, 'missing'), 36, 'fracture', {}, 'no_tooth'],
  ['a tooth extracted twice', (c) => c.add(36, 'extracted'), 36, 'extracted', {}, 'no_tooth'],
  ['an extraction of an implant', (c) => c.add(36, 'implant'), 36, 'extracted', {}, 'implant_here'],
  ['a second implant', (c) => c.add(36, 'implant'), 36, 'implant', {}, 'implant_here'],
  [
    'a plan on a tooth to be extracted',
    (c) => c.plan(36, 'extracted'),
    36,
    'filling',
    { ...O, ...planned },
    'extraction_planned',
  ],
  ['an implant where the tooth is', nothing, 36, 'implant', planned, 'tooth_still_there'],
  ['an implant for a milk tooth', nothing, 75, 'implant', {}, 'not_for_dentition'],
  [
    'a crown planned on a gap',
    (c) => c.add(36, 'missing'),
    36,
    'crown',
    planned,
    'plan_replacement_first',
  ],
  ['a planned finding', nothing, 36, 'watch', planned, 'not_plannable'],
  ['a treatment as a finding', nothing, 36, 'crown', { status: 'finding' }, 'wrong_status'],
  ['caries without a surface', nothing, 36, 'caries', {}, 'needs_surfaces'],
  ['a crown on a surface', nothing, 36, 'crown', O, 'wrong_detail'],
  ['a material of something else', nothing, 36, 'crown', { detail: 'amalgam' }, 'wrong_detail'],
  ['a tooth that is not there', nothing, 85, 'caries', O, 'not_for_dentition'],
  ['a maintainer where no tooth is lost', nothing, 36, 'space_maintainer', {}, 'no_space'],
  [
    'a pulpotomy after the canals',
    (c) => c.add(36, 'root_canal'),
    36,
    'pulpotomy',
    planned,
    'canal_already_treated',
  ],
  ['the same twice', (c) => c.add(36, 'watch'), 36, 'watch', {}, 'already_recorded'],
  [
    'the same plan twice',
    (c) => c.plan(36, 'filling', O),
    36,
    'filling',
    { ...O, ...planned },
    'already_recorded',
  ],
  ['an extraction planned without a reason', nothing, 36, 'extracted', planned, 'missing_reason'],
  [
    'a day to come',
    nothing,
    36,
    'crown',
    { status: 'done_here', doneOn: '2026-12-29' },
    'future_date',
  ],
  [
    'a year typed wrong',
    nothing,
    36,
    'crown',
    { status: 'done_here', doneOn: '0026-12-29' },
    'not_allowed',
  ],
  ['a reason for something else', nothing, 36, 'crown', { reason: 'impaction' }, 'wrong_detail'],
];

describe('refused', () => {
  it.each(CASES)('%s', (_, before, tooth, item, said, reason) => {
    const c = before(new Chart());
    const was = c.mouth;
    expect(c.why(c.adding(tooth, item, said))).toBe(reason);
    expect(c.mouth).toBe(was);
  });
  it('an implant or a bridge on milk teeth', () => {
    const c = new Chart(4).add(75, 'missing');
    expect(c.why(c.adding(75, 'implant'))).toBe('milk_tooth');
    const units = [
      [75, 'cantilever'],
      [74, 'abutment'],
    ] as const;
    expect(c.why(c.bridging(units))).toBe('milk_tooth');
  });
  it('one tooth of several: then none is written', () => {
    const c = new Chart().add(16, 'missing');
    const command = c.adding(15, 'fluoride_varnish', { status: 'done_here' });
    if (command.kind !== 'add') throw new Error('not an add');
    const [part] = command.parts;
    if (!part) throw new Error('no part');
    const parts = [15, 16].map((tooth) => ({ ...part, recordId: c.id('v'), tooth }));
    expect(c.why({ ...command, parts })).toBe('no_tooth');
    expect(c.lines(15)).toEqual([]);
  });
  it('typed reason of an extraction is enough', () => {
    const c = new Chart();
    c.add(36, 'extracted', { ...planned, reasonText: 'رغبة المريض' });
    expect(c.lines(36)).toEqual(['planned extracted']);
  });
  it('an extra tooth has a place of its own', () => {
    const c = new Chart().caries(11).add(11, 'extracted', { status: 'done_here', beside: true });
    expect(c.lines(11)).toEqual(['caries O', 'extracted']);
    expect(c.why(c.adding(11, 'missing', { beside: true }))).toBe('not_beside');
    expect(c.why(c.adding(11, 'caries', { surfaces: ['M'], beside: true }))).toBe('no_tooth');
  });
});

describe('a bridge', () => {
  const gap = () => new Chart().add(15, 'missing');
  const three = [
    [16, 'abutment'],
    [15, 'pontic'],
    [14, 'abutment'],
  ] as const;
  const units = (c: Chart, teeth: number[], plan = true) =>
    bridgeUnits(c.mouth, teeth, plan)?.map((u) => [u.tooth, u.role]);

  it('has the roles its teeth give it, a cantilever too', () => {
    expect(units(gap(), [14, 15, 16])).toEqual(three);
    expect(units(gap(), [15, 16])).toEqual([
      [16, 'abutment'],
      [15, 'cantilever'],
    ]);
    expect(units(gap(), [14, 16])).toBeUndefined();
  });
  it('is recorded, planned, done and removed as one', () => {
    const c = gap();
    const command = c.bridging(three);
    c.go(command);
    expect([16, 15, 14].map((n) => c.lines(n))).toEqual([
      ['planned bridge'],
      ['missing', 'planned bridge'].toSorted(),
      ['planned bridge'],
    ]);
    if (command.kind !== 'add' || command.groupId === null) throw new Error('not a bridge');
    c.go({ kind: 'mark_done', recordId: command.groupId, doneOn: null });
    expect(c.lines(14)).toEqual(['bridge']);
    c.go({ kind: 'undo', recordId: command.groupId });
    expect(c.lines(14)).toEqual(['planned bridge']);
    c.go({ kind: 'remove', recordId: command.groupId });
    expect([16, 15, 14].flatMap((n) => c.lines(n))).toEqual(['missing']);
  });
  it.each([
    ['one tooth', [[16, 'abutment']], 'needs_two_teeth'],
    [
      'teeth apart',
      [
        [16, 'abutment'],
        [14, 'abutment'],
      ],
      'not_adjacent',
    ],
    [
      'no gap',
      [
        [14, 'abutment'],
        [13, 'abutment'],
      ],
      'no_gap',
    ],
    [
      'a tooth hung as a gap',
      [
        [16, 'abutment'],
        [15, 'pontic'],
        [14, 'cantilever'],
      ],
      'tooth_still_there',
    ],
    [
      'a gap that should hold',
      [
        [16, 'abutment'],
        [15, 'abutment'],
        [14, 'pontic'],
      ],
      'no_tooth',
    ],
  ] as const)('is refused with %s', (_, teeth, reason) => {
    const c = gap();
    expect(c.why(c.bridging(teeth))).toBe(reason);
  });
  it('needs a hold', () => {
    const c = new Chart().add(15, 'missing').add(14, 'missing');
    const hanging = [
      [15, 'pontic'],
      [14, 'pontic'],
    ] as const;
    expect(c.why(c.bridging(hanging))).toBe('no_abutment');
  });
  it('can be planned on implants that are planned, and not be there before them', () => {
    const c = new Chart();
    for (const n of [16, 15, 14]) c.add(n, 'missing');
    c.plan(16, 'implant').plan(14, 'implant');
    expect(units(c, [16, 15, 14])).toEqual(three);
    expect(c.why(c.bridging(three, 'existing'))).toBe('implant_not_placed');
    c.go(c.bridging(three));
    // Its implants stay as long as it is planned.
    expect(c.why({ kind: 'remove', recordId: c.record(16, 'implant').id })).toBe('tooth_in_bridge');
    c.done(16, 'implant');
    expect(c.lines(16)).toEqual(['implant', 'planned bridge']);
  });
  // «زرعة أو جسر»: two ways to fill one gap, of which the patient takes one (spec B-02a, story 2).
  it('can be planned for the gap of a planned implant, and the implant for its gap', () => {
    const c = gap().plan(15, 'implant');
    expect(bridgeUnits(c.mouth, [16, 15, 14], true)?.map((u) => u.role)).toEqual([
      'abutment',
      'abutment',
      'abutment',
    ]);
    expect(bridgeUnits(c.mouth, [16, 15, 14], true, [15])?.map((u) => u.role)).toEqual([
      'abutment',
      'pontic',
      'abutment',
    ]);
    c.go(c.bridging(three));
    expect(c.lines(15)).toEqual(['missing', 'planned bridge', 'planned implant']);
    const other = gap();
    other.go(other.bridging(three));
    expect(other.why(other.adding(15, 'implant', planned))).toBeUndefined();
    // One is carried out, and the other is planned no more, on none of its teeth.
    c.done(15, 'implant');
    expect([16, 15, 14].map((n) => c.lines(n))).toEqual([[], ['implant'], []]);
    c.go({ kind: 'undo', recordId: c.record(15, 'implant').id });
    expect(c.lines(15)).toEqual(['missing', 'planned bridge', 'planned implant']);
    expect(c.lines(16)).toEqual(['planned bridge']);
    c.go({ kind: 'mark_done', recordId: c.record(15, 'bridge').id, doneOn: null });
    expect([16, 15, 14].map((n) => c.lines(n))).toEqual([
      ['bridge'],
      ['bridge', 'missing'],
      ['bridge'],
    ]);
    // Only over a gap: a tooth that stands holds the bridge.
    const full = new Chart().add(14, 'missing');
    expect(full.why(full.bridging(three))).toBe('tooth_still_there');
  });
  it('holds its teeth, but lets one go whose place an implant will take', () => {
    const c = gap();
    c.go(c.bridging(three));
    expect(c.why(c.adding(16, 'extracted'))).toBe('tooth_in_bridge');
    const other = gap().plan(16, 'extracted').plan(16, 'implant');
    other.go(other.bridging(three));
    other.done(16, 'extracted');
    expect(other.lines(16)).toEqual(['extracted', 'planned bridge', 'planned implant']);
  });
  it('in the mouth ends the planned one of its gap, and a new one the old it covers', () => {
    const c = gap();
    c.go(c.bridging(three, 'existing'));
    expect(c.why(c.bridging(three, 'existing'))).toBe('tooth_in_bridge');
    c.go(c.bridging(three));
    c.go(c.bridging(three, 'done_here'));
    expect([16, 15, 14].map((n) => c.lines(n))).toEqual([
      ['bridge'],
      ['bridge', 'missing'],
      ['bridge'],
    ]);
    const how = c.mouth.records.map((r) => r.ended?.how ?? 'stands');
    expect(how.join(' ')).toBe(
      'stands replaced replaced replaced done done done stands stands stands',
    );
  });
});

describe('nothing is left that cannot be', () => {
  it('the gap under a planned implant, a maintainer or a bridge stays', () => {
    const c = new Chart().add(36, 'missing').plan(36, 'implant');
    expect(c.why({ kind: 'remove', recordId: c.record(36, 'missing').id })).toBe('still_needed');
    c.on('remove', 36, 'implant').on('remove', 36, 'missing');
    expect(c.lines(36)).toEqual([]);
    const child = new Chart(8).add(75, 'extracted').add(75, 'space_maintainer');
    expect(child.why({ kind: 'remove', recordId: child.record(75, 'extracted').id })).toBe(
      'still_needed',
    );
  });
  it('the crown to come needs its implant to come', () => {
    const c = new Chart().add(36, 'missing').plan(36, 'implant').plan(36, 'crown');
    expect(c.why({ kind: 'remove', recordId: c.record(36, 'implant').id })).toBe('still_needed');
  });
});
