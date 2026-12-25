// The Arabic of a report made into a file (spec A-12 criteria 27–29; slice A-12-03), the same in Excel
// and PDF: the names of the reports, their figures and columns, and the keys a report answers with. A
// key with no word here fails a test, never a file: it is shown as it came.
import type { Money, Report, ReportGroupBy, ReportKey } from '@shifa/contracts';

export const REPORT_TITLE: Readonly<Record<ReportKey, string>> = {
  revenue: 'الإيراد والتحصيل',
  receivables: 'الذمم',
  installments: 'الأقساط',
  expenses: 'المصاريف',
  rounding: 'التقريب وفرق الصرف',
  sessions: 'إغلاقات الصناديق',
  appointments: 'المواعيد والحضور',
  new_patients: 'المرضى الجدد',
  follow_ups: 'المراجعات',
};

export const GROUP_TITLE: Readonly<Record<ReportGroupBy, string>> = {
  doctor: 'حسب الطبيب',
  branch: 'حسب الفرع',
  service: 'حسب الخدمة',
  category: 'حسب البند',
  source: 'حسب المصدر',
  day: 'حسب اليوم',
  month: 'حسب الشهر',
};

/** The heading of the groups' first column. */
export const GROUP_HEAD: Readonly<Record<ReportGroupBy, string>> = {
  doctor: 'الطبيب',
  branch: 'الفرع',
  service: 'الخدمة',
  category: 'البند',
  source: 'المصدر',
  day: 'اليوم',
  month: 'الشهر',
};

/** Figures and columns by their key; a report whose key means something else has its own below. */
const LABELS: Readonly<Record<string, string>> = {
  issued: 'الإيراد',
  collected: 'التحصيل',
  discounts: 'الخصم',
  voided: 'الملغى',
  received: 'المقبوض من المرضى',
  expenses: 'المصاريف',
  rounding: 'فرق التقريب',
  rateGain: 'فرق الصرف',
  booked: 'المحجوز',
  seen: 'حضر',
  cancelled: 'ملغى',
  noShow: 'لم يحضر',
  noShowRate: 'نسبة عدم الحضور',
  walkIns: 'بدون موعد',
  registered: 'ملفات جديدة',
  firstVisits: 'أول زيارة',
  returning: 'مرضى عادوا',
  attended: 'حضروا',
  coming: 'قادمة',
  missed: 'فاتت',
  unbooked: 'لم تُحجز',
  total: 'المجموع',
  d0_30: 'حتى 30 يومًا',
  d31_60: 'من 31 إلى 60',
  d61_90: 'من 61 إلى 90',
  d91_more: 'أكثر من 90',
  credit: 'الرصيد',
  due: 'القيمة',
  paid: 'المدفوع',
  remaining: 'الباقي',
  count: 'العدد',
  number: 'رقم الفاتورة',
  dueDate: 'تاريخ الاستحقاق',
  sessions: 'الإغلاقات',
  short: 'النقص',
  over: 'الزيادة',
  countedOn: 'تاريخ العد',
  expected: 'المتوقع',
  counted: 'المعدود',
  difference: 'الفرق',
  approver: 'وافق عليه',
  lateMovements: 'حركات متأخرة',
  patient: 'المريض',
  doctor: 'الطبيب',
  branch: 'الفرع',
  category: 'البند',
  note: 'البيان',
  photo: 'صورة',
  status: 'الحالة',
  amount: 'المبلغ',
  doctorPayouts: 'حصص الأطباء المدفوعة',
};

export const labelOf = (key: string): string => LABELS[key] ?? key;

/** The keys a cell or a group carries in place of words. */
const CODES: Readonly<Record<string, string>> = {
  phone: 'هاتف',
  in_person: 'حضوري',
  walk_in: 'بدون موعد',
  web: 'ويب',
  app: 'التطبيق',
  booked: 'محجوز',
  confirmed: 'مؤكد',
  waiting: 'في الانتظار',
  in_room: 'في الغرفة',
  done: 'انتهى',
  no_show: 'لم يحضر',
  cancelled: 'ملغى',
  patient_request: 'ملغى: طلب المريض',
  clinic: 'ملغى: العيادة',
  doctor_leave: 'ملغى: إجازة الطبيب',
  other: 'ملغى: سبب آخر',
  declined: 'ملغى: لم تقبله العيادة',
  unanswered: 'ملغى: لم يُجب أحد على الطلب',
  photo: 'مرفقة',
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الاثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة',
  same_day: 'في اليوم نفسه',
  days_1_3: 'قبل 1 إلى 3 أيام',
  days_4_7: 'قبل 4 إلى 7 أيام',
  days_8_14: 'قبل 8 إلى 14 يومًا',
  days_15_more: 'قبل 15 يومًا أو أكثر',
  promised: 'وعد بالدفع',
  no_answer: 'لم يرد',
  wrong_number: 'رقم خاطئ',
};

