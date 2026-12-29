// What the patient is sent (spec B-01b criteria 12, 13, 18; slice B-01-06 decisions 2, 4, 12, 14).
import { describe, expect, it } from 'vitest';
import { changesSince, mouthCopy, mouthOfVisits, questionsOf, sentRecords } from '../src/index.ts';
import { Chart, merge } from './chart.ts';

const HEAD = {
  takenOn: '2026-12-28',
  doctorName: 'طبيب',
  clinicName: 'عيادة',
  to: 'self',
} as const;
const copyOf = (c: Chart) => mouthCopy(c.mouth, HEAD);
const toothIn = (c: Chart, n: number) => copyOf(c).teeth.find((t) => t.tooth === n && !t.beside);

describe('the copy', () => {
  it('lists every tooth that stands, the empty ones too, with their marks', () => {
    const c = new Chart().caries(46);
    expect(copyOf(c).teeth).toHaveLength(32);
    expect(toothIn(c, 46)?.marks.caries).toEqual(['O']);
    expect(copyOf(new Chart(4)).teeth).toHaveLength(20);
  });
  it('gives an extra tooth its own line and no drawing', () => {
    const c = new Chart().add(11, 'filling', { beside: true, surfaces: ['B'] });
    const own = copyOf(c).teeth.filter((t) => t.tooth === 11);
    expect(own.map((t) => t.beside)).toEqual([false, true]);
    expect(own[0]).toMatchObject({ has: [], marks: { fill: [] } });
    expect(own[1]).toMatchObject({ has: ['فيه حشوة'], marks: { fill: [] } });
  });
  it('holds no note, no diagnosis, no typed detail and no wrong record', () => {
    const c = new Chart()
      .caries(46, ['O'], { detail: null, detailText: 'تفصيل-خاص' })
      .add(21, 'crown');
    c.go({ kind: 'note', recordId: c.id('note'), tooth: 46, text: 'ملاحظة-خاصة' });
    c.go({
      kind: 'diagnosis',
      recordId: c.id('diagnosis'),
      tooth: 46,
      diagnosis: { kind: 'pulp', text: 'تشخيص-خاص', code: null, listVersion: null },
    });
    c.open('visit-2', '2026-12-29').wrong(21, 'crown');
    const text = JSON.stringify([copyOf(c), sentRecords(c.mouth)]);
    for (const own of ['خاص', 'السن المقصود غيره', 'مغطى بتاج']) expect(text).not.toContain(own);
    expect(text).toContain('نخر');
  });
  it('does not change with what is recorded later', () => {
    const c = new Chart().caries(46);
    const before = copyOf(c);
    const kept = JSON.stringify(before);
    c.add(46, 'filling', { surfaces: ['O'] });
    expect(JSON.stringify(before)).toBe(kept);
    expect(JSON.stringify(copyOf(c))).not.toBe(kept);
  });
});

