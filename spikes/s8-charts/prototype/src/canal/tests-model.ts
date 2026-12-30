// The tests of the nerve (B-03b 1 to 3): what each may answer. One that was not done is no answer.
import { FIRST_DAY, OTHER } from './model.ts';

export type TestId = 'cold' | 'heat' | 'electric' | 'tap' | 'press' | 'bite';
const NERVE = ['طبيعي', 'ألم يزول', 'ألم يستمر', 'لا استجابة'];
const TOUCH = ['طبيعي', 'مؤلم'];
export interface Test {
  id: TestId;
  name: string;
  answers: readonly string[];
  /** The number that the electric tester shows. */
  number?: true;
}
export const TESTS: readonly Test[] = [
  { id: 'cold', name: 'البرد', answers: NERVE },
  { id: 'heat', name: 'الحرارة', answers: NERVE },
  { id: 'electric', name: 'الفحص الكهربائي', answers: ['لا استجابة'], number: true },
  { id: 'tap', name: 'القرع', answers: TOUCH },
  { id: 'press', name: 'جس اللثة فوق الذروة', answers: TOUCH },
  { id: 'bite', name: 'العض', answers: TOUCH },
];
export const NOT_DONE = 'لم يُجرَ';
export type Said = Readonly<Partial<Record<TestId | 'sinus', string>>>;
export type Mouthful = Readonly<Record<string, Said>>;
export interface Tests {
  /** The tooth itself first, then those it is compared with. */
  teeth: readonly string[];
  now: Mouthful;
  before: readonly { day: string; by: string; said: Mouthful }[];
  pulp: string;
  apex: string;
}
export const PULP = ['لب سليم', 'التهاب لب ردود', 'التهاب لب غير ردود', 'تموّت اللب'];
export const APEX = ['نسج ذروية سليمة', 'التهاب حول الذروة', 'خراج حول الذروة'];
/** What may stand beside 46: its neighbours, and the one it bites on. */
export const BESIDE: readonly (readonly [string, string])[] = [
  ['45', 'المجاور له'],
  ['47', 'المجاور له'],
  ['36', 'مثله في الجهة الأخرى'],
  ['16', 'المقابل له فوق'],
];
export const NO_TESTS: Tests = { teeth: ['46'], now: {}, before: [], pulp: '', apex: '' };
export const SOME: Tests = {
  teeth: ['46', '45', '16'],
  now: {
    45: { cold: 'ألم يزول', tap: 'طبيعي' },
    46: { cold: 'ألم يستمر', heat: 'ألم يستمر', tap: 'مؤلم', press: 'طبيعي', sinus: 'لا' },
    16: { cold: 'ألم يزول', electric: '32' },
  },
  before: [
    {
      day: FIRST_DAY,
      by: OTHER,
      said: { 46: { cold: 'ألم يزول', tap: 'طبيعي' }, 45: { cold: 'ألم يزول' } },
    },
  ],
  pulp: 'التهاب لب غير ردود',
  apex: 'التهاب حول الذروة',
};
export const answerOf = (m: Mouthful, tooth: string, t: TestId | 'sinus') => m[tooth]?.[t] ?? '';
/** An empty answer takes the test back to «not done». */
export function tested(all: Tests, tooth: string, t: TestId | 'sinus', v: string): Tests {
  const said = Object.fromEntries(
    Object.entries({ ...all.now[tooth], [t]: v }).filter(([, x]) => x !== ''),
  );
  return { ...all, now: { ...all.now, [tooth]: said } };
}
/** The lines of the note: what was done, tooth by tooth, and never what was not. */
export function testLines(all: Tests): readonly string[] {
  const lines = all.teeth.flatMap((n) => {
    const said = [
      ...TESTS.map((t) => [t.name, answerOf(all.now, n, t.id)] as const),
      ['مجرى قيحي في اللثة', answerOf(all.now, n, 'sinus')] as const,
    ].filter(([, v]) => v !== '');
    return said.length > 0
      ? [`السن ${n}. ${said.map(([name, v]) => `${name}: ${v}`).join('، ')}.`]
      : [];
  });
  const names = [all.pulp, all.apex].filter(Boolean).join('، ');
  return [...lines, ...(names ? [`تشخيص السن ${all.teeth[0] ?? ''}: ${names}.`] : [])];
}
