// «إعدادات الدور» and «الشاشات»'s words (slice A-05-15): the `queueSetup` namespace of @shifa/i18n,
// typed by its keys; the device kinds the API sends as keys, named here.
import type { QueueSetupKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import type { QueueScreen } from './setup-data.ts';

export type SetupText = (key: QueueSetupKey, values?: Record<string, unknown>) => string;

export function useSetupText(): SetupText {
  const { t } = useTranslation('queueSetup');
  return (key, values) => t(key, values ?? {});
}

export const DEVICE_WORD = {
  android_tv: 'deviceAndroidTv',
  fully_kiosk: 'deviceFullyKiosk',
  browser: 'deviceBrowser',
  other: 'deviceOther',
} as const satisfies Record<NonNullable<QueueScreen['deviceKind']>, QueueSetupKey>;