describe('only what signed visits wrote', () => {
  const signed = (id: string) => id !== 'draft';
  it('leaves a draft out, and what it ended stands', () => {
    const c = new Chart().caries(46);
    c.open('draft', '2026-12-29')
      .add(46, 'filling', { surfaces: ['O'] })
      .caries(16);
    const mouth = mouthOfVisits(c.mouth, signed);
    expect(sentRecords(mouth).map((r) => [r.tooth, r.item])).toEqual([[46, 'caries']]);
    expect(mouth.versions.get(16)).toBeUndefined();
  });
  it('keeps what a signed visit did with what a draft had planned', () => {
    const c = new Chart().open('draft', '2026-12-20').plan(46, 'crown');
    c.open('visit-2', '2026-12-28').done(46, 'crown');
    const mouth = mouthOfVisits(c.mouth, signed);
    expect(sentRecords(mouth)).toMatchObject([{ tooth: 46, item: 'crown', planned: false }]);
  });
  const toothOf = (c: Chart, n: number) => {
    const { teeth } = mouthCopy(mouthOfVisits(c.mouth, signed), HEAD);
    const tooth = teeth.find((t) => t.tooth === n && !t.beside);
    if (!tooth) throw new Error(`no tooth ${String(n)}`);
    return tooth;
  };
  const words = (c: Chart, n: number) => toothOf(c, n).words;
  it('still asks what merged charts disagree on when a draft wrote last before the merge', () => {
    const [a, b] = [new Chart(40, 'a-').open('mine', '2026-11-01'), new Chart(40, 'b-')];
    a.add(16, 'crown');
    b.open('theirs', '2026-12-01').caries(16).open('draft', '2026-12-02').add(31, 'watch');
    const c = merge(a, b);
    const asked = (m: Chart['mouth']) => questionsOf(m).map((q) => q.tooth);
    expect(asked(c.mouth)).toEqual([16]);
    expect(asked(mouthOfVisits(c.mouth, signed))).toEqual([16]);
    // Of a draft alone there is nothing to ask.
    expect(asked(mouthOfVisits(c.mouth, (id) => id === 'mine'))).toEqual([]);
  });
  it('keeps a treatment of a draft’s plan, whatever was done with the plan before', () => {
    const c = new Chart().open('draft', '2026-12-20').plan(36, 'filling', { surfaces: ['M', 'O'] });
    const { id: recordId } = c.record(36, 'filling');
    c.plan(46, 'crown').open('visit-2', '2026-12-28');
    c.add(36, 'filling', { surfaces: ['O'], status: 'done_here' });
    c.go({ kind: 'mark_done', recordId, doneOn: null });
    const filling = sentRecords(mouthOfVisits(c.mouth, signed)).filter((r) => r.tooth === 36);
    expect(filling).toHaveLength(2);
    expect(filling.every((r) => !r.planned)).toBe(true);
    expect(words(c, 36)).toBe(toothIn(c, 36)?.words);
    c.wrong(46, 'crown').on('undo', 46, 'crown').done(46, 'crown');
    expect(words(c, 46)).toBe('مغطى بتاج.');
  });
  it('does not give back what something signed since would have ended', () => {
    const c = new Chart().caries(36).caries(26, ['M', 'O']).caries(35);
    c.open('draft', '2026-12-28').add(36, 'extracted', { status: 'done_here' });
    c.add(26, 'filling', { surfaces: ['O'], status: 'done_here' });
    c.add(35, 'extracted', { status: 'done_here' });
    c.open('visit-2', '2026-12-29').add(36, 'implant', { status: 'done_here' });
    c.add(26, 'crown', { status: 'done_here' });
    expect(words(c, 36)).toBe('زرعة مكان السن.');
    expect(words(c, 26)).toBe('مغطى بتاج.');
    // Nothing signed since: it is still what the last signed visit said.
    expect(words(c, 35)).toContain('نخر');
  });
  it('takes a draft’s word for the tooth a signed bridge stands on', () => {
    const c = new Chart().caries(36);
    c.open('draft', '2026-12-28').add(36, 'extracted', { status: 'done_here' });
    c.open('visit-2', '2026-12-29').go(
      c.bridging(
        [
          [35, 'abutment'],
          [36, 'pontic'],
          [37, 'abutment'],
        ],
        'done_here',
      ),
    );
    expect(words(c, 36)).not.toContain('نخر');
  });
  it('counts what a draft calls a mistake for the record in the way alone', () => {
    const c = new Chart().add(36, 'crown').add(36, 'periapical_lesion');
    c.open('draft', '2026-12-28').wrong(36, 'crown').wrong(36, 'periapical_lesion');
    c.open('visit-2', '2026-12-29').add(36, 'crown');
    const standing = sentRecords(mouthOfVisits(c.mouth, signed)).map((r) => r.item);
    expect(standing.toSorted()).toEqual(['crown', 'periapical_lesion']);
  });
  it('asks what merged charts disagree on, whatever a draft did between', () => {
    for (const item of ['crown', 'implant'] as const) {
      const a = new Chart(40, 'a-').open('mine', '2026-11-01').caries(16);
      a.open('draft', '2026-11-02').add(16, 'filling', { surfaces: ['O'], status: 'done_here' });
      const b = new Chart(40, 'b-').open('theirs', '2026-12-01').add(16, item);
      const c = merge(a, b);
      expect(questionsOf(mouthOfVisits(c.mouth, signed)).map((q) => q.tooth)).toEqual([16]);
    }
  });
  it('asks it too when the last event before the merge ends a plan that a draft wrote', () => {
    const a = new Chart(40, 'a-').open('draft', '2026-11-01');
    a.plan(36, 'filling', { surfaces: ['M', 'O'] });
    const { id: recordId } = a.record(36, 'filling');
    a.open('mine', '2026-11-02').add(36, 'filling', { surfaces: ['O'], status: 'done_here' });
    a.open('later', '2026-12-10').go({ kind: 'mark_done', recordId, doneOn: null });
    const b = new Chart(40, 'b-').open('theirs', '2026-12-01').caries(36);
    const c = merge(a, b);
    const asked = (m: Chart['mouth']) => questionsOf(m).map((q) => q.tooth);
    expect(asked(mouthOfVisits(c.mouth, signed))).toEqual(asked(c.mouth));
  });
  it('takes a draft’s word whole where something signed turns on it', () => {
    const c = new Chart().caries(36).open('visit-2', '2026-12-26');
    c.add(36, 'extracted', { status: 'done_here' });
    c.open('draft', '2026-12-27').wrong(36, 'extracted');
    c.open('visit-3', '2026-12-28').plan(36, 'root_canal');
    const { found, words: told } = toothOf(c, 36);
    expect(found).not.toEqual([]);
    expect(told).not.toContain('مقلوع');
  });
  it('never sends half a bridge', () => {
    const c = new Chart().add(15, 'missing').go(
      new Chart().bridging(
        [
          [16, 'abutment'],
          [15, 'pontic'],
          [14, 'abutment'],
        ],
        'done_here',
      ),
    );
    c.open('draft', '2026-12-27').wrong(15, 'bridge').wrong(15, 'missing');
    c.open('visit-3', '2026-12-28').caries(15);
    const items = sentRecords(mouthOfVisits(c.mouth, signed)).map((r) => r.item);
    expect(items).toEqual(['caries']);
  });
  it('holds signed work on a tooth that only a draft said is there', () => {
    const c = new Chart(5);
    c.open('draft', '2026-12-27').go({
      kind: 'dentition',
      recordId: c.id('dentition'),
      teeth: { dentition: 'mixed', milkTeeth: [84] },
    });
    c.open('visit-3', '2026-12-28').caries(46);
    expect(sentRecords(mouthOfVisits(c.mouth, signed))).toMatchObject([{ tooth: 46 }]);
  });
  it('is not the mouth that was looked at once a draft that ended something is signed', () => {
    const c = new Chart().caries(36, ['M', 'O']);
    c.open('draft', '2026-12-28').wrong(36, 'caries');
    c.open('visit-2', '2026-12-29').add(36, 'filling', { surfaces: ['O'], status: 'done_here' });
    const before = mouthOfVisits(c.mouth, signed).versions.get(36);
    expect(mouthOfVisits(c.mouth, () => true).versions.get(36)).not.toBe(before);
  });
  it('is the same mouth when all are signed', () => {
    const c = new Chart().caries(46).plan(46, 'filling', { surfaces: ['O'] });
    expect(sentRecords(mouthOfVisits(c.mouth, () => true))).toEqual(sentRecords(c.mouth));
  });
});

