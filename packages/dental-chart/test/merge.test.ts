// Two charts of one patient merged (spec B-01a, Edge cases; slice B-01-03): both histories stay, the
// teeth on which they disagree are a dentist's question, and `settle` answers it.
import { describe, expect, it } from 'vitest';
import { conflicts, questionsOf, standing } from '../src/index.ts';
import { Chart, every, merge, refusal } from './chart.ts';

const mine = () => new Chart(40, 'a-').open('mine', '2026-11-01');
const theirs = () => new Chart(40, 'b-').open('theirs', '2026-12-01');
const asked = (c: Chart) =>
  questionsOf(c.mouth)
    .filter((q) => !q.same)
    .map((q) => q.tooth);
const of = (c: Chart, tooth: number) => {
  const found = questionsOf(c.mouth).find((q) => q.tooth === tooth);
  if (!found) throw new Error(`nothing asked of ${String(tooth)}`);
  return found;
};
const settling = (c: Chart, tooth: number | null, keep: readonly string[]) =>
  ({ kind: 'settle', recordId: c.id('settlement'), tooth, keep }) as const;

describe('what two charts disagree on', () => {
  it('is a tooth with something of one kind from both that is not the same', () => {
    const [a, b] = [mine(), theirs()];
    a.caries(16, ['O']).caries(26, ['O']).caries(36, ['O']).add(11, 'crown');
    b.add(16, 'filling', { surfaces: ['O'] })
      .caries(26, ['O'])
      .caries(46, ['O']);
    b.go({ kind: 'note', recordId: 'b-note', tooth: 11, text: 'حساس' });
    const c = merge(a, b);
    expect(asked(c)).toEqual([16]);
    expect(of(c, 16).charts).toEqual([[a.record(16, 'caries').id], [b.record(16, 'filling').id]]);
    // Said the same: no question, but one of the two may go.
    expect(of(c, 26).same).toBe(true);
    expect(c.lines(26)).toEqual(['caries O', 'caries O']);
    expect(c.mouth.records).toHaveLength(7);
    expect(c.mouth.versions.get(16)).toBe(2);
  });
  it('asks of notes, diagnoses and an extra tooth apart', () => {
    const [a, b] = [mine(), theirs()];
    a.go({ kind: 'note', recordId: 'a-note', tooth: 11, text: 'حساس' });
    b.go({ kind: 'note', recordId: 'b-note', tooth: 11, text: 'لا يؤلم' });
    for (const [c, text] of [
      [a, 'التهاب لب ردود'],
      [b, 'تموّت اللب'],
    ] as const) {
      const diagnosis = { kind: 'pulp', text, code: null, listVersion: null } as const;
      c.go({ kind: 'diagnosis', recordId: c.id('pulp'), tooth: 21, diagnosis });
    }
    a.caries(31);
    b.caries(31, ['O'], { beside: true });
    expect(asked(merge(a, b))).toEqual([11, 21]);
  });
  it('does not ask of what ended, nor once one side has nothing left', () => {
    const [a, b] = [mine(), theirs()];
    a.caries(16).add(16, 'filling', { surfaces: ['O'], status: 'done_here' });
    b.caries(16).on('remove', 16, 'caries').caries(26);
    a.plan(26, 'crown');
    const c = merge(a, b);
    expect(asked(c)).toEqual([26]);
    c.wrong(26, 'caries');
    expect(asked(c)).toEqual([]);
  });
  it('asks where a record cannot stand with what the other chart holds', () => {
    const [a, b] = [mine(), theirs()];
    a.go({
      kind: 'dentition',
      recordId: 'a-teeth',
      teeth: { dentition: 'primary', milkTeeth: [] },
    });
    b.caries(36);
    const c = merge(a, b);
    expect([...conflicts(c.mouth.records, c.mouth.teeth).values()]).toEqual([
      { reason: 'recorded_tooth_lost', tooth: 36 },
    ]);
    expect(asked(c)).toEqual([36]);
    expect(of(c, 36).charts).toEqual([[b.record(36, 'caries').id]]);
  });
  it('asks of the whole mouth: the teeth last said by each, dentures of one arch, no scaling', () => {
    const [a, b] = [mine(), theirs()];
    const teeth = (id: string, milkTeeth: number[]) =>
      ({ kind: 'dentition', recordId: id, teeth: { dentition: 'mixed', milkTeeth } }) as const;
    const wide = (
      c: Chart,
      item: 'denture' | 'scaling',
      area: 'upper' | 'lower',
      detail?: string,
    ) =>
      c.go({
        kind: 'add',
        item,
        said: { status: 'existing', ...(detail ? { detail } : {}) },
        parts: [{ recordId: c.id(item), tooth: null, beside: false, area, role: null }],
        groupId: null,
      });
    a.go(teeth('a-old', [55])).go(teeth('a-teeth', [55, 65]));
    b.go(teeth('b-old', [54])).go(teeth('b-teeth', [55, 65]));
    wide(a, 'scaling', 'upper');
    wide(b, 'scaling', 'upper');
    const same = merge(a, b, 9);
    expect(asked(same)).toEqual([]);
    wide(a, 'denture', 'upper', 'full');
    wide(a, 'denture', 'lower', 'full');
    wide(b, 'denture', 'upper', 'partial');
    b.go(teeth('b-new', [65]));
    const c = merge(a, b, 9);
    expect(asked(c)).toEqual([0]);
    const { charts } = of(c, 0);
    expect(charts.map((ids) => ids.length)).toEqual([2, 2]);
    // The first chart's teeth: the other's go, those it said before too.
    const keep = charts[0] ?? [];
    c.go(settling(c, null, keep));
    expect(c.mouth.teeth.milkTeeth).toEqual([55, 65]);
    expect(standing(c.mouth.dentitions).map((d) => d.id)).toEqual(['a-old', 'a-teeth']);
    expect(
      standing(c.mouth.records)
        .map((r) => r.values.item)
        .toSorted(),
    ).toEqual(['denture', 'denture', 'scaling', 'scaling']);
  });
  it('keeps three charts apart, whichever was merged first', () => {
    const third = () => new Chart(40, 'c-').open('third', '2026-10-01').plan(16, 'crown');
    const make = () => [mine().caries(16), theirs().add(16, 'root_canal'), third()] as const;
    const [a, b, c] = make();
    const [d, e, f] = make();
    for (const all of [merge(merge(a, b), c), merge(d, merge(e, f))]) {
      expect(asked(all)).toEqual([16]);
      expect(of(all, 16).charts.map((ids) => ids.length)).toEqual([1, 1, 1]);
      all.go(settling(all, 16, [all.record(16, 'root_canal').id]));
      expect(all.lines(16)).toEqual(['root_canal']);
      expect(questionsOf(all.mouth)).toEqual([]);
    }
  });
  it('asks again of a tooth settled before when a third chart says something else', () => {
    const c = merge(mine().caries(16), theirs().add(16, 'veneer'));
    c.go(settling(c, 16, [c.record(16, 'veneer').id]));
    const late = new Chart(40, 'c-').open('third', '2026-12-20').plan(16, 'crown');
    const all = merge(c, late);
    expect(asked(all)).toEqual([16]);
    expect(of(all, 16).charts.flat()).toHaveLength(2);
  });
});

