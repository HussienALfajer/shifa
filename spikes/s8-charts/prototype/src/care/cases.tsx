// The drawings of B-03a, one address for each state.
import { Box } from '../plans/ask.tsx';
import type { Case } from '../plans/frame.tsx';
import { Bare } from './bare.tsx';
import type { Op } from './before.tsx';
import { CareVisit, PULL, type Scene } from './care-visit.tsx';
import { chipOf } from './chips.tsx';
import { type Exam, NEW, PLACES } from './exam-model.ts';
import { FileCards } from './file-cards.tsx';
import {
  type Answers,
  all,
  type Care,
  DOCTOR,
  type FileItem,
  fileOf,
  HELPER,
  type Inr,
  RISKS,
  type RiskKey,
  says,
  TODAY,
  yes,
} from './model.ts';

const THEN = '14/09/2026';
const SAID: Answers = {
  thinner: yes({ which: 'وارفارين' }),
  bone: yes({ which: 'إبرة زوليدرونيك', why: 'هشاشة العظام', since: '2018', last: '2021' }),
  penicillin: yes({ did: 'طفح أو حكة، ضيق نفس' }),
  pressure: yes({ since: '2015' }),
  diabetes: yes({ how: 'مضبوط', since: '2019' }),
  kidney: says('unknown'),
  smoking: yes({ what: 'أركيلة' }),
};
const care = (over: Partial<Care> = {}): Care => ({
  she: false,
  child: false,
  answers: {},
  before: {},
  speaker: { self: !(over.child ?? false), name: '', kin: '' },
  file: [],
  ...over,
});
/** Every question answered on one day, and what it wrote. */
const full = (said: Answers, over: Partial<Care> = {}, day = THEN): Care => {
  const she = over.she ?? false;
  return care({
    answers: all(she, said, day),
    file: fileOf(all(she, said, day), HELPER, day),
    last: { day, by: HELPER, who: she ? 'المريضة' : 'المريض' },
    ...over,
  });
};
const NOW = { day: TODAY, by: HELPER, who: 'المريض' };
const WARFARIN: FileItem = {
  id: 'thinner',
  section: 'medicine',
  name: 'وارفارين',
  risk: 'anticoagulant',
  by: DOCTOR,
  day: '12/11/2026',
  source: 'clinic',
};
const some = Object.fromEntries(Object.entries(all(false, SAID, TODAY)).slice(0, 12)) as Answers;
const NEW_MEDICINE: FileItem = {
  id: 'rx',
  section: 'medicine',
  name: 'كلوبيدوغريل',
  risk: 'antiplatelet',
  by: 'د. باسل الخطيب',
  day: '02/12/2026',
  source: 'prescribed',
};
const WOMAN = full(
  { asthma: yes({ since: '2008' }), painkiller: yes({ did: 'طفح أو حكة' }) },
  { she: true },
);
const HEALTHY = full({}, {}, TODAY);
const RISKY = full(SAID);
/** The same file, confirmed today. */
const RISKY_TODAY: Care = { ...RISKY, answers: all(false, SAID, TODAY), last: NOW };
const OLD: Care = {
  ...RISKY,
  answers: {},
  before: all(false, SAID, '02/11/2025'),
  last: { day: '02/11/2025', by: HELPER, who: 'المريض' },
};
const withInr = (c: Care, inr: Inr): Care => ({ ...c, inr });

const visit = (id: string, name: string, scene: Scene): Case => ({
  id,
  name,
  draw: () => <CareVisit scene={scene} />,
});
const asks = (id: string, name: string, c: Care, over: Partial<Scene> = {}) =>
  visit(id, name, { care: c, view: 'questions', ...over });

export const QUESTIONS: readonly Case[] = [
  visit('visit', 'الزيارة: تبويب «الفحص»', {
    care: care(),
    view: 'home',
    hasLast: true,
    waiting: true,
  }),
  asks('asks', 'تُسأل لأول مرة', care()),
  asks('asks-woman', 'تُسأل مريضة لأول مرة', care({ she: true })),
  asks(
    'asks-some',
    'أُجيب نصفها',
    care({
      answers: some,
      file: fileOf(some, HELPER, TODAY),
      last: NOW,
    }),
  ),
  asks(
    'asks-clash',
    'الإجابة تخالف الملف',
    care({
      answers: { thinner: says('no') },
      file: [WARFARIN],
    }),
    { doctor: true },
  ),
  asks(
    'asks-app',
    'ذكر المريض شيئًا في التطبيق',
    care({
      file: [
        {
          ...WARFARIN,
          id: 'platelet',
          name: 'أسبرين',
          risk: 'antiplatelet',
          by: 'المريض',
          day: '20/12/2026',
          source: 'app',
        },
        {
          id: 'latex',
          section: 'allergy',
          name: 'لاتكس',
          detail: 'طفح أو حكة',
          by: 'المريض',
          day: '20/12/2026',
          source: 'app',
        },
      ],
      answers: { platelet: yes({ which: 'أسبرين' }), latex: yes({ did: 'طفح أو حكة' }) },
    }),
    { doctor: true },
  ),
  asks('asks-again', 'هل تغيّر شيء؟', { ...RISKY, file: [...RISKY.file, NEW_MEDICINE] }),
  asks('asks-again-woman', 'هل تغيّر شيء؟ لمريضة', WOMAN),
  asks('asks-old', 'مضى عليها أكثر من سنة', OLD),
  asks('asks-child', 'طفل يجيب عنه ولي أمره', care({ child: true })),
  asks('asks-hidden', 'القائمة مخفية عن العيادات', care({ file: [WARFARIN] }), { reach: 'hidden' }),
  asks('asks-offline', 'دون اتصال', RISKY, { reach: 'offline' }),
  asks('asks-read', 'للقراءة بعد التوقيع', RISKY_TODAY, { examState: 'signed' }),
  { id: 'loading', name: 'تُفتح', draw: () => <Bare id="loading" /> },
  { id: 'error', name: 'تعذّر الفتح', draw: () => <Bare id="error" /> },
  { id: 'denied', name: 'لا يحق له رؤيتها', draw: () => <Bare id="denied" /> },
];

