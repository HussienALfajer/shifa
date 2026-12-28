// The rules of reading, explaining and sending (spec B-01b).
import { describe, expect, it } from 'vitest';
import { recordOn } from '../src/dental/done.ts';
import { emptyChart } from '../src/dental/model.ts';
import { DOCTOR, mixedMouth, recordsMouth } from '../src/visit/examples.ts';
import { linesOf, type Mouth, startMouth, TODAY, withChart } from '../src/visit/mouth.ts';
import { noteLines } from '../src/visit/note-text.ts';
import { dayKey, doneHere, follow, historyOf, mouthOn, recordedDays } from '../src/visit/past.ts';
import { MOST, patientTeeth, tellAll, tellTooth } from '../src/visit/tell.ts';

const now = { by: DOCTOR, date: TODAY, now: true };
const bases = (m: Mouth, n: number) => linesOf(m, n).map((l) => l.base);
const caries = (m: Mouth, n: number) =>
  withChart(m, recordOn(m.chart, n, 'existing', 'caries', ['O']), now);

describe('a mouth in time', () => {
  it('is what stood at the end of that day', () => {
    const m = recordsMouth();
    expect(bases(mouthOn(m, '05/06/2024'), 16)).toEqual(['16:existing-caries']);
    expect(bases(mouthOn(m, '19/06/2024'), 16)).toEqual(['16:existing-filling']);
    expect(bases(mouthOn(m, '05/06/2024'), 36)).toEqual(['36:existing-extracted']);
    expect(bases(mouthOn(m, '20/02/2025'), 36)).toEqual(['36:existing-implant']);
  });
  it('is empty before the first record', () => {
    const m = mouthOn(recordsMouth(), '09/03/2022');
    expect([16, 25, 36, 46].flatMap((n) => bases(m, n))).toEqual([]);
  });
  it('offers the days on which something was recorded, the newest first', () => {
    const days = recordedDays(recordsMouth()).map(dayKey);
    expect(days).toEqual(days.toSorted().toReversed());
    expect(days.at(-1)).toBe('20220310');
  });
  it('keeps what gave way, and drops what was taken back', () => {
    const before = caries(startMouth(emptyChart('permanent')), 16);
    const filled = withChart(before, recordOn(before.chart, 16, 'existing', 'filling', ['O']), now);
    expect(follow(before, filled).past.map((p) => p.line.base)).toEqual(['16:existing-caries']);
    expect(follow(before, startMouth(emptyChart('permanent')), true).past).toEqual([]);
  });
  it('shows only what this clinic did', () => {
    const m = doneHere(recordsMouth());
    expect(bases(m, 16)).toEqual(['16:existing-filling']);
    expect(bases(m, 46)).toEqual([]);
    expect(bases(m, 48)).toEqual([]);
  });
});

describe('the history of a tooth', () => {
  it('goes from the newest to the oldest, photos among the records', () => {
    const all = historyOf(recordsMouth(), 36);
    const days = all.map((e) => dayKey(e.date));
    expect(days).toEqual(days.toSorted().toReversed());
    expect(all.some((e) => e.tone === 'photo')).toBe(true);
    expect(all.at(-1)?.what).toBe('نخر');
  });
  it('keeps what was ended as wrong, with its reason', () => {
    const wrong = historyOf(recordsMouth(), 26).find((e) => e.tone === 'wrong');
    expect(JSON.stringify(wrong)).toContain('السن المقصود 16');
  });
});

describe('what is told to the patient', () => {
  it('is six teeth at most to begin with, the most pressing first', () => {
    const all = tellAll(recordsMouth(), 'self');
    expect(MOST).toBe(6);
    expect(all.length).toBeGreaterThan(MOST);
    expect(all[0]?.n).toBe(48);
  });
  it('says why a tooth goes, and invents no plan', () => {
    const m = recordsMouth();
    expect(tellTooth(m, 48, 'self')?.after).toContain('عالق في العظم');
    const open = tellTooth(m, 23, 'self');
    expect(`${open?.now ?? ''}${open?.after ?? ''}`).toContain('يُناقش مع الطبيب');
  });
  it('speaks to the parent of a child', () => {
    const all = tellAll(mixedMouth(), 'daughter');
    expect(JSON.stringify(all)).toContain('ابنتك');
    expect(JSON.stringify(all)).not.toMatch(/يمينك|يسارك/);
  });
  it('sends no note, diagnosis, writer or wrong record', () => {
    const said = JSON.stringify(patientTeeth(recordsMouth(), 'self'));
    for (const secret of ['ألم ليلي', 'ردود', DOCTOR, 'السن المقصود']) {
      expect(said).not.toContain(secret);
    }
  });
});

describe('the text of the note', () => {
  it('takes only this visit, and each record once', () => {
    expect(noteLines(recordsMouth(), new Set())).toEqual([]);
    const m = caries(recordsMouth(), 13);
    const first = noteLines(m, new Set());
    expect(first).toHaveLength(1);
    expect(first[0]?.text).toContain('السن 13: نخر');
    expect(noteLines(m, new Set(first[0]?.ids))).toEqual([]);
  });
});