describe('`settle`', () => {
  const disagreeing = () => merge(mine().caries(16), theirs().add(16, 'veneer'));
  it('ends what is not kept, readable and not chosen', () => {
    const c = disagreeing();
    c.go(settling(c, 16, [c.record(16, 'veneer').id]));
    expect(c.lines(16)).toEqual(['veneer']);
    const caries = c.record(16, 'caries');
    expect(caries.ended).toMatchObject({ how: 'replaced', byRecordId: null, reason: null });
    expect(caries.events.at(-1)?.command).toBe('settle');
    expect(asked(c)).toEqual([]);
  });
  it('may keep all; answered once, the second finds nothing', () => {
    const c = disagreeing();
    const before = c.mouth.versions.get(16) ?? 0;
    c.go(settling(c, 16, of(c, 16).charts.flat()));
    expect(c.lines(16)).toEqual(['caries O', 'veneer']);
    expect(c.mouth.versions.get(16)).toBe(before + 1);
    expect(asked(c)).toEqual([]);
    expect(c.why(settling(c, 16, []))).toBe('nothing_to_settle');
    expect(c.why(settling(c, 11, []))).toBe('nothing_to_settle');
  });
  it('is the dentist’s alone, and so is taking it back', () => {
    const c = disagreeing();
    c.by = 'assistant';
    expect(c.why(settling(c, 16, []))).toBe('forbidden');
    c.by = 'dentist';
    c.go(settling(c, 16, [c.record(16, 'veneer').id]));
    c.by = 'assistant';
    expect(c.why({ kind: 'undo', recordId: c.record(16, 'caries').id })).toBe('forbidden');
  });
  it('knows its records only', () => {
    const c = disagreeing();
    expect(c.why(settling(c, 16, ['nobody']))).toBe('unknown_record');
    c.caries(16, ['D']);
    expect(c.why(settling(c, 16, [c.record(16, 'caries').id]))).toBe('unknown_record');
    c.go(settling(c, 16, [c.record(16, 'veneer').id]));
    expect(c.lines(16)).toEqual(['caries D', 'veneer']);
  });
  it('gives back what a dropped treatment had ended, a plan too', () => {
    const b = theirs().caries(16, ['M']).plan(16, 'crown').done(16, 'crown');
    const c = merge(mine().add(16, 'filling', { surfaces: ['O'] }), b);
    c.go(settling(c, 16, [c.record(16, 'filling').id]));
    expect(c.lines(16)).toEqual(['caries M', 'filling O']);
  });
  it('one of two equal plans may go, and the other can be changed again', () => {
    const c = merge(mine().plan(16, 'crown'), theirs().plan(16, 'crown'));
    const [first, second] = of(c, 16).charts.flat();
    const change = { kind: 'change', recordId: first ?? '', said: { detail: 'emax' } } as const;
    expect(c.why(change)).toBe('already_recorded');
    c.go(settling(c, 16, [first ?? '']));
    expect(second).toBeDefined();
    c.go(change);
    expect(c.lines(16)).toEqual(['planned crown']);
  });
  it('drops a bridge whole, its other teeth named', () => {
    const b = theirs().add(15, 'missing');
    b.go(
      b.bridging(
        [
          [14, 'abutment'],
          [15, 'pontic'],
          [16, 'abutment'],
        ],
        'existing',
      ),
    );
    const c = merge(mine().add(15, 'veneer').add(16, 'extracted'), b);
    expect(asked(c)).toEqual([15, 16]);
    const keep = [c.record(16, 'extracted').id];
    const decided = c.ask(settling(c, 16, keep));
    expect(refusal(decided)).toBe('would_end');
    c.go(settling(c, 16, keep));
    expect(standing(c.mouth.records).some((r) => r.values.item === 'bridge')).toBe(false);
    expect(asked(c)).toEqual([15]);
  });
  it('one after another in one go', () => {
    const c = merge(mine().caries(16).caries(26), theirs().add(16, 'veneer').add(26, 'veneer'));
    c.go(settling(c, 16, [c.record(16, 'veneer').id]));
    c.go(settling(c, 26, [c.record(26, 'caries').id]));
    expect([c.lines(16), c.lines(26)]).toEqual([['veneer'], ['caries O']]);
  });
});

