// The drawings of B-03b and of the operation in B-03c, one address for each state.
import { all, type Care, HELPER, TODAY } from '../care/model.ts';
import type { Case } from '../plans/frame.tsx';
import { PlanScreen } from '../plans/plan-screen.tsx';
import { AppAnswers, ReceptionPlan } from '../plans/reception.tsx';
import { recordsMouth } from '../visit/examples.ts';
import type { Mouth } from '../visit/mouth.ts';
import { Visit } from '../visit/visit.tsx';
import { Copy, FileWaits, RootPiece, SignAsk, TwoOpen } from './begun.tsx';
import {
  corrected,
  FILLED,
  LATE,
  NEW_SESSION,
  SECOND,
  START,
  type Work,
  written,
} from './model.ts';
import { CANAL, PULLS } from './ops.tsx';
import { FULL, surgery, tooth } from './surgery-model.ts';
import { SOME } from './tests-model.ts';
import { type ToothScene, ToothVisit } from './tooth-visit.tsx';

const ASKED: Care = {
  she: false,
  child: false,
  answers: all(false, {}, TODAY),
  before: {},
  speaker: { self: true, name: '', kin: '' },
  file: [],
  last: { day: TODAY, by: HELPER, who: 'المريض' },
};
const at = (id: string, name: string, over: Partial<ToothScene>): Case => ({
  id,
  name,
  draw: () => <ToothVisit scene={{ care: ASKED, view: 'canal', ...over }} />,
});
const edit = (
  w: Work,
  name: string,
  change: (c: Work['canals'][number]) => Work['canals'][number],
) => ({
  ...w,
  canals: w.canals.map((c) => (c.name === name ? change(c) : c)),
});

export const NERVE: readonly Case[] = [
  at('teeth', 'الأسنان: من هنا يبدأ كل شيء', { view: 'teeth' }),
  at('tests', 'اختبارات العصب، فارغة', { view: 'tests' }),
  at('tests-some', 'اختبارات مع سنين للمقارنة', { view: 'tests', tests: SOME }),
  at('tests-signed', 'اختبارات بعد التوقيع', { view: 'tests', tests: SOME, reads: 'signed' }),
];

const WORKING: Work = {
  ...edit(
    edit(SECOND, 'MB', (c) => written(c, 'state', 'filled')),
    'ML',
    (c) => written(c, 'state', 'shaped'),
  ),
  now: { ...NEW_SESSION, dam: 'نعم' },
};
export const CANALS_OF: readonly Case[] = [
  at('canal-before', 'قبل البدء: الصفحة التي اعتمدتها', { view: 'before', op: CANAL }),
  at('canal', 'الجلسة الأولى، فارغة', { work: START }),
  at('canal-second', 'الجلسة الثانية، وفيها قيم سابقة', { work: SECOND }),
  at('canal-work', 'أثناء الجلسة الثانية', { work: WORKING, tests: SOME }),
  at('canal-fix', 'قيمة صُحّحت', {
    work: edit(SECOND, 'MB', (c) =>
      corrected(written(c, 'length', '20'), 'length', 'خطأ في القياس'),
    ),
  }),
  at('canal-slip', 'طول لا يمكن أن يكون صحيحًا', {
    work: edit(SECOND, 'MB', (c) => written(c, 'length', '195')),
  }),
  at('canal-clash', 'كتب طبيبان على قناة واحدة', { work: SECOND, notices: ['clash'] }),
  at('canal-consent', 'سحب المريض موافقته بين جلستين', { work: SECOND, notices: ['consent'] }),
  at('canal-late', 'لم يكتمل منذ أسابيع', { work: LATE, notices: ['late'] }),
  at('canal-offline', 'دون اتصال', { work: WORKING, notices: ['offline'] }),
  at('canal-unlinked', 'جلسة لم تُربط بعد', { view: 'teeth', work: SECOND, unlinked: true }),
  at('canal-signed', 'بعد التوقيع', { work: FILLED, reads: 'signed' }),
  at('canal-read', 'طبيب من اختصاص آخر يقرأ', { work: SECOND, reads: 'other' }),
];
export const ENDS: readonly Case[] = [
  at('canal-filled', 'حُشيت القنوات كلها', { work: FILLED }),
  at('canal-finish', 'اكتمل، مع الحساب', { work: FILLED, first: { what: 'finish' } }),
  at('canal-finish-left', 'اكتمل، وبقيت قناة', { work: WORKING, first: { what: 'finish' } }),
  at('canal-finish-free', 'اكتمل دون خطة', {
    work: FILLED,
    money: 'none',
    first: { what: 'finish' },
  }),
  at('canal-finish-agreed', 'اكتمل، ومحسوب في اتفاق', {
    work: FILLED,
    money: 'agreed',
    first: { what: 'finish' },
  }),
  at('canal-done', 'بعد أن اكتمل', { work: { ...FILLED, phase: 'finished' } }),
  at('canal-stop', 'إيقاف العلاج', { work: SECOND, first: { what: 'stop' } }),
  at('canal-stopped', 'علاج أُوقف', {
    work: {
      ...SECOND,
      phase: 'stopped',
      stop: { why: 'قرر المريض ألا يكمل', left: 'حشوة مؤقتة' },
    },
  }),
  at('canal-unfinished', 'عُلّم مكتملًا خطأً', { work: { ...SECOND, phase: 'unfinished' } }),
  at('canal-pull', 'خُطّط لقلع السن', { work: { ...SECOND, phase: 'pull' } }),
  at('canal-over', 'قُلع السن', { work: { ...SECOND, phase: 'over' } }),
  { id: 'canal-two', name: 'علاجان مفتوحان بعد دمج ملفين', draw: () => <TwoOpen /> },
];

