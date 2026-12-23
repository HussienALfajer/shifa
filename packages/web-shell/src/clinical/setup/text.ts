// The words of «الإعدادات السريرية» and admin web's «القوائم السريرية» (slice A-07-15): the
// `clinicalSetup` namespace of @shifa/i18n, typed by its keys, and what the API sends as keys.
import { VITAL_BANDS, type VitalBand } from '@shifa/clinical-templates/vitals';
import type { ClinicalSetupKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { UNIT } from '../vitals/model.ts';
import type { RangedVital } from './data.ts';

export type SetupText = (key: ClinicalSetupKey, values?: Record<string, unknown>) => string;

export function useSetupText(): SetupText {
  const { t } = useTranslation('clinicalSetup');
  return (key, values) => t(key, values ?? {});
}

export const RANGED_WORD = {
  systolic: 'vitalSystolic',
  diastolic: 'vitalDiastolic',
  pulse: 'vitalPulse',
  temperature: 'vitalTemperature',
  spo2: 'vitalSpo2',
  bmi: 'vitalBmi',
} as const satisfies Record<RangedVital, ClinicalSetupKey>;

export const unitOf = (vital: RangedVital): string => (vital === 'bmi' ? 'kg/m²' : UNIT[vital]);

/** The years a band covers, as the server bands an age (`bandOf`). */
export function bandWord(text: SetupText, band: VitalBand): string {
  if (band === 'infant') return text('bandInfant');
  return band === 'child'
    ? text('bandChild', { from: 1, to: 17 })
    : text('bandAdult', { from: 18 });
}

/** «النبض، 18 سنة وأكثر» of a range's key (`pulse:adult`); null when it names none. */
export function rangeName(text: SetupText, key: string): string | null {
  const [vital = '', band = ''] = key.split(':');
  const known = VITAL_BANDS.find((b) => b === band);
  if (known === undefined || !Object.hasOwn(RANGED_WORD, vital)) return null;
  return `${text(RANGED_WORD[vital as RangedVital])}، ${bandWord(text, known)}`;
}
