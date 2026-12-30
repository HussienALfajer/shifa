// The rules of B-03a's drawings: one home for a fact, what is said of the INR, the jaw joint and the
// tooth wear, and that no sentence beside a risk gives a dose or stops a medicine.
import { describe, expect, it } from 'vitest';
import { EMPTY, type Exam, joint, noteLines, SEXTANTS, wear } from '../src/care/exam-model.ts';
import {
  all,
  answered,
  type Care,
  inrWord,
  knownSafe,
  leftOf,
  NO,
  RISKS,
  TODAY,
  UNKNOWN,
  yes,
} from '../src/care/model.ts';
import { GROUPS, questionsFor } from '../src/care/questions.ts';

const care = (over: Partial<Care> = {}): Care => ({
  she: false,
  child: false,
  answers: {},
  before: {},
  asked: 'never',
  file: [],
  pregnancyToday: false,
  ...over,
});
const by = 'هبة';

describe('an answer and the file', () => {
  it('a yes writes one item at once, and what it says next goes to the same item', () => {
    let c = answered(care(), 'thinner', yes(), by);
    expect(c.file.map((i) => i.name)).toEqual(['مميّع للدم، لم يُحدَّد']);
    c = answered(c, 'thinner', yes({ which: 'وارفارين' }), by);
    expect(c.file).toHaveLength(1);
    expect(c.file[0]).toMatchObject({ name: 'وارفارين', risk: 'anticoagulant' });
  });
  it('a press by mistake takes its own item back, and never one that stood before', () => {
    const wrong = answered(answered(care(), 'liver', yes(), by), 'liver', NO, by);
    expect(wrong.file).toEqual([]);
    const old = answered(care(), 'thinner', yes({ which: 'وارفارين' }), by);
    const before = { ...old, file: old.file.map((i) => ({ ...i, day: '12/11/2026' })) };
    expect(answered(before, 'thinner', NO, by).file).toHaveLength(1);
  });
  it('what the patient wrote in the app keeps its mark until a doctor confirms it', () => {
    const c = care({
      file: [{ id: 'latex', section: 'allergy', name: 'لاتكس', by: '', day: '', source: 'app' }],
    });
    expect(answered(c, 'latex', yes(), by).file[0]?.source).toBe('app');
  });
  it('not asked is counted, and only a full set of answers counts as asked today', () => {
    let c = care();
    for (const q of questionsFor(false).slice(1)) c = answered(c, q.id, NO, by);
    expect([c.asked, leftOf(c).length]).toEqual(['part', 1]);
    c = answered(c, 'thinner', NO, by);
    expect(c.asked).toBe('today');
    expect(c.last?.day).toBe(TODAY);
  });
  it('every question writes its own item, and a woman is asked two more', () => {
    for (const q of questionsFor(true))
      expect(answered(care({ she: true }), q.id, yes(), by).file).toHaveLength(1);
    expect(questionsFor(true).length - questionsFor(false).length).toBe(2);
  });
});

describe('«لا مخاطر معروفة»', () => {
  const none = care({ answers: all(false, {}), asked: 'today' });
  it('needs every no, said today, and an empty file', () => {
    expect(knownSafe(none)).toBe(true);
    expect(knownSafe({ ...none, asked: 'known' })).toBe(false);
    expect(knownSafe({ ...none, answers: { ...none.answers, liver: UNKNOWN } })).toBe(false);
    const typed = { id: 'x', section: 'note', name: 'رعاف', by, day: TODAY } as const;
    expect(knownSafe({ ...none, file: [{ ...typed, source: 'clinic' }] })).toBe(false);
  });
});

it.each([
  [undefined, 'none'],
  [{ value: 2, hours: 73 }, 'old'],
  [{ value: 4.6, hours: 73 }, 'old'],
  [{ value: 2, hours: 72 }, 'stable'],
  [{ value: 2, hours: 25 }, 'stable'],
  [{ value: 2, hours: 24 }, 'fresh'],
  [{ value: 4, hours: 2 }, 'high'],
  [{ value: 3.9, hours: 2 }, 'fresh'],
])('INR %o says %s', (inr, word) => {
  expect(inrWord(inr)).toBe(word);
});

describe('the words beside a risk', () => {
  it('give no dose, never stop a medicine, and name their source', () => {
    for (const r of Object.values(RISKS)) {
      expect(r.advice).not.toMatch(/\d|ملغ|حبة|أوقف|يوقف الدواء|توقف عن/);
      expect(r.source).not.toBe('');
    }
  });
  it('hepatitis and HIV are not asked by name', () => {
    const words = GROUPS.flatMap((g) => g.questions.flatMap((q) => [q.name, q.help ?? '']));
    expect(words.join(' ')).not.toMatch(/التهاب الكبد|إيدز|HIV/);
  });
});

describe('tooth wear', () => {
  const said = (v: readonly string[]): Exam => ({
    looks: {},
    said: Object.fromEntries(SEXTANTS.map((s, i) => [s.id, v[i] ?? ''])),
  });
  it.each([
    [['0', '0', '1', '1', '0', '0'], 2, 'لا يُذكر'],
    [['1', '1', '1', '0', '0', '0'], 3, 'خفيف'],
    [['2', '2', '2', '2', '0', '0'], 8, 'خفيف'],
    [['3', '2', '2', '2', '0', '0'], 9, 'متوسط'],
    [['3', '3', '3', '3', '1', '0'], 13, 'متوسط'],
    [['3', '3', '3', '3', '1', '1'], 14, 'شديد'],
  ])('%o is %i, %s', (v, sum, level) => {
    expect(wear(said(v))).toMatchObject({ sum, level });
  });
  it('five parts give no sum, and a part without teeth is said', () => {
    expect(wear(said(['1', '1', '1', '1', '1'])).sum).toBeUndefined();
    expect(wear(said(['لا أسنان', '1', '1', '1', '1', '1']))).toMatchObject({ sum: 5, none: 1 });
  });
});

it('one yes, or a narrow opening of an adult, asks for a look at the joint', () => {
  const e = (said: Exam['said']): Exam => ({ looks: {}, said });
  expect(joint(e({ pain: 'نعم' })).word).toBe('needs');
  expect(joint(e({ pain: 'لا', move: 'لا' })).word).toBe('left');
  expect(joint(e({ pain: 'لا', move: 'لا', lock: 'لا' })).word).toBe('none');
  expect(joint(e({ pain: 'لا', move: 'لا', lock: 'لا', mm: '34' })).word).toBe('needs');
  expect(joint(e({ pain: 'لا', move: 'لا', lock: 'لا', mm: '34' }), false).word).toBe('none');
});

it('the note names what nobody looked at, and never as healthy', () => {
  expect(noteLines(EMPTY)).toEqual([]);
  const lines = noteLines({ looks: { lips: { s: 'well' } }, said: {} });
  expect(lines[0]).toBe('الأنسجة الرخوة، سليم: الشفتان.');
  expect(lines[1]).toMatch(/لم يُفحص: .*اللسان/);
});
