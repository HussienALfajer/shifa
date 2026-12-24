// The words of «هوية العيادة والطباعة», «طباعتي» and «أوراق اليوم» (slice A-08-08): the `printing`
// namespace of @shifa/i18n, typed by its keys.
import type { PrintingKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';

export type PrintingText = (key: PrintingKey, values?: Record<string, unknown>) => string;

export function usePrintingText(): PrintingText {
  const { t } = useTranslation('printing');
  return (key, values) => t(key, values ?? {});
}