const CANAL: Op = {
  kind: 'canal',
  done: false,
  tooth: '46',
  name: 'معالجة لبّية لرحى',
  place: 'الرحى الأولى السفلية اليمنى · التشخيص: التهاب لب غير ردود',
  charge: '60 دولارًا',
  consent: 'signed',
  signed: '03/01/2027',
};
const before = (id: string, name: string, c: Care, over: Partial<Scene> = {}) =>
  visit(id, name, { care: c, view: 'before', op: PULL, doctor: true, ...over });

export const BEFORE: readonly Case[] = [
  before(
    'before',
    'فيه مخاطر، ولم يُسأل اليوم',
    withInr({ ...RISKY, file: [...RISKY.file, NEW_MEDICINE] }, { value: 2.6, hours: 96 }),
  ),
  before('before-well', 'لا مخاطر، وكل شيء جاهز', HEALTHY),
  before('before-today', 'فيه مخاطر، وأُكّدت اليوم', withInr(RISKY_TODAY, { value: 2.4, hours: 23 })),
  before('before-never', 'لم تُسأل قط، ولا موافقة', care({ file: [WARFARIN] }), {
    op: { ...PULL, consent: 'none' },
  }),
  before(
    'before-part',
    'لم تكتمل الأسئلة',
    care({ answers: some, file: fileOf(some, HELPER, TODAY) }),
  ),
  before('before-old', 'أسئلة أقدم من سنة', withInr(OLD, { value: 3.1, hours: 5000 })),
  before('before-woman', 'مريضة: سؤال الحمل', WOMAN, { op: CANAL }),
  before(
    'before-clash',
    'الأجوبة تخالف الملف',
    care({
      answers: { ...all(false, {}, TODAY), platelet: yes({ which: 'أسبرين' }) },
      file: [WARFARIN],
      last: NOW,
    }),
  ),
  before(
    'before-child',
    'طفل: دون اسم من أجاب',
    full({}, { child: true, last: { ...NOW, who: 'ولي الأمر' } }, TODAY),
  ),
  before(
    'before-done',
    'عند «تم اليوم»، مع الموافقة والحساب',
    withInr(RISKY, { value: 2.8, hours: 47 }),
    {
      op: { ...PULL, done: true, consent: 'none' },
    },
  ),
  before('before-inr-none', 'وارفارين دون قيمة INR', RISKY_TODAY),
  before('before-inr-days', 'قيمة INR من أمس', withInr(RISKY_TODAY, { value: 2.8, hours: 47 })),
  before('before-inr-high', 'قيمة INR مرتفعة', withInr(RISKY_TODAY, { value: 4.6, hours: 3 })),
  before('before-canal', 'قبل سحب العصب', RISKY_TODAY, { op: CANAL }),
  before('before-hidden', 'القائمة مخفية', care({ file: [WARFARIN] }), { reach: 'hidden' }),
  before('before-offline', 'دون اتصال', withInr(RISKY, { value: 2.6, hours: 96 }), {
    reach: 'offline',
    op: { ...PULL, consent: 'unknown' },
  }),
];

const WELL = (ids: readonly string[]): Exam['looks'] =>
  Object.fromEntries(ids.map((id) => [id, { s: 'well' as const }]));
const WORK: Exam = {
  looks: WELL(['face', 'nodes', 'glands', 'lips', 'cheeks']),
  said: { right: 'الصنف الأول', overbite: '3' },
};
const FOUND: Exam = {
  looks: {
    ...WELL(PLACES.map((p) => p.id).filter((p) => p !== 'throat')),
    tongue: {
      s: 'found',
      f: {
        ...NEW,
        text: 'تقرّح غير مؤلم',
        side: 'الجانب الأيسر',
        mm: '6',
        photo: true,
        again: '19/01/2027',
      },
    },
    cheeks: { s: 'found', f: { ...NEW, text: 'خط أبيض من العض', side: 'يمين' } },
  },
  said: {
    right: 'الصنف الأول',
    left: 'الصنف الثاني',
    cross: 'لا',
    open: 'لا',
    grind: 'نعم',
    overbite: '3',
    overjet: '4',
  },
};
const JOINT: Exam = {
  ...FOUND,
  said: {
    ...FOUND.said,
    pain: 'نعم',
    move: 'لا',
    lock: 'لا',
    mm: '31',
    sound: 'طقطقة يمين',
    deviate: 'إلى اليمين',
    muscle: 'الماضغة يمين، الماضغة يسار',
  },
};
const DONE: Exam = {
  ...JOINT,
  said: { ...JOINT.said, s1: '1', s2: '2', s3: '1', s4: '1', s5: '3', s6: '2' },
};
const exam = (id: string, name: string, over: Partial<Scene> = {}) =>
  visit(id, name, { care: RISKY_TODAY, view: 'exam', doctor: true, ...over });

