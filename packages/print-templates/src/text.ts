// What data becomes on paper: HTML-escaped text, isolated runs, Arabic words for keys, dates day
// first with Western digits (ADR-0034; spec A-08 criterion 23). Everything a person typed goes
// through `esc` or `bdi`; nothing of it ever reaches CSS or the script.
import type { Drug, PageData } from '@shifa/contracts';

const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Text for an element or a quoted attribute. */
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

/** Text whose direction is its own, so its punctuation stays with it. */
export const bdi = (text: string): string => `<bdi>${esc(text)}</bdi>`;
/** A paragraph: right to left when it has an Arabic word, whatever drug's name it begins with. */
export const prose = (text: string): string =>
  /\p{Script=Arabic}/u.test(text) ? `<bdi dir="rtl">${esc(text)}</bdi>` : bdi(text);
/** A number, a phone, a date or a Latin name: always left to right, never broken in two. */
export const ltr = (text: string): string => `<bdi class="ltr" dir="ltr">${esc(text)}</bdi>`;

/** `2026-12-23` as `23/12/2026`. */
export function dayText(day: string): string {
  const [year = '', month = '', date = ''] = day.split('-');
  return `${date}/${month}/${year}`;
}

/** «23/12/2026 الساعة 11:32» in the clinic's zone, as HTML. */
export function momentText(at: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(at));
  const of = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  const day = ltr(`${of('day') ?? ''}/${of('month') ?? ''}/${of('year') ?? ''}`);
  return `${day} الساعة ${ltr(`${of('hour') ?? ''}:${of('minute') ?? ''}`)}`;
}

/** «سنة واحدة», «سنتان», «3 سنوات», «34 سنة»; 100 and 101 take the noun of 100. */
function counted(n: number, [one, two, few, many]: readonly [string, string, string, string]) {
  if (n === 1) return one;
  if (n === 2) return two;
  const rest = n % 100;
  return `${String(n)} ${rest >= 3 && rest <= 10 ? few : many}`;
}

/** «34 سنة», «8 أشهر», «أقل من شهر», with «تقريبًا» for an estimated birth date. */
export function ageText({ years, months, estimated }: PageData['patient']['age']): string {
  const text =
    months === null
      ? years === 0
        ? 'أقل من سنة'
        : counted(years, ['سنة واحدة', 'سنتان', 'سنوات', 'سنة'])
      : months === 0
        ? 'أقل من شهر'
        : counted(months, ['شهر واحد', 'شهران', 'أشهر', 'شهرًا']);
  return estimated ? `${text} تقريبًا` : text;
}

export const SEX_TEXT = { male: 'ذكر', female: 'أنثى' } as const;
export const TITLE_TEXT = { dr: 'د.', prof_dr: 'أ.د.' } as const;
export const LICENCE_TEXT = { licence: 'رقم الترخيص', syndicate: 'رقم النقابة' } as const;

/** The form as a pharmacist reads it after the name. */
export const FORM_TEXT: Readonly<Record<Drug['form'], string>> = {
  tablet: 'أقراص',
  chewable: 'أقراص للمضغ',
  effervescent: 'أقراص فوّارة',
  capsule: 'كبسولات',
  syrup: 'شراب',
  suspension: 'معلّق فموي',
  oral_drops: 'نقط فموية',
  sachet: 'أكياس',
  lozenge: 'أقراص استحلاب',
  mouthwash: 'مضمضة',
  oral_gel: 'هلام فموي',
  sublingual: 'أقراص تحت اللسان',
  cream: 'كريم',
  ointment: 'مرهم',
  gel: 'هلام',
  lotion: 'غسول',
  solution: 'محلول',
  shampoo: 'شامبو',
  powder: 'بودرة',
  patch: 'لصاقة',
  eye_drops: 'قطرة عينية',
  eye_ointment: 'مرهم عيني',
  ear_drops: 'قطرة أذنية',
  nasal_drops: 'قطرة أنفية',
  nasal_spray: 'بخاخ أنفي',
  inhaler: 'بخاخ صدري',
  nebuliser: 'محلول إرذاذ',
  suppository: 'تحاميل',
  enema: 'رحضة',
  vaginal_tablet: 'أقراص مهبلية',
  vaginal_cream: 'كريم مهبلي',
  injection: 'حقن',
  other: '',
};

export const KIND_TEXT = {
  prescription: 'وصفة',
  sick_leave: 'إجازة مرضية',
  medical_report: 'تقرير طبي',
  referral: 'رسالة إحالة',
  dental_chart: 'مخطط الأسنان',
  dental_offer: 'عرض خطة علاج',
  dental_consent: 'موافقة على علاج',
} as const;