export const codeText = (code: string): string => CODES[code] ?? code;

/** What lists the rows behind a figure: the heading on paper and the shorter name of the sheet. */
export interface SectionWords {
  readonly title: string;
  readonly sheet: string;
  /** The heading of the document's number. */
  readonly number?: string;
}

/** The rows each report is written out with, in this order; a report that is a list has none. */
export const SECTIONS: Readonly<Record<ReportKey, Readonly<Record<string, SectionWords>>>> = {
  revenue: {
    collected: { title: 'إيصالات التحصيل', sheet: 'الإيصالات', number: 'رقم الإيصال' },
    issued: { title: 'الفواتير الصادرة', sheet: 'الفواتير', number: 'رقم الفاتورة' },
  },
  expenses: { expenses: { title: 'المصاريف المدفوعة', sheet: 'قائمة المصاريف' } },
  rounding: {
    rounding: { title: 'فروق التقريب', sheet: 'فرق التقريب', number: 'رقم الإيصال' },
    rateGain: { title: 'فروق الصرف', sheet: 'فرق الصرف', number: 'رقم الإيصال' },
  },
  appointments: {
    booked: { title: 'المواعيد', sheet: 'قائمة المواعيد' },
    walkIns: { title: 'مراجعون بدون موعد', sheet: 'بدون موعد' },
  },
  new_patients: { registered: { title: 'الملفات الجديدة', sheet: 'قائمة الملفات' } },
  follow_ups: {
    attended: { title: 'مراجعات حضر أصحابها', sheet: 'حضروا' },
    coming: { title: 'مراجعات قادمة', sheet: 'قادمة' },
    missed: { title: 'مراجعات فاتت', sheet: 'فاتت' },
    cancelled: { title: 'مراجعات ملغاة', sheet: 'ملغاة' },
    unbooked: { title: 'مراجعات لم تُحجز', sheet: 'لم تُحجز' },
  },
  receivables: {},
  installments: {},
  sessions: {},
};

type Currency = Money['currency'];

/** Beside an amount on paper. */
export const CURRENCY_SHORT: Readonly<Record<Currency, string>> = {
  SYP: 'ل.س',
  TRY: 'ل.ت',
  USD: 'دولار',
};
export const CURRENCY_NAME: Readonly<Record<Currency, string>> = {
  SYP: 'ليرة سورية جديدة',
  TRY: 'ليرة تركية',
  USD: 'دولار أمريكي',
};

const MONTHS = [
  'كانون الثاني',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين الأول',
  'تشرين الثاني',
  'كانون الأول',
] as const;
/** `2026-11…` as «تشرين الثاني 2026». */
export const monthText = (day: string): string =>
  `${MONTHS[Number(day.slice(5, 7)) - 1] ?? ''} ${day.slice(0, 4)}`;

/** `222625` minor units as `2,226.25`: all three currencies have two digits (ADR-0018). */
export function amountText({ minor }: Pick<Money, 'minor'>): string {
  const negative = minor.startsWith('-');
  const digits = (negative ? minor.slice(1) : minor).padStart(3, '0');
  const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ',');
  return `${negative ? '-' : ''}${whole}.${digits.slice(-2)}`;
}

const ofAll = (
  count: number,
  all: boolean,
  names: readonly string[],
  words: readonly [string, string],
) => {
  if (all) return count > 1 ? `${words[0]} (${String(count)})` : (names[0] ?? words[0]);
  return names.length > 0 ? names.join('، ') : words[1];
};

/** «كل الفروع (2)», or the branches it covers by name. */
export const branchesText = (
  { coverage: { branches, ofBranches } }: Pick<Report, 'coverage'>,
  names: readonly string[],
): string => ofAll(ofBranches, branches === ofBranches, names, ['كل الفروع', 'فروع محددة']);

/** «كل الأطباء», or those chosen: the cashiers, in the drawers' report. */
export const membersText = (key: ReportKey, names: readonly string[], chosen: boolean): string => {
  const all = key === 'sessions' ? 'كل أمناء الصندوق' : 'كل الأطباء';
  return chosen ? names.join('، ') || 'أطباء محددون' : all;
};