describe('what changed since', () => {
  const start = () => new Chart().caries(46).plan(36, 'crown').add(21, 'crown');
  const since = (change: (c: Chart) => Chart) => {
    const c = start();
    const sent = sentRecords(c.mouth);
    return changesSince(sent, change(c.open('visit-2', '2026-12-29')).mouth).map(
      ({ tooth, item, planned, how }) => [tooth, item, planned, how],
    );
  };
  it.each<[string, (c: Chart) => Chart, unknown[][]]>([
    ['nothing', (c) => c, []],
    ['ended as wrong', (c) => c.wrong(21, 'crown'), [[21, 'crown', false, 'wrong']]],
    [
      'treated',
      (c) => c.add(46, 'filling', { surfaces: ['O'] }),
      [
        [46, 'caries', false, 'ended'],
        [46, 'filling', false, 'new'],
      ],
    ],
    [
      'a plan done',
      (c) => c.done(36, 'crown'),
      [
        [36, 'crown', true, 'ended'],
        [36, 'crown', false, 'new'],
      ],
    ],
    [
      'ended as wrong and said again in the same words',
      (c) => c.wrong(46, 'caries').caries(46),
      [],
    ],
    ['one more', (c) => c.add(11, 'watch'), [[11, 'watch', false, 'new']]],
    [
      'a note, which the patient never sees',
      (c) => c.go({ kind: 'note', recordId: c.id('note'), tooth: 46, text: 'كلام' }),
      [],
    ],
  ])('%s', (_, change, expected) => {
    expect(since(change)).toEqual(expected);
  });
  it('of a tooth that has no place any more, once the dentist says which teeth there are', () => {
    const c = new Chart(8).add(84, 'crown');
    const sent = sentRecords(c.mouth);
    c.open('visit-2', '2026-12-29').go({
      kind: 'dentition',
      recordId: c.id('dentition'),
      teeth: { dentition: 'permanent', milkTeeth: [] },
    });
    expect(changesSince(sent, c.mouth)).toMatchObject([{ tooth: 84, item: 'crown', how: 'ended' }]);
    expect(sentRecords(c.mouth)).toEqual([]);
  });
});