const begunMouth = (): Mouth => ({
  ...recordsMouth(),
  begun: { 46: { since: '22/12/2026', by: 'د. باسل الخطيب', times: 'جلسة واحدة' } },
});
const mouth = (id: string, name: string, flat: boolean): Case => ({
  id,
  name,
  draw: () => <Visit found={{ id, name, start: begunMouth }} flat={flat} compact={false} />,
});
export const BEGUN: readonly Case[] = [
  mouth('mouth-begun', 'الفم: السن 46 بدأ ولم يكتمل', false),
  mouth('mouth-begun-flat', 'الفم المسطح', true),
  { id: 'plan-begun', name: 'خطة الطبيب', draw: () => <PlanScreen id="begun" /> },
  {
    id: 'plan-begun-stop',
    name: 'إيقاف خطة فيها علاج بدأ',
    draw: () => <PlanScreen id="begun" first="stop" />,
  },
  { id: 'desk-begun', name: 'الخطة عند الاستقبال', draw: () => <ReceptionPlan id="begun" /> },
  {
    id: 'desk-begun-no',
    name: 'رفض المريض علاجًا بدأ',
    draw: () => <AppAnswers empty={false} begun />,
  },
  { id: 'file-waits', name: 'ملف المريض: ما لم يكتمل', draw: () => <FileWaits /> },
  { id: 'copy-begun', name: 'ما يقرؤه المريض', draw: () => <Copy /> },
];

const cut = (id: string, name: string, over: Partial<ToothScene>) =>
  at(id, name, { view: 'surgery', op: PULLS, surgery: surgery(), ...over });
export const SURGERY: readonly Case[] = [
  at('surgery-before', 'قبل القلع: تأكد من السن', { view: 'before', op: PULLS }),
  at('surgery-before-two', 'قبل قلع سنين، والموافقة على واحد', {
    view: 'before',
    op: {
      ...PULLS,
      tooth: '38 و48',
      place: 'ضرسا العقل السفليان',
      charge: '1,800 ل.ت',
      consent: 'none',
      unsigned: '48',
      teeth: [
        { n: 38, reason: 'انطمار', film: '20/12/2026' },
        { n: 48, reason: 'التهاب متكرر حوله' },
      ],
    },
  }),
  cut('surgery', 'الملاحظة، فارغة', {}),
  cut('surgery-one', 'قلع جراحي واحد', { surgery: FULL }),
  cut('surgery-several', 'ثلاثة أسنان، تعذّر أحدها', {
    surgery: {
      ...FULL,
      teeth: [
        tooth(18, { way: 'بسيط', out: 'خرج كاملًا' }),
        tooth(38, { way: 'جراحي', how: 'أُزيل عظم', out: 'خرج كاملًا' }),
        tooth(48, { way: 'جراحي', how: 'شُقّت اللثة', out: 'لم يُقلع اليوم' }),
      ],
    },
  }),
  cut('surgery-root', 'بقيت قطعة من الجذر', {
    surgery: {
      ...FULL,
      teeth: [tooth(38, { way: 'جراحي', out: 'بقيت قطعة من جذره' })],
    },
  }),
  cut('surgery-hurt', 'حدثت مضاعفات', {
    surgery: { ...FULL, hurt: 'خدر في الشفة أو اللسان', words: 'شُرح للمريض، ويُراجع بعد أسبوع' },
  }),
  cut('surgery-done', 'بعد «تم اليوم»', { surgery: { ...FULL, done: true } }),
  at('surgery-other', 'جراحة أخرى: الاختيار', { view: 'other' }),
  cut('surgery-drain', 'جراحة أخرى: تصريف خراج', {
    surgery: surgery({
      teeth: [],
      other: { name: 'تصريف خراج', place: 'السن 46', price: '400 ل.ت' },
      numb: 'موضعي بالارتشاح',
    }),
  }),
  cut('surgery-offline', 'دون اتصال', { surgery: FULL, notices: ['offline'] }),
  cut('surgery-signed', 'بعد التوقيع', { surgery: { ...FULL, done: true }, reads: 'signed' }),
  { id: 'surgery-sign', name: 'التوقيع والسن لم يُعلَّم مقلوعًا', draw: () => <SignAsk /> },
  { id: 'root-piece', name: 'بقايا جذر بعد أشهر', draw: () => <RootPiece /> },
  { id: 'root-implant', name: 'زرعة فوق بقايا جذر', draw: () => <RootPiece implant /> },
];
