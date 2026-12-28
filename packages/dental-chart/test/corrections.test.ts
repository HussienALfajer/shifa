// What a correction, an undo or a mistake taken back does to the records around it: the findings of
// the slice's review (docs/slices/B-01-02-chart-core.md).
import { describe, expect, it } from 'vitest';
import { mouthOf, mouthOn, type Said, standing, teethIn } from '../src/index.ts';
import { Chart, line } from './chart.ts';

const first = (age: number | null = 40) => new Chart(age).open('first', '2026-12-01');
const DONE = { status: 'done_here' } as const;
const second = (c: Chart) => c.open('second', '2026-12-20');
/** Changes what stands of an item, asking nothing. */
function change(
  c: Chart,
  tooth: number,
  item: Parameters<Chart['record']>[1],
  said: Partial<Said>,
) {
  const r = c.mouth.records.find(
    (x) => x.tooth === tooth && x.values.item === item && x.ended === null,
  );
  if (!r) throw new Error(`no ${item}`);
  const command = { kind: 'change', recordId: r.id, said } as const;
  expect(c.why(command)).toBeUndefined();
  return c.go(command);
}

describe('a detail corrected later', () => {
  it('ends nothing recorded after the treatment', () => {
    const crown = first().add(16, 'crown').caries(16, ['M']).plan(16, 'crown');
    change(crown, 16, 'crown', { detail: 'zirconia' });
    expect(crown.lines(16)).toEqual(['caries M', 'crown', 'planned crown']);
    const filling = first()
      .add(36, 'filling', { surfaces: ['O'] })
      .caries(36, ['O']);
    change(filling, 36, 'filling', { detail: 'amalgam' });
    expect(filling.lines(36)).toEqual(['caries O', 'filling O']);
  });
  it('nor does its day', () => {
    const c = first().add(36, 'implant', DONE).add(36, 'crown', DONE);
    change(c, 36, 'implant', { doneOn: '2026-11-01' });
    expect(c.lines(36)).toEqual(['crown', 'implant']);
  });
  it('but its day reaches what was found before it', () => {
    const c = first().caries(16).open('second', '2026-12-20');
    c.add(16, 'crown', { ...DONE, doneOn: '2026-11-20' });
    expect(c.lines(16)).toEqual(['caries O', 'crown']);
    const { id: recordId } = c.record(16, 'crown');
    const command = { kind: 'change', recordId, said: { doneOn: '2026-12-10' } } as const;
    expect(c.why(command)).toBe('would_end');
    expect(c.go(command).lines(16)).toEqual(['crown']);
  });
  it('and a surface it gains is treated now', () => {
    const c = first().add(36, 'filling', { ...DONE, surfaces: ['O'] });
    c.caries(36, ['O', 'M']);
    c.go({
      kind: 'change',
      recordId: c.record(36, 'filling').id,
      said: { surfaces: ['O', 'M'] },
    });
    expect(c.lines(36)).toEqual(['caries O', 'filling OM']);
  });
  it('nor does what is taken back end what was brought back beside it', () => {
    const c = first().plan(16, 'crown').on('remove', 16, 'crown').add(16, 'crown');
    c.go({ kind: 'undo', recordId: c.mouth.records[0]?.id ?? '' });
    expect(c.lines(16)).toEqual(['crown', 'planned crown']);
    c.add(16, 'extracted', DONE).on('remove', 16, 'extracted');
    expect(c.lines(16)).toEqual(['crown', 'planned crown']);
  });
  it('does not let it end again what a later record had ended', () => {
    const c = first().add(16, 'crown').plan(16, 'crown').plan(16, 'extracted');
    change(c, 16, 'crown', { detail: 'metal' });
    c.on('remove', 16, 'extracted');
    expect(c.lines(16)).toEqual(['crown', 'planned crown']);
  });
});

