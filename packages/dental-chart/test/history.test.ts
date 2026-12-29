// The history of a tooth, and the days that have one (spec B-01b criteria 2, 3).
import { describe, expect, it } from 'vitest';
import { historyOf, mouthOn, recordedDays, whyBare, wrongSince } from '../src/index.ts';
import { Chart, line } from './chart.ts';

const told = (c: Chart, tooth: number, day?: string) =>
  historyOf(day === undefined ? c.mouth : mouthOn(c.mouth, day), tooth).map((e) =>
    [
      e.day,
      e.tone,
      e.record.subject === 'tooth' ? line(e.values as never) : e.record.subject,
      e.until ? `${e.until.how} ${e.until.on}` : '',
    ]
      .filter((w) => w !== '')
      .join(' '),
  );

describe('the history of a tooth', () => {
  const four = new Chart()
    .open('one', '2026-02-01')
    .caries(36, ['O', 'M'])
    .open('two', '2026-03-01')
    .plan(36, 'filling', { surfaces: ['O'] })
    .open('three', '2026-04-01')
    .done(36, 'filling')
    .open('four', '2026-05-01')
    .add(36, 'extracted', { status: 'done_here' });

  it('tells four visits, the newest first, and how each thing ended', () => {
    expect(told(four, 36)).toEqual([
      '2026-05-01 done extracted',
      '2026-04-01 done filling O lost 2026-05-01',
      '2026-03-01 plan planned filling O done 2026-04-01',
      '2026-02-01 found caries M lost 2026-05-01',
      '2026-02-01 found caries O treated 2026-04-01',
    ]);
  });
  it('names the event that says who and when', () => {
    const [newest] = historyOf(four.mouth, 36);
    expect(newest?.event.visitId).toBe('four');
  });
  it('stops at a day that is looked at', () => {
    expect(told(four, 36, '2026-04-15')).toEqual([
      '2026-04-01 done filling O',
      '2026-03-01 plan planned filling O done 2026-04-01',
      '2026-02-01 found caries M',
      '2026-02-01 found caries O treated 2026-04-01',
    ]);
  });
  it('says of a mistake when it was made, when it was ended and why', () => {
    const c = new Chart().open('one', '2026-02-01').caries(24).open('two', '2026-03-01');
    c.wrong(24, 'caries');
    expect(told(c, 24)).toEqual([
      '2026-03-01 wrong caries O',
      '2026-02-01 found caries O wrong 2026-03-01',
    ]);
    expect(historyOf(c.mouth, 24)[0]?.reason).toBe('السن المقصود غيره');
  });
  it('leaves out what was taken off in its own visit', () => {
    const c = new Chart().caries(24).on('remove', 24, 'caries');
    expect(told(c, 24)).toEqual([]);
  });
  it('tells the milk tooth that stood there before', () => {
    const c = new Chart(10).open('one', '2026-02-01').caries(75);
    c.open('two', '2026-06-01').add(75, 'extracted', { status: 'done_here' });
    c.go({ kind: 'dentition', recordId: 't', teeth: { dentition: 'permanent', milkTeeth: [] } });
    c.caries(35);
    expect(historyOf(c.mouth, 35).map((e) => e.record.tooth)).toEqual([35, 75, 75]);
    expect(told(c, 36)).toEqual([]);
  });
  it('has the words written on it, each as last written that day', () => {
    const c = new Chart().open('one', '2026-02-01');
    const note = (recordId: string, text: string) =>
      c.go({ kind: 'note', recordId, tooth: 24, text });
    note('a', 'أول').open('two', '2026-03-01');
    note('b', 'ثانٍ');
    expect(historyOf(c.mouth, 24).map((e) => [e.day, e.tone, e.values])).toEqual([
      ['2026-03-01', 'words', { text: 'ثانٍ' }],
      ['2026-02-01', 'words', { text: 'أول' }],
    ]);
  });
  it('says nothing of a treatment as treated by what only covers it later', () => {
    const c = new Chart().open('one', '2026-02-01').add(11, 'crown', { status: 'here_before' });
    c.open('two', '2026-03-01').add(11, 'crown', { status: 'done_here' });
    expect(told(c, 11)).toEqual([
      '2026-03-01 done crown',
      '2026-02-01 found crown replaced 2026-03-01',
    ]);
  });
});

describe('the days', () => {
  it('are those on which something counts, the newest first', () => {
    const c = new Chart()
      .open('one', '2026-02-01')
      .caries(36)
      .plan(36, 'filling', {
        surfaces: ['O'],
      });
    c.open('two', '2026-04-01').done(36, 'filling', '2026-03-20');
    c.caries(11).on('remove', 11, 'caries');
    expect(recordedDays(c.mouth)).toEqual(['2026-03-20', '2026-02-01']);
  });
  it('of a mouth with nothing are none', () => {
    expect(recordedDays(new Chart().mouth)).toEqual([]);
  });
  it('an old day names what was on it by mistake', () => {
    const c = new Chart().open('one', '2026-02-01').caries(26).open('two', '2026-04-01');
    c.wrong(26, 'caries');
    expect(wrongSince(c.mouth, '2026-02-15').map((r) => r.tooth)).toEqual([26]);
    expect(wrongSince(c.mouth, '2026-01-15')).toEqual([]);
    expect(wrongSince(c.mouth, '2026-04-01')).toEqual([]);
  });
  it('says why a mouth is bare: before the first record, or nothing stands', () => {
    const c = new Chart().open('one', '2026-02-01').caries(26).open('two', '2026-04-01');
    expect(whyBare(c.mouth, '2026-01-31')).toBe('before');
    expect(whyBare(c.mouth, '2026-02-01')).toBeNull();
    c.wrong(26, 'caries');
    expect(whyBare(c.mouth, '2026-02-01')).toBe('nothing');
    expect(whyBare(new Chart().mouth, '2026-02-01')).toBe('before');
  });
});
