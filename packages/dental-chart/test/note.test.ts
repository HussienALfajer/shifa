// The lines of the visit's note (spec B-01b criteria 5, 16, 17), in the words of the texts themselves.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  type NotedRecord,
  noteLines,
  type SayName,
  staleInNote,
  stillNoted,
} from '../src/index.ts';
import { Chart, DAY } from './chart.ts';

// Read as a file: @shifa/i18n's own packages stand on this one.
const FILE = new URL('../../i18n/src/locales/ar/dental.json', import.meta.url);
const texts = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
const say: SayName = (key, values = {}) => {
  const text = texts[key];
  if (text === undefined) throw new Error(`no text ${key}`);
  return text.replaceAll(/\{(\w+)\}/gu, (_, name: string) => values[name] ?? '');
};
const added = (c: Chart, noted: readonly NotedRecord[] = [], visitId = c.visit) =>
  noteLines(c.mouth, { visitId, day: c.day, noted }, say);
const words = (c: Chart, noted: readonly NotedRecord[] = []) => added(c, noted).map((l) => l.text);

describe('a line for each tooth', () => {
  it.each<[string, (c: Chart) => Chart, string]>([
    ['caries', (c) => c.caries(46, ['O', 'D']), 'السن 46: نخر (الإطباقي، الوحشي).'],
    [
      'its depth',
      (c) => c.caries(46, ['O'], { detail: 'deep' }),
      'السن 46: نخر (الإطباقي، العمق عميق).',
    ],
    [
      'a front tooth',
      (c) => c.caries(11, ['O', 'B', 'L']),
      'السن 11: نخر (الحد القاطع، الشفوي، الحنكي).',
    ],
    [
      'a temporary crown',
      (c) => c.add(46, 'crown', { detail: 'temporary' }),
      'السن 46: علاج سابق: تاج (المادة مؤقت).',
    ],
    [
      'what another dentist does',
      (c) => c.plan(46, 'root_canal', { referred: true }),
      'السن 46: الخطة معالجة لبّية (محوّل إلى طبيب آخر).',
    ],
    [
      'an extraction and its reason',
      (c) => c.plan(48, 'extracted'),
      'السن 48: الخطة قلع (بسبب انطمار).',
    ],
    [
      'found, done and planned',
      (c) =>
        c
          .add(46, 'watch')
          .add(46, 'root_canal', { status: 'done_here' })
          .plan(46, 'crown', { detail: 'zirconia' }),
      'السن 46: للمراقبة. تم اليوم معالجة لبّية. الخطة تاج (المادة زيركون).',
    ],
    [
      'what was there before',
      (c) => c.add(36, 'root_canal', { status: 'existing' }).caries(36, ['O']),
      'السن 36: نخر (الإطباقي). علاج سابق: معالجة لبّية.',
    ],
    ['an extra tooth', (c) => c.add(11, 'extracted', { beside: true }), 'سن زائد قرب 11: مقلوع.'],
  ])('%s', (_, change, text) => {
    expect(words(change(new Chart()))).toEqual([text]);
  });
  it('names the units of a bridge by what they are', () => {
    const c = new Chart().add(15, 'missing');
    c.go(
      c.bridging([
        [14, 'abutment'],
        [15, 'pontic'],
        [16, 'abutment'],
      ]),
    );
    expect(words(c)).toEqual([
      'السن 16: الخطة دعامة جسر.',
      'السن 15: غير موجود. الخطة دمية جسر.',
      'السن 14: الخطة دعامة جسر.',
    ]);
  });
  it('and for the whole mouth', () => {
    const c = new Chart();
    const part = { recordId: c.id('wide'), tooth: null, beside: false, area: 'mouth', role: null };
    c.go({
      kind: 'add',
      item: 'scaling',
      said: { status: 'planned' },
      parts: [{ ...part, area: 'mouth' }],
      groupId: null,
    });
    expect(added(c)).toMatchObject([
      { tooth: null, text: 'إزالة القلح والتلميع، الفم كله: مخطط له.' },
    ]);
  });
  it('only what this visit recorded', () => {
    const c = new Chart().caries(46).open('visit-2', '2026-12-29').caries(16);
    expect(words(c)).toEqual(['السن 16: نخر (الإطباقي).']);
    expect(added(c, [], 'visit-1').map((l) => l.tooth)).toEqual([46]);
  });
  it('the day of what was done on another day', () => {
    const c = new Chart().plan(46, 'crown').done(46, 'crown', '2026-12-20');
    expect(words(c)).toEqual(['السن 46: تم في 20/12/2026 تاج.']);
  });
});