describe('taking back an answer', () => {
  const crownOrGone = () => merge(mine().add(16, 'crown'), theirs().add(16, 'extracted'));
  it('opens the question again, by any of its records', () => {
    for (const item of ['crown', null] as const) {
      const c = crownOrGone();
      const answer = settling(c, 16, [c.record(16, 'extracted').id]);
      c.go(answer);
      c.go({ kind: 'undo', recordId: item ? c.record(16, item).id : answer.recordId });
      expect(c.lines(16)).toEqual(['crown', 'extracted']);
      expect(asked(c)).toEqual([16]);
    }
  });
  it('of a record on a disputed tooth is no new conflict', () => {
    const c = crownOrGone().wrong(16, 'extracted');
    c.on('undo', 16, 'extracted');
    expect(c.lines(16)).toEqual(['crown', 'extracted']);
    // What is new there is still asked of the mouth.
    expect(c.why(c.adding(16, 'veneer'))).toBe('no_tooth');
  });
  it('after signing, as wrong with a reason', () => {
    const c = crownOrGone();
    const answer = settling(c, 16, [c.record(16, 'extracted').id]);
    c.go(answer);
    expect(c.why({ kind: 'remove', recordId: answer.recordId })).toBe('not_allowed');
    expect(c.why({ kind: 'mark_wrong', recordId: answer.recordId, reason: 'خطأ' })).toBe(
      'not_allowed',
    );
    c.open('later', '2026-12-30');
    c.go({ kind: 'mark_wrong', recordId: answer.recordId, reason: 'أُبقي الخطأ' });
    expect(c.lines(16)).toEqual(['crown', 'extracted']);
    expect(asked(c)).toEqual([16]);
    expect(c.mouth.settlements[0]?.ended).toMatchObject({ how: 'wrong', reason: 'أُبقي الخطأ' });
    c.go(settling(c, 16, [c.record(16, 'crown').id]));
    expect(c.lines(16)).toEqual(['crown']);
  });
});