describe('a record treated on some of its surfaces', () => {
  const treated = () =>
    first()
      .caries(36, ['M', 'O'])
      .add(36, 'filling', { ...DONE, surfaces: ['O'] });

  it('gets each back when what treated it is taken off, the first or the last', () => {
    const c = treated();
    const { id: recordId } = c.record(36, 'filling');
    c.add(36, 'filling', { ...DONE, surfaces: ['M'] });
    expect(c.lines(36)).toEqual(['filling M', 'filling O']);
    c.go({ kind: 'remove', recordId });
    expect(c.lines(36)).toEqual(['caries O', 'filling M']);
  });
  it('keeps them through a change of its detail', () => {
    const c = change(treated(), 36, 'caries', { detail: 'deep' });
    expect(c.lines(36)).toEqual(['caries M', 'filling O']);
    expect(c.on('remove', 36, 'filling').lines(36)).toEqual(['caries MO']);
    const later = change(treated(), 36, 'caries', { surfaces: ['M', 'D'] });
    expect(second(later).wrong(36, 'filling').lines(36)).toEqual(['caries MDO']);
  });
  it('has a treated surface again when it is named again, and the filling stays', () => {
    const c = change(treated(), 36, 'caries', { surfaces: ['O'] });
    expect(c.lines(36)).toEqual(['caries O', 'filling O']);
    // Found after the filling, it is not ended by a word about it.
    change(c, 36, 'filling', { detail: 'composite' });
    expect(c.lines(36)).toEqual(['caries O', 'filling O']);
    c.on('undo', 36, 'filling').on('undo', 36, 'caries');
    expect(c.lines(36)).toEqual(['caries M', 'filling O']);
  });
  it('named again on one of two that one filling took, keeps the other for its return', () => {
    const c = first().caries(36, ['M', 'O', 'D']);
    c.add(36, 'filling', { ...DONE, surfaces: ['M', 'O'] });
    change(c, 36, 'caries', { surfaces: ['D', 'M'] });
    expect(c.lines(36)).toEqual(['caries DM', 'filling MO']);
    change(c, 36, 'filling', { doneOn: '2026-11-30' });
    c.on('undo', 36, 'filling');
    expect(c.lines(36)).toEqual(['caries DM', 'filling MO']);
    const off = mouthOf(c.mouth.events, 40);
    expect(c.on('remove', 36, 'filling').lines(36)).toEqual(['caries DMO']);
    c.mouth = off;
    expect(c.on('undo', 36, 'caries').lines(36)).toEqual(['caries D', 'filling MO']);
  });
  it('and is whole again where the filling is gone by the time that is taken back', () => {
    const c = change(treated(), 36, 'caries', { surfaces: ['M', 'O', 'D'] });
    c.on('remove', 36, 'filling').on('undo', 36, 'caries');
    expect(c.lines(36)).toEqual(['caries MO']);
  });
  it('as a plan, is done only where it was still to do', () => {
    const c = first().plan(36, 'filling', { surfaces: ['M', 'O'] });
    const { id: recordId } = c.record(36, 'filling');
    second(c).add(36, 'filling', { ...DONE, surfaces: ['O'] });
    const other = c.record(36, 'filling').id;
    c.go({ kind: 'mark_done', recordId, doneOn: null }).go({ kind: 'remove', recordId: other });
    expect(c.lines(36)).toEqual(['filling M']);
  });
});

describe('what goes back to what it was', () => {
  it('is treated by what was done meanwhile', () => {
    for (const kind of ['remove', 'undo'] as const) {
      const c = second(first().plan(36, 'filling', { surfaces: ['O'] })).done(36, 'filling');
      const { id: recordId } = c.record(36, 'filling');
      c.add(36, 'crown', DONE).go({ kind, recordId });
      expect(c.lines(36)).toEqual(['crown']);
    }
    const c = first().caries(36, ['O']);
    change(c, 36, 'caries', { surfaces: ['M'] });
    c.add(36, 'filling', { ...DONE, surfaces: ['M', 'O'] }).on('undo', 36, 'caries');
    expect(c.lines(36)).toEqual(['filling MO']);
  });
  it('one step only, also after another visit wrote on it before that step', () => {
    const c = second(first().plan(46, 'crown'));
    change(c, 46, 'crown', { detail: 'zirconia' });
    c.open('first', '2026-12-01').done(46, 'crown').on('undo', 46, 'crown');
    expect(c.lines(46)).toEqual(['planned crown']);
    expect(c.why({ kind: 'undo', recordId: c.record(46, 'crown').id })).toBe('changed_elsewhere');
  });
});

describe('a bridge', () => {
  const units = [
    [16, 'abutment'],
    [15, 'pontic'],
    [14, 'abutment'],
  ] as const;
  const bridged = (status: 'planned' | 'existing') => {
    const c = first().add(15, 'missing');
    return c.go(c.bridging(units, status));
  };
  const all = (c: Chart) => units.map(([tooth]) => c.lines(tooth));

  it('named by one of its units is removed, done and ended whole', () => {
    expect(all(bridged('planned').on('remove', 15, 'bridge'))).toEqual([[], ['missing'], []]);
    const done = second(bridged('planned')).done(14, 'bridge');
    expect(all(done)).toEqual([['bridge'], ['bridge', 'missing'], ['bridge']]);
    const wrong = second(bridged('existing')).wrong(16, 'bridge');
    expect(all(wrong)).toEqual([[], ['missing'], []]);
  });
  it('is stale where another of its teeth moved', () => {
    const c = bridged('planned');
    const { id: recordId } = c.record(14, 'bridge');
    const baseVersions = new Map([...c.mouth.versions, [16, 0]] as const);
    const asked = c.ask({ kind: 'remove', recordId }, { baseVersions });
    expect(asked).toEqual({ refused: { code: 'stale_tooth', teeth: [16] } });
  });
});

