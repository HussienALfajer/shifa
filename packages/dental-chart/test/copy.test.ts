// What the patient is sent (spec B-01b criteria 12, 13, 18; slice B-01-06 decisions 2, 4, 12, 14).
import { describe, expect, it } from 'vitest';
import { changesSince, mouthCopy, mouthOfVisits, sentRecords } from '../src/index.ts';
import { Chart } from './chart.ts';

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
    ['one more', (c) => c.add(11, 'watch'), [[11, 'watch', false, 'new']]],
    [
      'a note, which the patient never sees',
      (c) => c.go({ kind: 'note', recordId: c.id('note'), tooth: 46, text: 'كلام' }),
      [],
    ],
  ])('%s', (_, change, expected) => {
    expect(since(change)).toEqual(expected);
  });
});
