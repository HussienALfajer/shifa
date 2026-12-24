// The live sample of «هوية العيادة والطباعة» and its «طباعة تجريبية» (spec A-08 criteria 29, 52): the
// clinic's letterhead and choices around an invented doctor and patient. Never a real signature.
import type { Drug, PageData, PrintLayout, RxLineContent } from '@shifa/contracts';

const drug = (
  id: string,
  nameLatin: string,
  nameAr: string,
  strength: string,
  form: Drug['form'],
) =>
  ({
    source: 'platform',
    id,
    nameLatin,
    nameAr,
    strength,
    form,
    route: 'oral',
    group: null,
    tradeNames: [],
    special: false,
    state: 'active',
  }) satisfies Drug;

const line = (
  of: Drug,
  instruction: string,
  { count = null, note = null }: { count?: number | null; note?: string | null } = {},
): RxLineContent => ({
  drug: of,
  freeText: null,
  dose: null,
  quantity: count === null ? null : { value: count, computed: true },
  note,
  instruction,
});

const LINES: readonly RxLineContent[] = [
  line(
    drug('sample-1', 'Paracetamol', 'باراسيتامول', '500 mg', 'tablet'),
    'حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام',
    { count: 15 },
  ),
  line(
    drug('sample-2', 'Chlorhexidine', 'كلورهيكسيدين', '0.12%', 'mouthwash'),
    '15 مل · مرتين يوميًا · بعد الطعام · لمدة 7 أيام',
    { note: 'لا تُبتلع' },
  ),
  line(
    drug('sample-3', 'Sodium chloride', 'كلوريد الصوديوم', '0.9%', 'nasal_spray'),
    'بختان · 3 مرات يوميًا · لمدة 5 أيام',
  ),
];

const REPORT_WORDS = [
  [
    'history',
    'سعال جاف مع حرارة منذ أربعة أيام، يزداد ليلًا. لا ضيق نفس ولا ألم صدري. تناولت خافض حرارة وتحسنت جزئيًا.',
  ],
  ['findings', 'الحرارة 37.8. البلعوم محتقن دون نتحة. الصدر صافٍ على الجانبين.'],
  ['diagnosis', 'التهاب بلعوم فيروسي حاد.'],
  ['recommendation', 'راحة وسوائل دافئة، ومراجعة بعد أسبوع إن لم تتحسن.'],
] as const;

/** A medical report of nobody, likewise: what the layout of the reports looks like. */
export const sampleReportPage = (
  clinic: PageData['clinic'],
  layout: PrintLayout,
  today: string,
): PageData => ({
  ...samplePage(clinic, layout, today),
  kind: 'medical_report',
  content: { lines: [], advice: null },
  template: { url: 'shifa:print/report', version: 1 },
  report: {
    template: { url: 'shifa:core/medical-report', version: 1 },
    answers: REPORT_WORDS.map(([linkId, text]) => ({ linkId, text })),
    visitDay: today,
    ownVisit: true,
    leave: null,
  },
});

/** A prescription of nobody, with this letterhead and layout as they are on the screen, saved or not. */
export const samplePage = (
  clinic: PageData['clinic'],
  layout: PrintLayout,
  today: string,
): PageData => ({
  kind: 'prescription',
  clinic,
  doctor: {
    title: 'dr',
    name: 'سامر حداد',
    specialty: 'اختصاصي طب الأسرة',
    licence: { kind: 'licence', number: '00000' },
  },
  patient: {
    name: 'ريم أحمد العلي',
    age: { years: 34, months: null, estimated: false },
    sex: 'female',
    fileNumber: 10233,
  },
  content: {
    lines: [...LINES],
    advice: 'سوائل دافئة وراحة. مراجعة فورية إن ظهر ضيق نفس أو استمرت الحرارة أكثر من 3 أيام.',
  },
  report: null,
  diagnosis: null,
  customFields: [],
  signing: 'hand',
  stamped: false,
  issuedOn: today,
  layout,
  layoutVersion: 0,
  template: { url: 'shifa:print/prescription', version: 1 },
  number: null,
  replacesNumber: null,
  mark: null,
  timeZone: 'Asia/Damascus',
});
