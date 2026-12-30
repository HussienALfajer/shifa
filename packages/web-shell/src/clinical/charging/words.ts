// The words of charging what was done, agreements, a plan's account and stopping (slice B-02-08): the
// namespace `charging` of @shifa/i18n, typed by its keys.
import type { ChargingKey } from '@shifa/i18n';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export type ChargingText = (key: ChargingKey, values?: Record<string, unknown>) => string;
/** `sex`: of the patient, where what is said names them. */
export function useChargingText(sex: 'male' | 'female' = 'male'): ChargingText {
  const { t } = useTranslation('charging');
  return useMemo<ChargingText>(() => (key, values) => t(key, { sex, ...values }), [t, sex]);
}

const AND = new Intl.ListFormat('ar', { type: 'conjunction' });
/** «108 دولار و350 ل.ت». */
export const both = (parts: readonly string[]): string => AND.format(parts);
