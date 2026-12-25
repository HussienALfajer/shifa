// The words of CalendarGrid in Arabic and English (A-04-01, sheet A04SheetCalendarGrid).

export interface CalendarWords {
  label: string;
  loading: string;
  extra: string;
  extraName: string;
  confirmed: string;
  awaiting: string;
  of: string;
  queue: string;
  comma: string;
  /** Saturday first (OD-61). */
  weekdays: readonly string[];
  book: (title: string, from: string, to: string) => string;
  queueName: (from: string, to: string, taken: number, capacity: number) => string;
}

export const CALENDAR_WORDS: Record<'rtl' | 'ltr', CalendarWords> = {
  rtl: {
    label: 'التقويم',
    loading: 'جارٍ تحميل المواعيد',
    extra: 'إضافي',
    extraName: 'حجز إضافي',
    confirmed: 'مؤكد',
    awaiting: 'ينتظر موافقتك',
    of: 'من',
    queue: 'بأرقام الدور',
    comma: '، ',
    weekdays: ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'],
    book: (title, from, to) => `موعد جديد مع ${title} بين ${from} و${to}`,
    queueName: (from, to, taken, capacity) =>
      `دور ${from} إلى ${to}: ${String(taken)} من ${String(capacity)}`,
  },
  ltr: {
    label: 'Calendar',
    loading: 'Loading the appointments',
    extra: 'Extra',
    extraName: 'extra booking',
    confirmed: 'confirmed',
    awaiting: 'awaits your approval',
    of: 'of',
    queue: 'By queue number',
    comma: ', ',
    weekdays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    book: (title, from, to) => `New appointment with ${title} between ${from} and ${to}`,
    queueName: (from, to, taken, capacity) =>
      `Queue ${from} to ${to}: ${String(taken)} of ${String(capacity)}`,
  },
};

/** Hours after midnight of "HH:mm". */
export function hoursOf(time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h + m / 60;
}

/** A length on the grid: `hours` hour rows. */
export const rows = (hours: number) => `calc(var(--cal-hour) * ${String(+hours.toFixed(4))})`;
