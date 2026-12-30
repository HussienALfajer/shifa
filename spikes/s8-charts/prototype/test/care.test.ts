// The rules of B-03a's drawings: one home for a fact, what is said of the INR, the jaw joint and the
// tooth wear, and that no sentence beside a risk gives a dose or stops a medicine.
import { describe, expect, it } from 'vitest';
import {
  EMPTY,
  type Exam,
  joint,
  NEW,
  noteLines,
  progress,
  SEXTANTS,
  settledIn,
  wear,
} from '../src/care/exam-model.ts';
import {
  all,
  answered,
  askedOf,
  type Care,
  confirmed,
  deniedOn,
  endedOf,
  type FileItem,
  fileOf,
  heldOf,
  hoursOf,
  inrOk,
  inrWord,
  knownSafe,
  leftOf,
  newsOf,
  pregnancyLeft,
  RISKS,
  says,
  speakerKnown,
  TODAY,
  yes,
} from '../src/care/model.ts';
import { GROUPS, questionOf, questionsFor } from '../src/care/questions.ts';

const THEN = '14/09/2026';
const by = 'هبة';
const care = (over: Partial<Care> = {}): Care => ({
  she: false,
  child: false,
  answers: {},
  before: {},
  speaker: { self: true, name: '', kin: '' },
  file: [],
  ...over,
});
const stood: FileItem = {
  id: 'thinner',
  section: 'medicine',
  name: 'وارفارين',
  risk: 'anticoagulant',
  by: 'طبيب',
  day: '12/11/2026',
  source: 'clinic',
};

describe('an answer and the file', () => {
  it('a yes writes one item at once, and what it says next goes to the same item', () => {
    let c = answered(care(), 'thinner', yes(), by);
    expect(c.file).toHaveLength(1);
    c = answered(c, 'thinner', yes({ which: 'وارفارين' }), by);
    expect(c.file).toHaveLength(1);
    expect(c.file[0]).toMatchObject({ name: 'وارفارين', risk: 'anticoagulant' });
  });
  it('a press by mistake takes its own item back, and never one that stood before', () => {
    const wrong = answered(answered(care(), 'liver', yes(), by), 'liver', says('no'), by);
    expect(wrong.file).toEqual([]);
    expect(answered(care({ file: [stood] }), 'thinner', says('no'), by).file).toEqual([stood]);
  });
  it('a yes about what the file knows keeps its words, and another name stands beside it', () => {
    let c = answered(care({ file: [stood] }), 'thinner', yes(), by);
    expect(c.file).toEqual([stood]);
    c = answered(c, 'thinner', yes({ which: 'أبيكسابان' }), by);
    expect(c.file.map((i) => [i.name, i.by])).toEqual([
      ['وارفارين', 'طبيب'],
      ['أبيكسابان', by],
    ]);
    c = answered(c, 'thinner', says('no'), by);
    expect(c.file).toEqual([stood]);
    expect(deniedOn(c, stood)).toBe(TODAY);
  });
  it('one more medicine of a kind adds itself alone', () => {
    const clopidogrel: FileItem = {
      ...stood,
      id: 'rx',
      name: 'كلوبيدوغريل',
      risk: 'antiplatelet',
      source: 'prescribed',
    };
    const c = answered(
      care({ file: [clopidogrel] }),
      'platelet',
      yes({ which: 'كلوبيدوغريل، أسبرين' }),
      by,
    );
    expect(c.file.map((i) => i.name)).toEqual(['كلوبيدوغريل', 'أسبرين']);
  });
  it('a severe allergy never turns mild by a press, and says who changed its words', () => {
    const severe: FileItem = {
      id: 'penicillin',
      section: 'allergy',
      name: 'بنسلين',
      detail: 'ضيق نفس',
      severe: true,
      picked: { did: 'ضيق نفس' },
      by: 'طبيب',
      day: THEN,
      source: 'clinic',
    };
    const c = answered(care({ file: [severe] }), 'penicillin', yes({ did: 'طفح أو حكة' }), by);
    expect(c.file[0]).toMatchObject({ severe: true, detail: 'طفح أو حكة', by, day: TODAY });
    expect(answered(c, 'penicillin', says('no'), by).file).toEqual([severe]);
  });
  it('the file is compared by the danger too, whoever wrote it and under whatever name', () => {
    const typed = { ...stood, id: 'rx-1' };
    const q = questionOf('thinner');
    expect(q && heldOf(care({ file: [typed] }), q)).toBe(typed);
    expect(answered(care({ file: [typed] }), 'thinner', yes(), by).file).toHaveLength(1);
  });
  it('what the patient wrote in the app keeps its mark until a doctor confirms it', () => {
    const c = care({
      file: [{ id: 'latex', section: 'allergy', name: 'لاتكس', by: '', day: '', source: 'app' }],
    });
    expect(answered(c, 'latex', yes(), by).file[0]?.source).toBe('app');
  });
  it('every question writes its own item, and a woman is asked two more', () => {
    for (const q of questionsFor(true))
      expect(answered(care({ she: true }), q.id, yes(), by).file).toHaveLength(1);
    expect(questionsFor(true).length - questionsFor(false).length).toBe(2);
  });
});