describe('a draft finished on the next day', () => {
  it('fills and crowns the caries found in the same visit', () => {
    const c = first();
    c.today = '2026-12-02';
    c.caries(36).add(36, 'filling', { ...DONE, surfaces: ['O'] });
    c.plan(46, 'crown').caries(46).done(46, 'crown');
    expect([c.lines(36), c.lines(46)]).toEqual([['filling O'], ['crown']]);
    expect(c.record(36, 'caries').since).toBe('2026-12-01');
  });
});

describe('one of several', () => {
  it('note stands on a tooth, also when the one between is taken back', () => {
    const note = (recordId: string) =>
      ({ kind: 'note', recordId, tooth: 36, text: `ملاحظة ${recordId}` }) as const;
    const texts = (c: Chart) => standing(c.mouth.notes).map((n) => n.id);
    const own = first().go(note('a')).go(note('b')).go(note('c'));
    expect(texts(own.go({ kind: 'undo', recordId: 'b' }))).toEqual(['c']);
    expect(texts(own.go({ kind: 'undo', recordId: 'c' }))).toEqual(['a']);
    const later = first().go(note('a'));
    second(later).go(note('b')).open('third', '2026-12-27').go(note('c'));
    later.go({ kind: 'mark_wrong', recordId: 'b', reason: 'خطأ' });
    expect(texts(later)).toEqual(['c']);
  });
  it('tooth of a command ends its own records, not the one beside it', () => {
    const c = first().caries(11).caries(11, ['O'], { beside: true });
    const part = (beside: boolean) =>
      ({ recordId: `f${String(beside)}`, tooth: 11, beside, area: null, role: null }) as const;
    const said = { ...DONE, surfaces: ['O'] } as const;
    const parts = [part(false), part(true)];
    c.go({ kind: 'add', item: 'filling', said, parts, groupId: null });
    c.go({ kind: 'remove', recordId: 'ftrue' });
    const left = standing(c.mouth.records).map((r) => [line(r.values), r.beside]);
    expect(left).toEqual([
      ['caries O', true],
      ['filling O', false],
    ]);
  });
  it('area too', () => {
    const c = first();
    const scale = (status: 'planned' | 'done_here') => {
      const parts = (['q1', 'q2'] as const).map((area) => ({
        ...{ recordId: `${status} ${area}`, tooth: null, beside: false, area, role: null },
      }));
      c.go({ kind: 'add', item: 'scaling', said: { status }, parts, groupId: null });
    };
    scale('planned');
    scale('done_here');
    c.go({ kind: 'remove', recordId: 'done_here q2' });
    const ids = standing(c.mouth.records).map((r) => r.id);
    expect(ids).toEqual(['planned q2', 'done_here q1']);
  });
});

describe('an earlier day', () => {
  const on = (c: Chart, day: string) =>
    standing(mouthOn(c.mouth, day).records).map((r) => [line(r.values), r.values.detail]);

  it('shows a plan as it was then', () => {
    const c = first().plan(36, 'filling', { surfaces: ['O'], detail: 'amalgam' });
    change(second(c), 36, 'filling', { surfaces: ['M', 'O'], detail: 'composite' });
    expect(on(c, '2026-12-05')).toEqual([['planned filling O', 'amalgam']]);
    expect(on(c, '2026-12-20')).toEqual([['planned filling MO', 'composite']]);
    expect(c.record(36, 'filling').since).toBe('2026-12-01');
  });
  it('also where a surface treated since is planned again', () => {
    const c = first()
      .plan(36, 'filling', { surfaces: ['M', 'O'] })
      .add(36, 'filling', { ...DONE, surfaces: ['O'] });
    change(second(c), 36, 'filling', { surfaces: ['M', 'O'] });
    const lines = (day: string) => on(c, day).map(([l]) => l);
    expect(lines('2026-12-05')).toEqual(['planned filling M', 'filling O']);
    expect(lines('2026-12-20')).toEqual(['planned filling MO', 'filling O']);
  });
  it('and a treatment from the day last said of it', () => {
    const c = second(first()).add(16, 'crown', { ...DONE, doneOn: '2026-12-10' });
    change(c, 16, 'crown', { doneOn: '2026-12-18' });
    expect([on(c, '2026-12-12'), on(c, '2026-12-18')]).toEqual([[], [['crown', null]]]);
  });
  it('keeps the day a plan ended another, whatever is said of it later', () => {
    const c = first().plan(24, 'veneer').plan(24, 'extracted');
    change(second(c), 24, 'extracted', { reason: 'gum_mobility' });
    expect(on(c, '2026-12-05')).toEqual([['planned extracted', null]]);
  });
});