describe('after an answer that keeps both', () => {
  it.each(['undo', 'mark_wrong'] as const)(
    'a note that replaced them, then %s: both are back',
    (how) => {
      for (const isAnswered of [false, true]) {
        const [a, b] = [mine(), theirs()];
        a.go({ kind: 'note', recordId: 'n1', tooth: 11, text: 'حساس' });
        b.go({ kind: 'note', recordId: 'n2', tooth: 11, text: 'لا يؤلم' });
        const c = merge(a, b);
        if (isAnswered) c.go(settling(c, 11, ['n1', 'n2']));
        c.go({ kind: 'note', recordId: 'n3', tooth: 11, text: 'للمراقبة' });
        if (how === 'undo') c.go({ kind: how, recordId: 'n3' });
        else c.open('later', '2026-12-29').go({ kind: how, recordId: 'n3', reason: 'خطأ' });
        expect(standing(c.mouth.notes).map((n) => n.id)).toEqual(['n1', 'n2']);
        expect(asked(c)).toEqual(isAnswered ? [] : [11]);
      }
    },
  );
  it('a treatment of both that is taken back leaves both', () => {
    const c = merge(
      mine().caries(16).add(26, 'crown', { status: 'done_here' }),
      theirs()
        .add(16, 'filling', { surfaces: ['O'], status: 'done_here' })
        .add(26, 'crown', { status: 'done_here', detail: 'emax' }),
    );
    c.go(settling(c, 16, of(c, 16).charts.flat())).go(settling(c, 26, of(c, 26).charts.flat()));
    c.add(16, 'crown').on('undo', 16, 'crown');
    expect(c.lines(16)).toEqual(['caries O', 'filling O']);
    c.add(26, 'extracted', { status: 'done_here' });
    expect(c.lines(26)).toEqual(['extracted']);
    c.on('undo', 26, 'extracted');
    expect(c.lines(26)).toEqual(['crown', 'crown']);
  });
  it('what the dropped one had ended is treated by the kept one', () => {
    const b = theirs().add(16, 'crown', { status: 'done_here' });
    const c = merge(
      mine()
        .caries(16)
        .add(16, 'filling', { surfaces: ['O'] }),
      b,
    );
    c.go(settling(c, 16, [c.record(16, 'crown').id]));
    expect(c.lines(16)).toEqual(['crown']);
  });
});

