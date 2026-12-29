// Records over the visits that write them (spec B-01a criteria 3, 4, 12, 17, 20; the plan's critique).
import { describe, expect, it } from 'vitest';
import { allowedOn, inForce, mouthOf } from '../src/index.ts';
import { Chart, every, refusal } from './chart.ts';

const first = () => new Chart().open('first', '2026-12-01');

describe('«تم اليوم»', () => {
  it('is the same record with its day', () => {
    const c = first().plan(46, 'root_canal');
    const { id } = c.record(46, 'root_canal');
    c.open('second', '2026-12-22').done(46, 'root_canal');
    expect(c.record(46, 'root_canal')).toMatchObject({
      id,
      since: '2026-12-22',
      values: { status: 'done_here', doneOn: '2026-12-22' },
      ended: null,
    });
    expect(c.mouth.records).toHaveLength(1);
  });
  it('takes an earlier day and no later one, and the visit’s own by default', () => {
    const c = first().plan(46, 'crown').open('second', '2026-12-22');
    c.today = '2026-12-23';
    expect(c.why(c.doing(46, 'crown', '2026-12-24'))).toBe('future_date');
    expect(c.why(c.doing(46, 'crown', '1899-12-31'))).toBe('not_allowed');
    c.done(46, 'crown');
    expect(c.record(46, 'crown').values.doneOn).toBe('2026-12-22');
    c.on('undo', 46, 'crown').done(46, 'crown', '2026-12-10');
    expect(c.record(46, 'crown').values.doneOn).toBe('2026-12-10');
  });
  it('done by the other doctor is not said to be done here', () => {
    const c = first().plan(46, 'crown', { referred: true });
    c.done(46, 'crown');
    expect(c.record(46, 'crown').values).toMatchObject({ status: 'elsewhere', referred: true });
  });
  it('is refused where the plan cannot be carried out any more, or is no plan', () => {
    const c = first().plan(36, 'extracted').plan(36, 'implant').plan(36, 'crown');
    expect(c.why(c.doing(36, 'crown'))).toBeUndefined();
    c.done(36, 'extracted');
    expect(c.why(c.doing(36, 'crown'))).toBe('no_tooth');
    expect(c.why(c.doing(36, 'extracted'))).toBe('not_allowed');
  });
});

describe('undo', () => {
  it('goes one step further back each time', () => {
    const c = first().caries(36, ['O']);
    const { id: recordId } = c.record(36, 'caries');
    c.go({ kind: 'change', recordId, said: { detail: 'deep' } });
    c.go({ kind: 'change', recordId, said: { surfaces: ['O', 'M'] } });
    c.go({ kind: 'undo', recordId });
    expect(c.record(36, 'caries').values).toMatchObject({ surfaces: ['O'], detail: 'deep' });
    c.go({ kind: 'undo', recordId });
    expect(c.record(36, 'caries').values.detail).toBeNull();
    c.go({ kind: 'undo', recordId });
    expect(c.record(36, 'caries').ended?.how).toBe('undone');
    expect(c.why({ kind: 'undo', recordId })).toBe('nothing_to_undo');
  });
  it('brings back what was removed, with what it had ended', () => {
    const c = first().caries(36).add(36, 'crown', { status: 'done_here' });
    c.on('remove', 36, 'crown');
    expect(c.lines(36)).toEqual(['caries O']);
    c.on('undo', 36, 'crown');
    expect(c.lines(36)).toEqual(['crown']);
    c.on('undo', 36, 'crown');
    expect(c.lines(36)).toEqual(['caries O']);
  });
  it('does not bring back a filling to a tooth that is gone since', () => {
    const c = first()
      .add(36, 'filling', { surfaces: ['O'] })
      .on('remove', 36, 'filling');
    c.add(36, 'extracted');
    expect(c.why({ kind: 'undo', recordId: c.record(36, 'filling').id })).toBe('no_tooth');
  });
  it('of one tooth of several takes back the one command', () => {
    const c = first();
    const part = (tooth: number) =>
      ({ recordId: c.id('v'), tooth, beside: false, area: null, role: null }) as const;
    c.go({
      kind: 'add',
      item: 'fluoride_varnish',
      said: { status: 'done_here' },
      parts: [part(16), part(26)],
      groupId: null,
    });
    c.on('undo', 26, 'fluoride_varnish');
    expect([...c.lines(16), ...c.lines(26)]).toEqual([]);
  });
});

