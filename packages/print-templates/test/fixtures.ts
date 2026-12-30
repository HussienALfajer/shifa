// Papers for the tests: names from the synthetic generator, drugs and words of the drawings, and
// pictures drawn here (no real signature or stamp).
import type { Drug, PageData, PageImages, PrintLayout, RxLineContent } from '@shifa/contracts';
import { createRandom, fullName, generatePersonName } from '@shifa/testing';
import { PNG } from 'pngjs';

const random = createRandom(2026_12_24);
const name = (sex: 'male' | 'female') =>
  fullName(generatePersonName(random, { sex, region: 'aleppo', adult: true }));

export const LAYOUT: PrintLayout = {
  paper: 'a5',
  header: 'system',
  topMm: 35,
  bottomMm: 20,
  logo: 'right',
  text: 'normal',
  fileNumber: true,
};

export const drug = (
  nameLatin: string | null,
  strength: string | null,
  form: Drug['form'],
  nameAr: string | null = null,
): Drug => ({
  source: nameLatin === null ? 'clinic' : 'platform',
  id: 'drug',
  nameLatin,
  nameAr,
  strength,
  form,
  route: 'oral',
  group: null,
  tradeNames: [],
  special: false,
  state: 'active',
});

export const line = (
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
export const free = (named: string, instruction: string): RxLineContent => ({
  drug: null,
  freeText: { name: named, instruction },
  dose: null,
  quantity: null,
  note: null,
  instruction,
});

export const THREE = [
  line(
    drug('Paracetamol', '500 mg', 'tablet'),
    'حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام',
    {
      count: 15,
    },
  ),
  line(drug('Chlorhexidine', '0.12%', 'mouthwash'), '15 مل · مرتين يوميًا · لمدة 7 أيام', {
    note: 'لا تُبتلع',
  }),
  line(drug('Sodium chloride', '0.9%', 'nasal_spray'), 'بختان · 3 مرات يوميًا · لمدة 5 أيام'),
];
export const LONG_NAME = 'Aluminium hydroxide + Magnesium hydroxide + Simeticone';
const LONG = [
  line(
    drug(LONG_NAME, '200 mg + 200 mg + 25 mg/5 mL', 'suspension'),
    '10 مل · 3 مرات يوميًا · بعد الطعام · لمدة 10 أيام',
  ),
  line(
    drug('Amoxicillin + Clavulanic acid', '625 mg', 'tablet'),
    'حبة واحدة · 3 مرات يوميًا · مع الطعام · لمدة 7 أيام',
    { count: 21 },
  ),
  line(drug(null, null, 'lozenge', 'عسل وليمون'), 'قرص واحد · 4 مرات يوميًا · لمدة 5 أيام', {
    count: 20,
  }),
];
const MORE = ['Azithromycin', 'Omeprazole', 'Loratadine', 'Amlodipine'].map((latin) =>
  line(drug(latin, '10 mg', 'capsule'), 'كبسولة واحدة · مرة يوميًا · لمدة 7 أيام', { count: 7 }),
);
export const FIFTEEN = [
  ...THREE,
  ...LONG,
  ...MORE,
  free('محلول ملحي دافئ للغرغرة', 'نصف ملعقة صغيرة ملح في كأس ماء دافئ، غرغرة 3 مرات يوميًا'),
  ...['كمادات دافئة على الرقبة', 'بخار ماء دافئ', 'شاي أعشاب دافئ', 'مرطب شفاه'].map((n) =>
    free(n, 'مرة يوميًا'),
  ),
];
export const LONG_LINES = LONG;

export const ADVICE =
  'سوائل دافئة وراحة. مراجعة فورية إن ظهر ضيق نفس أو استمرت الحرارة أكثر من 3 أيام.';

export const page = (
  extra: Partial<PageData> = {},
  layout: Partial<PrintLayout> = {},
): PageData => ({
  kind: 'prescription',
  clinic: {
    name: 'عيادة الشفاء التجريبية',
    secondLine: 'طب أسرة · أسنان · عظمية',
    footer: 'الدوام من السبت إلى الخميس',
    address: 'حلب، شارع تجريبي 12',
    phones: ['021 000 0000'],
    logo: { fileId: '018f0000-0000-7000-8000-000000000001', width: 240, height: 240 },
  },
  doctor: {
    title: 'dr',
    name: DOCTOR,
    specialty: 'اختصاصي طب الأسرة',
    licence: { kind: 'licence', number: '00000' },
  },
  patient: {
    name: PATIENT,
    age: { years: 34, months: null, estimated: false },
    sex: 'female',
    fileNumber: 10233,
  },
  content: { lines: [...THREE], advice: ADVICE },
  report: null,
  mouth: null,
  offer: null,
  consent: null,
  diagnosis: null,
  customFields: [],
  signing: 'hand',
  stamped: false,
  issuedOn: '2026-12-16',
  layoutVersion: 1,
  template: { url: 'shifa:print/prescription', version: 1 },
  number: '2026-000431',
  replacesNumber: null,
  mark: null,
  timeZone: 'Asia/Damascus',
  ...extra,
  layout: { ...LAYOUT, ...layout },
});
const DOCTOR = name('male');
export const PATIENT = name('female');

// ---- Reports ----

const TEMPLATES = {
  sick_leave: 'shifa:core/sick-leave',
  medical_report: 'shifa:core/medical-report',
  referral: 'shifa:core/referral',
} as const;
type Content = NonNullable<PageData['report']>;

/** A report's paper, A4 as the clinic's layout says for reports. */
export const report = (
  kind: keyof typeof TEMPLATES,
  answers: Readonly<Record<string, string>>,
  content: Partial<Content> = {},
  extra: Partial<PageData> = {},
): PageData =>
  page(
    {
      kind,
      content: { lines: [], advice: null },
      template: { url: 'shifa:print/report', version: 1 },
      report: {
        template: { url: TEMPLATES[kind], version: 1 },
        answers: Object.entries(answers).map(([linkId, text]) => ({ linkId, text })),
        visitDay: '2026-12-16',
        ownVisit: true,
        leave: null,
        ...content,
      },
      ...extra,
    },
    { paper: 'a4' },
  );

/** Over the end of the year. */
export const LEAVE = {
  from: '2026-12-30',
  to: '2027-01-03',
  days: 5,
  firstDayAfter: '2027-01-04',
} as const;

export const HISTORY =
  'سعال جاف مع حرارة منذ أربعة أيام، يزداد ليلًا. لا ضيق نفس ولا ألم صدري. تناولت خافض حرارة وتحسنت جزئيًا.';
/** Twelve paragraphs: more than one A4 page beside the others. */
export const LONG_HISTORY = Array.from(
  { length: 12 },
  (_, i) => `الزيارة ${String(i + 1)}: ${HISTORY} ${HISTORY}`,
).join('\n');

type Draw = (x: number, y: number) => readonly [number, number, number, number] | null;
function picture(width: number, height: number, draw: Draw): string {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dot = draw(x, y) ?? [0, 0, 0, 0];
      dot.forEach((value, i) => {
        png.data[(y * width + x) * 4 + i] = value;
      });
    }
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
}

export const IMAGES: PageImages = {
  logo: picture(240, 240, (x, y) => {
    const far = Math.hypot(x - 120, y - 120);
    const cross = (Math.abs(x - 120) < 16 || Math.abs(y - 120) < 16) && far < 80;
    return (far < 118 && far > 100) || cross ? [31, 111, 92, 255] : null;
  }),
  signature: picture(420, 150, (x, y) =>
    Math.abs(y - 75 - 45 * Math.sin(x / 24) * (1 - x / 500)) < 5 ? [20, 30, 80, 255] : null,
  ),
  stamp: picture(260, 260, (x, y) => {
    const far = Math.hypot(x - 130, y - 130);
    return (far < 128 && far > 118) || (far < 96 && far > 90) ? [40, 60, 160, 255] : null;
  }),
};
export const LOGO_ONLY: PageImages = { ...IMAGES, signature: null, stamp: null };