describe('several merges', () => {
  const teeth = (id: string, milkTeeth: number[]) =>
    ({ kind: 'dentition', recordId: id, teeth: { dentition: 'mixed', milkTeeth } }) as const;
  const chart = (tag: string, day: string) => new Chart(9, `${tag}-`).open(`visit-${tag}`, day);
  const twoSaying = () =>
    merge(
      chart('a', '2026-10-01').go(teeth('A', [55, 65])),
      chart('b', '2026-10-02').go(teeth('B', [55])),
      9,
    );
  it('of the kind of teeth, what is kept stands and what is dropped goes with what it covered', () => {
    const first = twoSaying();
    first.open('between', '2026-12-28').go(teeth('P', [65]));
    const all = merge(first, chart('c', '2026-09-01').go(teeth('C', [54])), 9);
    all.go(settling(all, null, ['A']));
    expect(standing(all.mouth.dentitions).map((d) => d.id)).toEqual(['A']);
    expect(all.mouth.teeth.milkTeeth).toEqual([55, 65]);

    const both = twoSaying();
    both.go(settling(both, null, ['A', 'B']));
    const last = merge(both, chart('c', '2026-09-01').go(teeth('C', [54])), 9);
    expect(of(last, 0).charts).toEqual([['B'], ['C']]);
    last.go(settling(last, null, ['C']));
    expect(last.mouth.teeth.milkTeeth).toEqual([54]);
    last.go({ kind: 'undo', recordId: 'B' });
    expect(standing(last.mouth.dentitions).map((d) => d.id)).toEqual(['C', 'A', 'B']);
  });
  it('what was recorded after the first is of the kept chart', () => {
    const first = merge(mine().caries(16), theirs().add(16, 'veneer'));
    first.open('between', '2026-12-28').add(16, 'steel_crown');
    const third = new Chart(40, 'c-').open('third', '2026-10-01').plan(16, 'crown');
    const all = merge(first, third);
    expect(of(all, 16).charts).toEqual([
      [all.record(16, 'steel_crown').id],
      [all.record(16, 'veneer').id],
      [all.record(16, 'crown').id],
    ]);
  });
  it('an answer given in two other charts says nothing of these two', () => {
    const ab = merge(mine().caries(16), theirs().add(16, 'veneer'));
    const note = (tag: string) => {
      const c = new Chart(40, `${tag}-`).open(`visit-${tag}`, '2026-10-01');
      return c.go({ kind: 'note', recordId: tag, tooth: 16, text: tag });
    };
    const cd = merge(note('c'), note('d')).open('now-cd', '2026-12-28');
    cd.go(settling(cd, 16, ['d']));
    const all = merge(ab, cd);
    expect(of(all, 16).charts).toEqual([
      [all.record(16, 'caries').id],
      [all.record(16, 'veneer').id],
    ]);
  });
});

it('a change of what was written last before the merge still treats its own caries', () => {
  const filled = { surfaces: ['O'], status: 'done_here' } as const;
  const a = mine().caries(16).open('mine', '2026-12-05').add(16, 'filling', filled);
  const own = a.record(16, 'filling').id;
  a.go({ kind: 'change', recordId: own, said: { surfaces: ['O', 'D'] } });
  const c = merge(a, theirs().add(16, 'filling', filled)).open('mine', '2026-12-05');
  c.go({ kind: 'change', recordId: own, said: { surfaces: ['O', 'M', 'D'] } });
  expect(c.record(16, 'caries').ended?.byRecordId).toBe(own);
  c.go({ kind: 'remove', recordId: own });
  expect(c.lines(16)).toEqual(['caries O', 'filling O']);
});

describe('a command made before the merge', () => {
  it.each([
    ['earlier', '2026-10-01'],
    ['later', '2026-12-20'],
  ])('is stale where the other chart wrote %s, though its own was the last', (_when, day) => {
    const a = mine().caries(16).caries(26);
    const own = a.mouth.events.map((e) => e.commandId);
    const b = new Chart(40, 'b-').open('theirs', day).add(16, 'veneer');
    const c = merge(a, b);
    const base = new Map([
      [16, 1],
      [26, 1],
    ]);
    const next = (tooth: number) =>
      c.ask(c.adding(tooth, 'caries', { surfaces: ['D'] }), { baseVersions: base, after: own });
    expect(refusal(next(16))).toBe('stale_tooth');
    expect(refusal(next(26))).toBeUndefined();
  });
});

describe('`set_aside`', () => {
  it('takes off this visit’s version and says why', () => {
    const c = mine().caries(47);
    const { id: recordId } = c.record(47, 'caries');
    c.go({ kind: 'set_aside', recordId }).add(47, 'crown');
    expect(c.lines(47)).toEqual(['crown']);
    const held = c.record(47, 'caries');
    expect(held.ended?.how).toBe('undone');
    expect(held.events.at(-1)?.command).toBe('set_aside');
    c.on('undo', 47, 'caries');
    expect(c.lines(47)).toEqual(['caries O', 'crown']);
    c.open('later', '2026-12-02');
    expect(refusal(c.ask({ kind: 'set_aside', recordId }, { baseVersions: every(c.mouth) }))).toBe(
      'not_allowed',
    );
  });
});