describe('a record of another visit', () => {
  it('is not changed nor taken off, but ended as wrong with a reason, and what it ended returns', () => {
    const c = first().caries(24).add(24, 'extracted', { status: 'done_here' });
    c.open('second', '2026-12-28');
    const { id: recordId } = c.record(24, 'extracted');
    expect(c.why({ kind: 'remove', recordId })).toBe('not_allowed');
    expect(c.why({ kind: 'change', recordId, said: { status: 'elsewhere' } })).toBe('not_allowed');
    c.wrong(24, 'extracted');
    expect(c.lines(24)).toEqual(['caries O']);
    expect(c.record(24, 'extracted')).toMatchObject({
      ended: { how: 'wrong', on: '2026-12-28', reason: 'السن المقصود غيره' },
      values: { status: 'done_here' },
    });
    expect(c.why({ kind: 'mark_wrong', recordId, reason: 'x' })).toBe('already_ended');
  });
  it('is ended as wrong also after something took its place', () => {
    const c = first().add(24, 'filling', { surfaces: ['O'], status: 'done_here' });
    c.open('second', '2026-12-28').add(24, 'extracted', { status: 'done_here' });
    c.wrong(24, 'filling');
    expect(c.record(24, 'filling').ended?.how).toBe('wrong');
    expect(c.lines(24)).toEqual(['extracted']);
  });
  it('in its own visit is taken off, not ended as wrong', () => {
    const c = first().caries(24);
    const { id: recordId } = c.record(24, 'caries');
    expect(c.why({ kind: 'mark_wrong', recordId, reason: 'x' })).toBe('not_allowed');
  });
  it('a plan is changed and done from another visit, and taken back to what it was', () => {
    const c = first().plan(46, 'crown').open('second', '2026-12-28');
    const { id: recordId } = c.record(46, 'crown');
    c.go({ kind: 'change', recordId, said: { detail: 'zirconia' } }).done(46, 'crown');
    c.go({ kind: 'change', recordId, said: { doneOn: '2026-12-20' } });
    expect(c.record(46, 'crown').values.doneOn).toBe('2026-12-20');
    c.go({ kind: 'remove', recordId });
    expect(c.record(46, 'crown').values).toMatchObject({ status: 'planned', detail: null });
    // The first visit, still open, no longer takes off what another wrote on.
    c.done(46, 'crown').open('first', '2026-12-28');
    expect(c.why({ kind: 'remove', recordId })).toBe('changed_elsewhere');
  });
  it('says what may be done with it', () => {
    const c = first().plan(46, 'crown').caries(46);
    const plan = () => c.record(46, 'crown');
    const at = (visitId: string | null, by: 'dentist' | 'assistant' = 'dentist') => ({
      visitId,
      by,
    });
    expect(allowedOn(plan(), at('first'))).toEqual(['change', 'remove', 'mark_done']);
    expect(allowedOn(plan(), at('second'))).toEqual(['change', 'mark_done', 'mark_wrong']);
    expect(allowedOn(plan(), at('second', 'assistant'))).toEqual(['change', 'mark_done']);
    expect(allowedOn(c.record(46, 'caries'), at('second'))).toEqual(['mark_wrong']);
    expect(allowedOn(plan(), at(null))).toEqual([]);
    c.open('second', DAY2).done(46, 'crown');
    expect(allowedOn(plan(), at('second'))).toEqual(['change', 'remove', 'mark_wrong']);
    expect(allowedOn(c.record(46, 'caries'), at('second'))).toEqual(['mark_wrong']);
  });
});
const DAY2 = '2026-12-28';

