// «إعدادات الدور» and «الشاشات»'s words (slice A-05-15): the `queueSetup` namespace of @shifa/i18n,
// typed by its keys; the device kinds the API sends as keys, named here.
import type { QueueSetupKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import type { Outcome, QueueScreen } from './setup-data.ts';

export type SetupText = (key: QueueSetupKey, values?: Record<string, unknown>) => string;

export function useSetupText(): SetupText {
  const { t } = useTranslation('queueSetup');
  return (key, values) => t(key, values ?? {});
}

/** The Toast after «اختبار الشاشة»: sent, the screen offline (409 `screen_offline`), or not done. */
export function testToast(
  text: SetupText,
  name: string,
  result: Outcome<unknown>,
): { title: string; type?: 'warning' | 'error' } {
  if (result.kind === 'ok') return { title: text('testSent', { name }) };
  if (result.kind === 'refused' && result.code === 'screen_offline') {
    return { title: text('testOffline', { name }), type: 'warning' };
  }
  return { title: text(result.kind === 'noAnswer' ? 'noAnswer' : 'refused'), type: 'error' };
}

export const DEVICE_WORD = {
  android_tv: 'deviceAndroidTv',
  fully_kiosk: 'deviceFullyKiosk',
  browser: 'deviceBrowser',
  other: 'deviceOther',
} as const satisfies Record<NonNullable<QueueScreen['deviceKind']>, QueueSetupKey>;