describe('the teeth that stand', () => {
  it('keep the place of a lost milk tooth for what its gap waits for', () => {
    const c = first(5).add(61, 'extracted', DONE).plan(61, 'space_maintainer');
    c.mouth = mouthOf(c.mouth.events, 6);
    expect(teethIn(c.mouth.teeth)).toContain(61);
    expect(c.done(61, 'space_maintainer').lines(61)).toEqual(['extracted', 'space_maintainer']);
  });
  it('are not taken back under a record that would lose its tooth', () => {
    const c = first(9);
    const say = (recordId: string, milkTeeth: number[]) =>
      c.go({ kind: 'dentition', recordId, teeth: { dentition: 'mixed', milkTeeth } });
    say('one', [85, 84, 83]);
    say('two', [84, 83]).plan(45, 'filling', { surfaces: ['O'] });
    expect(c.why({ kind: 'undo', recordId: 'two' })).toBe('recorded_tooth_lost');
  });
});

describe('a treatment of long ago', () => {
  it('does not take the place of a newer one of ours', () => {
    const c = second(first().add(36, 'filling', { ...DONE, surfaces: ['O'] }));
    const old = { status: 'elsewhere', doneOn: '2020-01-01' } as const;
    expect(c.why(c.adding(36, 'filling', { ...old, surfaces: ['O'] }))).toBe('already_recorded');
    c.add(36, 'filling', { ...old, surfaces: ['O', 'M'] });
    expect(c.lines(36)).toEqual(['filling M', 'filling O']);
  });
});

describe('what another visit found to be wrong', () => {
  it('stays wrong, whatever its own visit takes back', () => {
    const c = first();
    const part = (tooth: number) =>
      ({ recordId: `v${String(tooth)}`, tooth, beside: false, area: null, role: null }) as const;
    const parts = [part(16), part(26)];
    c.go({ kind: 'add', item: 'fluoride_varnish', said: DONE, parts, groupId: null });
    second(c).wrong(16, 'fluoride_varnish').open('first', '2026-12-01');
    for (const recordId of ['v16', 'v26']) {
      expect(c.why({ kind: 'undo', recordId })).toBe('already_ended');
    }
    expect(c.on('remove', 26, 'fluoride_varnish').lines(26)).toEqual([]);
    expect(c.record(16, 'fluoride_varnish').ended?.how).toBe('wrong');
  });
});

describe('a chart with more than a mouth collects', () => {
  const AREAS_OF = ['mouth', 'upper', 'lower', 'q1', 'q2', 'q3', 'q4'] as const;
  const wide = (c: Chart, item: 'scaling' | 'fluoride_varnish') => {
    const places =
      item === 'scaling'
        ? AREAS_OF.map((area) => ({ tooth: null, beside: false, area }))
        : teethIn(c.mouth.teeth).flatMap((tooth) =>
            [false, true].map((beside) => ({ tooth, beside, area: null })),
          );
    const parts = places.map((at) => ({ ...at, recordId: c.id('r'), role: null }));
    return { kind: 'add', item, said: DONE, parts, groupId: null } as const;
  };
  it('takes no more, and an undo on it holds nobody up', () => {
    const c = first();
    const varnish = wide(c, 'fluoride_varnish');
    c.go(wide(c, 'fluoride_varnish')).go(varnish);
    // Written straight into the mouth: hundreds of decisions take a while.
    const one = c.mouth.events.length;
    c.go(wide(c, 'scaling'));
    const scaling = c.mouth.events.slice(one);
    const events = [...c.mouth.events];
    for (let i = 0; events.length + 300 < 5000; i++) {
      const copy = (id: string) => `${id}-${String(i)}`;
      const own = { commandId: copy('c') };
      events.push(
        ...scaling.map((e) => ({ ...e, ...own, id: copy(e.id), recordId: copy(e.recordId) })),
      );
    }
    c.mouth = mouthOf(events, 40);
    const recordId = varnish.parts[0]?.recordId ?? '';
    const from = performance.now();
    c.go({ kind: 'undo', recordId });
    expect(performance.now() - from).toBeLessThan(1500);
    const more = events.slice(-(5000 - c.mouth.events.length)).map(again);
    c.mouth = mouthOf([...c.mouth.events, ...more], 40);
    expect(c.why(wide(c, 'scaling'))).toBe('chart_full');
  });
  const again = (e: Chart['mouth']['events'][number]) => ({
    ...e,
    id: `${e.id}-again`,
    recordId: `${e.recordId}-again`,
  });
});
