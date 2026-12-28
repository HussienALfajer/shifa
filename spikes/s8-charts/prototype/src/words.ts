// The words of the charts. One place, so that a doctor's remark on a term is changed once.
import { isPrimary, isRight, isUpper, type Surface, toothArt } from './art/tooth.ts';
import type { SurfaceItem, Whole } from './dental/model.ts';

const PERMANENT_NAMES = [
  'الثنية',
  'الرباعية',
  'الناب',
  'الضاحك الأول',
  'الضاحك الثاني',
  'الرحى الأولى',
  'الرحى الثانية',
  'الرحى الثالثة',
];
const PRIMARY_NAMES = ['الثنية', 'الرباعية', 'الناب', 'الرحى الأولى', 'الرحى الثانية'];
const MASCULINE = new Set(['الناب', 'الضاحك الأول', 'الضاحك الثاني']);

export function toothName(n: number): string {
  const name = (isPrimary(n) ? PRIMARY_NAMES : PERMANENT_NAMES)[(n % 10) - 1] ?? '';
  const he = MASCULINE.has(name);
  const milk = isPrimary(n) ? (he ? ' اللبني' : ' اللبنية') : '';
  const arch = isUpper(n) ? (he ? ' العلوي' : ' العلوية') : he ? ' السفلي' : ' السفلية';
  const right = isRight(n);
  const side = he ? (right ? ' الأيمن' : ' الأيسر') : right ? ' اليمنى' : ' اليسرى';
  return `${name}${milk}${arch}${side}`;
}

export function surfaceName(n: number, s: Surface): string {
  const front = toothArt(n).kind === 'anterior';
  switch (s) {
    case 'M':
      return 'الإنسي';
    case 'D':
      return 'الوحشي';
    case 'O':
      return front ? 'الحد القاطع' : 'الإطباقي';
    case 'B':
      return front ? 'الشفوي' : 'الدهليزي';
    case 'L':
      return isUpper(n) ? 'الحنكي' : 'اللساني';
  }
}

/** The same side in plain words, beside the dentist's own. */
export function plainSurface(n: number, s: Surface): string {
  const front = toothArt(n).kind === 'anterior';
  switch (s) {
    case 'M':
      return 'نحو المنتصف';
    case 'D':
      return 'بعيدًا عنه';
    case 'O':
      return front ? 'حافة السن' : 'وجه المضغ';
    case 'B':
      return front ? 'جهة الشفة' : 'جهة الخد';
    case 'L':
      return isUpper(n) ? 'جهة الحنك' : 'جهة اللسان';
  }
}

export const ITEM_NAME: Readonly<Record<SurfaceItem | Whole, string>> = {
  caries: 'نخر',
  filling: 'حشوة',
  crown: 'تاج',
  rootCanal: 'معالجة لبّية',
  implant: 'زرعة',
  extracted: 'مقلوع',
  missing: 'غير موجود',
};
/** As the plan says it: a thing to do, not a state. */
export const plannedName = (item: SurfaceItem | Whole) =>
  item === 'extracted' ? 'قلع' : ITEM_NAME[item];