describe('what the note has already', () => {
  const start = () => {
    const c = new Chart().caries(46, ['O']);
    const [line] = added(c);
    return { c, noted: line?.records ?? [], text: line?.text ?? '' };
  };
  const stale = (c: Chart, noted: readonly NotedRecord[], text: string) =>
    staleInNote(c.mouth, { day: DAY, noted, text }, say);

  it('is not offered again', () => {
    const { c, noted, text } = start();
    expect(added(c, noted)).toEqual([]);
    expect(stale(c, noted, text)).toEqual([]);
  });
  it('is offered as a correction once it changed, and pointed at until then', () => {
    const { c, noted, text } = start();
    const { id: recordId } = c.record(46, 'caries');
    c.go({ kind: 'change', recordId, said: { surfaces: ['O', 'M'] } });
    expect(stale(c, noted, text)).toEqual(noted);
    const [line] = added(c, noted);
    expect(line?.text).toBe('تصحيح أو إضافة، السن 46: نخر (الإنسي، الإطباقي).');
    const both = [...noted, ...(line?.records ?? [])];
    expect(stale(c, both, `${text}\n${line?.text ?? ''}`)).toEqual([]);
    expect(added(c, both)).toEqual([]);
  });
  it('is pointed at when it was taken off, unless the dentist took it out of the text', () => {
    const { c, noted, text } = start();
    c.on('remove', 46, 'caries');
    expect(stale(c, noted, text)).toEqual(noted);
    expect(stale(c, noted, 'كلام آخر')).toEqual([]);
  });
  it('is corrected by a later line about the tooth', () => {
    const { c, noted, text } = start();
    c.on('remove', 46, 'caries').add(46, 'watch');
    const [line] = added(c, noted);
    expect(line?.text).toBe('تصحيح أو إضافة، السن 46: للمراقبة.');
    expect(stale(c, [...noted, ...(line?.records ?? [])], text)).toEqual([]);
  });
  it('is not corrected by another record of the same line, nor by another tooth', () => {
    const c = new Chart().caries(46).add(46, 'watch');
    const noted = added(c).flatMap((l) => l.records);
    const text = words(c).join('\n');
    c.on('remove', 46, 'watch').caries(16);
    const watch = c.record(46, 'watch').id;
    const more = [...noted, ...added(c, noted).flatMap((l) => l.records)];
    expect(stale(c, more, text).map((n) => n.recordId)).toEqual([watch]);
  });
});

describe('a line that is no longer in the note', () => {
  const chart = () => new Chart().caries(3 + 33, ['O']);
  const noted = (c: Chart) => added(c).flatMap((l) => l.records);
  const left = (c: Chart, text: string) =>
    stillNoted(c.mouth, { day: c.day, noted: noted(c), text }, say).length;

  it('is offered again only when nothing of its tooth is left', () => {
    const c = chart();
    expect(left(c, 'السن 36: نخر (الإطباقي).')).toBe(1);
    // Written in other words by the dentist, it is still about that tooth.
    expect(left(c, 'السن 36 منخور منذ شهر')).toBe(1);
    expect(left(c, 'فم نظيف.')).toBe(0);
    expect(left(c, 'السن 361')).toBe(0);
  });
  it('is not taken for the line of another tooth with the same words', () => {
    const c = new Chart().add(18, 'missing').add(28, 'missing');
    const all = noted(c);
    const whole = { day: c.day, noted: all, text: 'السن 28: غير موجود.' };
    const still = stillNoted(c.mouth, whole, say);
    expect(still.map((n) => n.recordId)).toEqual([c.record(28, 'missing').id]);
    expect(words(c, still)).toEqual(['السن 18: غير موجود.']);
    c.on('remove', 18, 'missing');
    expect(staleInNote(c.mouth, whole, say)).toEqual([]);
  });
});

describe('a line whose record the server did not take', () => {
  const lines = () => {
    const c = new Chart().add(26, 'crown');
    const noted = added(c).flatMap((l) => l.records);
    const lost = new Map(c.mouth.records.map((r) => [r.id, r]));
    return { day: c.day, noted, lost, text: words(c).join('\n') };
  };
  it('is pointed at while the note says it', () => {
    const whole = lines();
    const { mouth } = new Chart();
    expect(staleInNote(mouth, whole, say)).toEqual(whole.noted);
    expect(staleInNote(mouth, { ...whole, text: 'فم نظيف.' }, say)).toEqual([]);
    expect(stillNoted(mouth, { ...whole, text: 'فم نظيف.' }, say)).toEqual([]);
  });
  it('unless the same was recorded there again', () => {
    expect(staleInNote(new Chart().add(26, 'crown').mouth, lines(), say)).toEqual([]);
  });
});