describe('whose day an answer is', () => {
  it('not asked is counted, and only a full set of answers of today counts as asked today', () => {
    let c = care();
    for (const q of questionsFor(false).slice(1)) c = answered(c, q.id, says('no'), by);
    expect([askedOf(c), leftOf(c).length]).toEqual(['part', 1]);
    c = answered(c, 'thinner', says('no'), by);
    expect([askedOf(c), c.last?.day]).toEqual(['today', TODAY]);
  });
  it('answers of September are known, and correcting one confirms no other', () => {
    const last = { day: THEN, by, who: 'المريض' };
    const c = care({ answers: all(false, {}, THEN), last });
    expect(askedOf(c)).toBe('known');
    const one = answered(c, 'liver', yes(), by);
    expect([askedOf(one), one.last]).toEqual(['known', last]);
    expect(askedOf(confirmed(one, by))).toBe('today');
  });
  it('«لا تغيير» never answers for pregnancy or breastfeeding', () => {
    const c = confirmed(care({ she: true, answers: all(true, {}, THEN) }), by);
    expect(askedOf(c)).toBe('today');
    expect(pregnancyLeft(c).map((q) => q.id)).toEqual(['pregnant', 'nursing']);
  });
  it('what was prescribed here after a no is asked, and no press confirms that no', () => {
    const rx: FileItem = { ...stood, source: 'prescribed' };
    const c = care({ answers: all(false, {}, THEN), file: [rx] });
    expect(newsOf(c).map(({ q }) => q.id)).toEqual(['thinner']);
    expect(askedOf(confirmed(c, by))).toBe('known');
    expect(askedOf(confirmed(answered(c, 'thinner', yes(), by), by))).toBe('today');
  });
  it('a yes that the file no longer holds is seen', () => {
    const c = care({ answers: { ...all(false, {}, TODAY), thinner: yes() } });
    expect(endedOf(c).map((q) => q.id)).toEqual(['thinner']);
  });
  it('one word about pregnancy is not a set of answers', () => {
    const c = answered(care({ she: true }), 'pregnant', says('no'), by);
    expect(askedOf(c)).toBe('never');
  });
  it('someone who answers for a patient has a name and a relation', () => {
    const other = { self: false, name: 'أحمد', kin: '' };
    expect(speakerKnown(care({ speaker: other }))).toBe(false);
    expect(speakerKnown(care({ speaker: { ...other, kin: 'الأب' } }))).toBe(true);
  });
});

describe('«لا مخاطر معروفة»', () => {
  const none = care({ answers: all(false, {}, TODAY) });
  it('needs every no, said today, and an empty file', () => {
    expect(knownSafe(none)).toBe(true);
    expect(knownSafe({ ...none, speaker: { self: false, name: '', kin: '' } })).toBe(false);
    expect(knownSafe({ ...none, answers: all(false, {}, THEN) })).toBe(false);
    expect(knownSafe({ ...none, answers: { ...none.answers, liver: says('unknown') } })).toBe(
      false,
    );
    const typed = { id: 'x', section: 'note', name: 'رعاف', by, day: TODAY } as const;
    expect(knownSafe({ ...none, file: [{ ...typed, source: 'clinic' }] })).toBe(false);
    expect(fileOf(none.answers, by, TODAY)).toEqual([]);
  });
});

it('a slip of yesterday counts as old as it can be, and a slip of the fingers is refused', () => {
  expect([hoursOf(0), hoursOf(1), hoursOf(3)]).toEqual([0, 47, 95]);
  expect(['2.6', '3', '26', '0.2', '2..', '2.65', ''].map(inrOk)).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
    false,
  ]);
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
      for (const words of Object.values(r.advice))
        expect(words).not.toMatch(/\d|ملغ|حبة|أوقف|يوقف الدواء|توقف عن/);
      expect(r.source).not.toBe('');
    }
  });
  it('hepatitis and HIV are not asked by name', () => {
    const words = GROUPS.flatMap((g) => g.questions.flatMap((q) => [q.name, q.full, q.help ?? '']));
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

describe('the lines of the note', () => {
  it('a finding without a word on when to look again keeps waiting', () => {
    const at = (again: string): Exam => ({
      looks: { tongue: { s: 'found', f: { ...NEW, again } } },
      said: {},
    });
    expect(settledIn(at(''), 'tongue')).toBe(false);
    expect(progress(at(''), 'soft').done).toBe(0);
    expect(noteLines(at(''))[0]).toMatch(/لم يُحدَّد موعد المراجعة/);
    expect(settledIn(at('no'), 'tongue')).toBe(true);
  });
  it('name what nobody looked at, and never as healthy', () => {
    expect(noteLines(EMPTY)).toEqual([]);
    const lines = noteLines({ looks: { lips: { s: 'well' } }, said: {} });
    expect(lines[0]).toBe('الأنسجة الرخوة، سليم: الشفتان.');
    expect(lines[1]).toMatch(/لم يُفحص: .*اللسان/);
    expect(lines.at(-1)).toBe('أقسام لم تُفحص: الوجه والعنق، الإطباق، مفصل الفك، تآكل الأسنان.');
  });
  it('say what of the joint was asked and what was not examined', () => {
    const [line] = noteLines({ looks: {}, said: { pain: 'لا', move: 'لا', lock: 'لا' } });
    expect(line).toMatch(/الأسئلة الثلاثة: لا\. لم يُفحص: أقصى فتح للفم، صوت المفصل/);
  });
  it('say that a half-done wear has no sum, and leave it out of a child', () => {
    const half: Exam = { looks: {}, said: { s1: '1', s2: '2' } };
    expect(noteLines(half)[0]).toMatch(/فلا مجموع\. فوق يمين 1، فوق أمام 2\. لم يُفحص: فوق يسار/);
    expect(noteLines(half, true)).toEqual([]);
  });
  it('do not call a narrow mouth of a child a finding', () => {
    const said = { pain: 'لا', move: 'لا', lock: 'لا', mm: '33' };
    expect(noteLines({ looks: {}, said })[0]).toMatch(/يحتاج تقييمًا/);
    expect(noteLines({ looks: {}, said }, true)[0]).not.toMatch(/يحتاج تقييمًا/);
  });
});