export const EXAM: readonly Case[] = [
  exam('exam', 'فحص جديد فارغ'),
  exam('exam-work', 'أثناء الفحص', { exam: WORK }),
  exam('exam-found', 'مشاهدات في الفم', { exam: FOUND }),
  exam('exam-last', 'بجانب الفحص السابق', { exam: WORK, hasLast: true, beside: true }),
  exam('exam-again', 'مشاهدة تنتظر مراجعة', { hasLast: true, waiting: true }),
  exam('exam-note', 'إضافته إلى الملاحظة', { exam: DONE, note: true }),
  exam('exam-signed', 'بعد التوقيع', { exam: DONE, examState: 'signed' }),
  exam('exam-offline', 'دون اتصال', { exam: WORK, examState: 'offline', reach: 'offline' }),
  visit('exam-refused', 'فحص لم يُقبل بعد عودة الشبكة', {
    care: RISKY_TODAY,
    view: 'home',
    refused: true,
    doctor: true,
  }),
  exam('exam-read', 'طبيب من اختصاص آخر يقرأ', { exam: DONE, examState: 'read', reach: 'read' }),
];
const JAW: readonly Case[] = [
  exam('joint', 'المفصل: لم يكتمل', { only: ['joint'], exam: { looks: {}, said: { pain: 'لا' } } }),
  exam('joint-needs', 'المفصل: يحتاج تقييمًا', { only: ['joint'], exam: JOINT }),
  exam('joint-none', 'المفصل: لا علامات', {
    only: ['joint'],
    exam: {
      looks: {},
      said: {
        pain: 'لا',
        move: 'لا',
        lock: 'لا',
        mm: '46',
        sound: 'لا',
        deviate: 'لا',
        muscle: 'لا',
      },
    },
  }),
  exam('wear', 'التآكل: لم يكتمل', {
    only: ['wear'],
    exam: { looks: {}, said: { s1: '1', s2: '2' } },
  }),
  exam('wear-done', 'التآكل: النتيجة', { only: ['wear'], exam: DONE }),
  exam('wear-none', 'التآكل: جزء بلا أسنان', {
    only: ['wear'],
    exam: {
      looks: {},
      said: { s1: 'لا أسنان', s2: '2', s3: '1', s4: '1', s5: '3', s6: 'لا أسنان' },
    },
  }),
  exam('wear-child', 'التآكل: أسنان لبنية', {
    only: ['joint', 'wear'],
    care: full({}, { child: true }, TODAY),
  }),
];
export const JAWS = JAW;

const CHIP: Readonly<Record<RiskKey, string>> = {
  anticoagulant: 'وارفارين',
  antiplatelet: 'أسبرين',
  bone_drug: 'إبرة زوليدرونيك، سابقًا',
  endocarditis: 'صمام صناعي',
  bleeding: 'نزف لا يتوقف بسهولة',
  immunity: 'مناعة ضعيفة',
  jaw_radiation: 'علاج بالأشعة على الرأس أو العنق',
};
function ChipSheet() {
  return (
    <div className="v-visit">
      <Box title="شارات الخطر الجديدة">
        <ul className="b2-rows">
          {(Object.keys(RISKS) as RiskKey[]).map((risk) => (
            <li key={risk} className="b2-row">
              <div className="b2-what">
                <span>
                  {chipOf({
                    id: risk,
                    section: 'chronic',
                    name: CHIP[risk],
                    risk,
                    ...(risk === 'jaw_radiation' ? { detail: '2019' } : {}),
                    by: '',
                    day: '',
                    source: 'clinic',
                  })}
                </span>
                <span>{`قبل القلع: ${RISKS[risk].advice.pull}`}</span>
                <span>{`قبل سحب العصب: ${RISKS[risk].advice.canal}`}</span>
                <span className="text-caption text-text-muted">{`المصدر: ${RISKS[risk].source}`}</span>
              </div>
            </li>
          ))}
        </ul>
      </Box>
    </div>
  );
}
export const FILE: readonly Case[] = [
  { id: 'file', name: 'ملف المريض', draw: () => <FileCards care={RISKY} /> },
  { id: 'file-empty', name: 'ملف لم يُسأل صاحبه', draw: () => <FileCards care={care()} empty /> },
  { id: 'chips', name: 'شارات الخطر الجديدة', draw: () => <ChipSheet /> },
];
