// The words of «الصوت» and «سجل النداءات» (slice A-10-05): the `voice` namespace of @shifa/i18n, typed
// by its keys.
import type { VoiceKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';

export type VoiceText = (key: VoiceKey, values?: Record<string, unknown>) => string;

export function useVoiceText(): VoiceText {
  const { t } = useTranslation('voice');
  return (key, values) => t(key, values ?? {});
}
