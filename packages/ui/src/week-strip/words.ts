// The words of WeekStrip in Arabic and English (A-04-01, sheet A04SheetWeekStrip).
import type { WeekStripKind } from './week-strip.tsx';

export interface WeekStripWords {
  title: string;
  loading: string;
  /** Saturday first (OD-61). */
  days: readonly string[];
  /** A kind as a lane's description says it. */
  kind: Record<WeekStripKind, string>;
  legend: Record<WeekStripKind, string>;
  off: string;
  comma: string;
  sum: (days: number, hours: number) => string;
}

/** Arabic counting: 1 يوم، 2 يومان، 3–10 أيام، 11 and up يومًا; the same for ساعة. */
function arabicCount(n: number, [one, two, few, many]: readonly [string, string, string, string]) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${String(n)} ${few}`;
  return `${String(n)} ${many}`;
}

export const WEEK_WORDS: Record<'rtl' | 'ltr', WeekStripWords> = {
  rtl: {
    title: 'الأسبوع في لمحة',
    loading: 'جارٍ تحميل الأسبوع',
    days: ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'],
    kind: { slot: 'بالوقت', queue: 'بأرقام الدور', other: 'فرع آخر', conflict: 'تعارض' },
    legend: {
      slot: 'بالوقت',
      queue: 'بأرقام الدور',
      other: 'فرع آخر (للعلم، لا يُعدَّل هنا)',
      conflict: 'تعارض',
    },
    off: 'لا عمل',
    comma: '، ',
    sum: (days, hours) =>
      `${arabicCount(days, ['يوم واحد', 'يومان', 'أيام', 'يومًا'])} · ${arabicCount(hours, ['ساعة واحدة', 'ساعتان', 'ساعات', 'ساعة'])} في الأسبوع`,
  },
  ltr: {
    title: 'Week at a glance',
    loading: 'Loading the week',
    days: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    kind: {
      slot: 'by time',
      queue: 'by queue number',
      other: 'other branch',
      conflict: 'conflict',
    },
    legend: {
      slot: 'By time',
      queue: 'By queue number',
      other: 'Other branch (read only)',
      conflict: 'Conflict',
    },
    off: 'off',
    comma: ', ',
    sum: (days, hours) =>
      `${String(days)} ${days === 1 ? 'day' : 'days'} · ${String(hours)} h a week`,
  },
};
