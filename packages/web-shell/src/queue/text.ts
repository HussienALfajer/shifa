// The queue screens' words (slice A-05-11): the `queue` namespace of @shifa/i18n, typed by its
// keys; the keys the API sends (statuses, delay and emergency reasons) mapped to their words.
import type { QueueKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import type { DelayReason, EmergencyReason, EntryStatus } from './data.ts';

export type QueueText = (key: QueueKey, values?: Record<string, unknown>) => string;

export function useQueueText(): QueueText {
  const { t } = useTranslation('queue');
  return (key, values) => t(key, values ?? {});
}

export const DELAY_REASON_WORD = {
  late_start: 'delayReasonLateStart',
  emergency_case: 'delayReasonEmergencyCase',
  long_procedure: 'delayReasonLongProcedure',
  other: 'delayReasonOther',
} as const satisfies Record<DelayReason, QueueKey>;

export const EMERGENCY_WORD = {
  pain: 'reasonPain',
  trauma: 'reasonTrauma',
  bleeding: 'reasonBleeding',
  other: 'reasonOther',
} as const satisfies Record<EmergencyReason, QueueKey>;

export const STATUS_WORD = {
  booked: 'statusBooked',
  confirmed: 'statusConfirmed',
  waiting: 'statusWaiting',
  in_room: 'statusInRoom',
  done: 'statusDone',
  no_show: 'statusNoShow',
  cancelled: 'statusCancelled',
} as const satisfies Record<EntryStatus, QueueKey>;
