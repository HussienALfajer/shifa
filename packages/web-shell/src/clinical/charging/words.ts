// The words of charging what was done, agreements, a plan's account and stopping (slice B-02-08): the
// namespace `charging` of @shifa/i18n, typed by its keys.
import type { ChargingKey } from '@shifa/i18n';
import { createContext, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export type ChargingText = (key: ChargingKey, values?: Record<string, unknown>) => string;
/** Of the patient whose teeth are open: what is said under them names the patient. */
export const PatientSex = createContext<'male' | 'female'>('male');
/** `sex`: of the patient, where what is said names them; else of the one whose teeth are open. */
export function useChargingText(of?: 'male' | 'female'): ChargingText {
  const open = useContext(PatientSex);
  const sex = of ?? open;
  const { t } = useTranslation('charging');
  return useMemo<ChargingText>(() => (key, values) => t(key, { sex, ...values }), [t, sex]);
}

const AND = new Intl.ListFormat('ar', { type: 'conjunction' });
/** «108 دولار و350 ل.ت». */
export const both = (parts: readonly string[]): string => AND.format(parts);
