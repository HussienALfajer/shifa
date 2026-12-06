// «دوري»'s words (slice A-05-15): the `myQueue` namespace of @shifa/i18n, typed by its keys.
import type { MyQueueKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';

export type MyQueueText = (key: MyQueueKey, values?: Record<string, unknown>) => string;

export function useMyQueueText(): MyQueueText {
  const { t } = useTranslation('myQueue');
  return (key, values) => t(key, values ?? {});
}
