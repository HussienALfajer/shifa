// The home page in words (slice A-13-03; drawing `A13Home`): the `home` namespace of @shifa/i18n, what
// each waiting item is called, and how long it has waited. Times are the branch's, digits Western.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import type { HomeKey } from '@shifa/i18n';
import type { IconName } from '@shifa/ui';
import { useTranslation } from 'react-i18next';
import { dayIn, dayMonth } from '../appointments/time.ts';
import { listOf } from '../chooser/chooser-text.ts';
import { monthText } from '../reporting/format.ts';
import { addDays, dayName } from '../scheduling/format.ts';
import type { Home, WaitingKey, WaitingRow } from './data.ts';

export type HomeText = (key: HomeKey, values?: Record<string, unknown>) => string;

export function useHomeText(): HomeText {
  const { t } = useTranslation('home');
  return (key, values) => t(key, values ?? {});
}

const CURRENCY = { SYP: 'nameSYP', TRY: 'nameTRY', USD: 'nameUSD' } as const;

/** «الليرة السورية والليرة التركية». */
export const currencyNames = (text: HomeText, codes: readonly (keyof typeof CURRENCY)[]): string =>
  listOf(codes.map((code) => text(CURRENCY[code])));

export const ITEM: Readonly<Record<WaitingKey, { icon: IconName; name: HomeKey }>> = {
  plan_answers: { icon: 'phone', name: 'itemPlanAnswers' },
  own_drawer: { icon: 'archive', name: 'itemOwnDrawer' },
  unsigned: { icon: 'pencil', name: 'itemUnsigned' },
  own_moving: { icon: 'calendar', name: 'itemOwnMoving' },
  drawers: { icon: 'check-circle', name: 'itemDrawers' },
  rates_stale: { icon: 'warning', name: 'itemRates' },
  requests: { icon: 'calendar-plus', name: 'itemRequests' },
  moving: { icon: 'calendar', name: 'itemMoving' },
  messages: { icon: 'share', name: 'itemMessages' },
  follow_ups: { icon: 'phone', name: 'itemFollowUps' },
  overdue: { icon: 'clock', name: 'itemOverdue' },
  statements: { icon: 'file-text', name: 'itemStatements' },
  late_visits: { icon: 'pencil', name: 'itemLateVisits' },
};

const HOUR = 60;
const DAY = 24 * HOUR;

/** «أقدمها منذ 40 د», of something that waits since an instant. */
function since(text: HomeText, at: string, now: string): string {
  const minutes = Math.max(0, Math.floor((Date.parse(now) - Date.parse(at)) / 60_000));
  if (minutes < HOUR) return text('oldestMinutes', { count: minutes });
  if (minutes < DAY) return text('oldestHours', { count: Math.floor(minutes / HOUR) });
  return text('oldestDays', { count: Math.floor(minutes / DAY) });
}

/** The day of what is to come, or of the last one missed. */
function nearest(text: HomeText, day: string, today: string): string {
  if (day < today) return text('missedOn', { date: dayMonth(day) });
  if (day === today) return text('nearestToday');
  if (day === addDays(today, 1)) return text('nearestTomorrow');
  return text('nearestOn', { date: dayMonth(day) });
}

/** The day of the first appointment left behind by a patient who changed their mind: it cannot wait. */
export function takenBackOn(
  text: HomeText,
  nextBooked: string,
  { day: today, timeZone }: Pick<Home, 'day' | 'timeZone'>,
): string {
  const day = dayIn(nextBooked, timeZone);
  if (day === today) return text('takenBackToday');
  if (day === addDays(today, 1)) return text('takenBackTomorrow');
  return text('takenBackOn', { date: dayMonth(day) });
}

const daysFrom = (day: string, today: string): number =>
  Math.round((Date.parse(today) - Date.parse(day)) / (DAY * 60_000));

/** Since when an item waits, by what its date means (screen contract, "Waiting items"). */
export function ageOf(
  text: HomeText,
  { key, oldestAt, parts }: WaitingRow,
  { day: today, timeZone, generatedAt }: Pick<Home, 'day' | 'timeZone' | 'generatedAt'>,
): string | undefined {
  if (key === 'unsigned') {
    const { overdue = 0, addenda = 0 } = parts ?? {};
    const words = [
      ...(overdue > 0 ? [text('unsignedLate', { count: overdue })] : []),
      ...(addenda > 0 ? [text('unsignedAddenda', { count: addenda })] : []),
    ];
    return words.length === 0 ? undefined : words.join('، و');
  }
  if (key === 'rates_stale') return currencyNames(text, parts?.currencies ?? []) || undefined;
  if (oldestAt === null) return undefined;
  const day = dayIn(oldestAt, timeZone);
  switch (key) {
    case 'own_drawer':
      return text('itemOwnDrawerText', { date: `${dayName(day)} ${dayMonth(day)}` });
    case 'moving':
    case 'own_moving':
      return nearest(text, day, today);
    case 'follow_ups':
      // Counted from three days ahead: the oldest may be still to come.
      return day >= today
        ? nearest(text, day, today)
        : text('oldestDays', { count: daysFrom(day, today) });
    case 'overdue':
      return text('oldestDays', { count: Math.max(0, daysFrom(day, today)) });
    case 'statements':
      // A month is the clinic's, never a branch's: its first instant is in the clinic's zone.
      return monthText(dayIn(oldestAt, DEFAULT_TIME_ZONE));
    case 'plan_answers':
    case 'drawers':
    case 'requests':
    case 'messages':
    case 'late_visits':
      return since(text, oldestAt, generatedAt);
  }
}
