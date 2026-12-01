// The scheduling settings' words (slice A-04-08): the `scheduling` namespace of @shifa/i18n,
// typed by its keys; reasons, kinds and refusals by key, as the API sends them (screen contract).
import type { SchedulingKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';

export type SchedulingText = (key: SchedulingKey, values?: Record<string, unknown>) => string;

export function useSchedulingText(): SchedulingText {
  const { t } = useTranslation('scheduling');
  return (key, values) => t(key, values ?? {});
}

/** The zone as a city the clinic knows («دمشق»); any other zone by its own name. */
export { zoneCity } from './zones.ts';

export const LEAVE_REASON_WORD = {
  travel: 'reasonTravel',
  sick: 'reasonSick',
  personal: 'reasonPersonal',
  conference: 'reasonConference',
  other: 'reasonOther',
} as const satisfies Record<string, SchedulingKey>;

export const CLOSURE_REASON_WORD = {
  holiday: 'reasonHoliday',
  power: 'reasonPower',
  maintenance: 'reasonMaintenance',
  other: 'reasonOther',
} as const satisfies Record<string, SchedulingKey>;

export const REASON_WORD: Record<string, SchedulingKey> = {
  ...LEAVE_REASON_WORD,
  ...CLOSURE_REASON_WORD,
};

/** The shift rules' reasons (criterion 28) as the line under the shift says them. */
export const SHIFT_REASON_WORD = {
  overlap_same_day: 'shiftOverlapSameDay',
  end_before_start: 'shiftEndBeforeStart',
  after_midnight: 'shiftAfterMidnight',
  shorter_than_step: 'shiftShorterThanStep',
  capacity_range: 'shiftCapacityRange',
  missing_time: 'shiftMissingTime',
} as const satisfies Record<string, SchedulingKey>;

export const WEEKDAY_WORD = [
  'daySat',
  'daySun',
  'dayMon',
  'dayTue',
  'dayWed',
  'dayThu',
  'dayFri',
] as const satisfies readonly SchedulingKey[];

/** «32 ساعة» or «32 ساعة و30 دقيقة». */
export function hoursText(text: SchedulingText, minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0
    ? text('hoursCount', { count: h })
    : text('hoursMinutes', { hours: h, minutes: m });
}