describe('two on one mouth', () => {
  it('an unknown record, a used id', () => {
    const c = first().caries(36);
    expect(c.why({ kind: 'remove', recordId: 'other' })).toBe('unknown_record');
    const { id } = c.record(36, 'caries');
    expect(c.why(c.adding(37, 'watch', { id }))).toBe('id_taken');
  });
  it('the same tooth moved since is stale, another tooth is not', () => {
    const c = first();
    const seen = every(c.mouth);
    c.caries(36);
    const on = (tooth: number) => refusal(c.ask(c.adding(tooth, 'watch'), { baseVersions: seen }));
    expect(on(36)).toBe('stale_tooth');
    expect(on(37)).toBeUndefined();
  });
  it('a command made after another of its device takes that one’s result as its base', () => {
    const c = first();
    const seen = every(c.mouth);
    c.caries(36);
    const mine = c.mouth.events.at(-1)?.commandId ?? '';
    const next = () => c.ask(c.adding(36, 'watch'), { baseVersions: seen, after: [mine] });
    expect(refusal(next())).toBeUndefined();
    c.add(36, 'fracture');
    expect(refusal(next())).toBe('stale_tooth');
  });
});

describe('the assistant', () => {
  it('records and undoes, but neither writes nor takes back the dentist’s words and judgements', () => {
    const c = first().caries(24).open('second', DAY2).wrong(24, 'caries');
    const note = { kind: 'note', recordId: 'note', tooth: 36, text: 'ملاحظة' } as const;
    c.go(note);
    c.by = 'assistant';
    expect(c.why({ ...note, recordId: 'other', text: 'أخرى' })).toBe('forbidden');
    expect(c.why({ kind: 'remove', recordId: 'note' })).toBe('forbidden');
    expect(c.why({ kind: 'undo', recordId: 'note' })).toBe('forbidden');
    expect(c.why({ kind: 'undo', recordId: c.record(24, 'caries').id })).toBe('forbidden');
    c.caries(36).on('remove', 36, 'caries');
    expect(c.lines(36)).toEqual([]);
  });
});

describe('notes and diagnoses', () => {
  it('one note stands on a tooth, and the one before it stays readable', () => {
    const c = first();
    const note = (recordId: string, text: string) =>
      ({ kind: 'note', recordId, tooth: 36, text }) as const;
    c.go(note('a', 'حساس للبارد')).go(note('a', 'حساس للبارد والحلو'));
    expect(c.mouth.notes.map((n) => [n.values.text, n.version])).toEqual([
      ['حساس للبارد والحلو', 2],
    ]);
    c.open('second', DAY2).go(note('b', 'زال الحس'));
    expect(c.mouth.notes.map((n) => n.ended?.byRecordId ?? null)).toEqual(['b', null]);
    expect(c.why(note('a', 'x'))).toBe('already_ended');
    c.go({ kind: 'undo', recordId: 'b' });
    expect(c.mouth.notes.map((n) => n.ended?.how ?? null)).toEqual([null, 'undone']);
  });
  it('several diagnoses stand side by side', () => {
    const c = first();
    const say = (recordId: string, text: string) =>
      ({
        kind: 'diagnosis',
        recordId,
        tooth: 36,
        diagnosis: { code: null, listVersion: null, kind: 'pulp', text },
      }) as const;
    c.go(say('a', 'التهاب لب')).go(say('b', 'خراج'));
    expect(c.mouth.diagnoses).toHaveLength(2);
    expect(c.why(say('c', 'خراج'))).toBe('already_recorded');
  });
});

describe('the events', () => {
  it('are only added to, each the next version of its record', () => {
    const c = first().caries(36);
    const steps = [
      () => c.add(36, 'crown', { status: 'done_here' }),
      () => c.on('remove', 36, 'crown'),
      () => c.on('undo', 36, 'crown'),
    ];
    for (const step of steps) {
      const before = c.mouth.events;
      step();
      expect(c.mouth.events.slice(0, before.length)).toEqual(before);
    }
    for (const r of c.mouth.records) {
      expect(r.events.map((e) => e.version)).toEqual(r.events.map((_, i) => i + 1));
    }
    expect(mouthOf(c.mouth.events, 40)).toEqual(c.mouth);
  });
  it('of a visit that took everything back are all taken back', () => {
    const c = first().caries(36).on('undo', 36, 'caries');
    const kept = inForce(c.mouth.events);
    expect(c.mouth.events.filter((e) => e.kind !== 'undone' && kept.has(e.id))).toEqual([]);
  });
});
