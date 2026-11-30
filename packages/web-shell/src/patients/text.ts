// The patient screens' words (slice A-03-09): the `patients` namespace of @shifa/i18n, typed by
// its keys; relations, sexes and match kinds by key, as the API sends them (screen contract).
import type { PatientsKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { type Age, ageOf } from './format.ts';

export type PatientText = (key: PatientsKey, values?: Record<string, unknown>) => string;

export function usePatientText(): PatientText {
  const { t } = useTranslation('patients');
  return (key, values) => t(key, values ?? {});
}

export const RELATION_WORD = {
  holder: 'relHolder',
  son: 'relSon',
  daughter: 'relDaughter',
  husband: 'relHusband',
  wife: 'relWife',
  father: 'relFather',
  mother: 'relMother',
  brother: 'relBrother',
  sister: 'relSister',
  other: 'relOther',
} as const satisfies Record<string, PatientsKey>;

/** «زوجة صاحب الهاتف»: the relation said of the holder. */
export const RELATION_OF_HOLDER = {
  holder: 'ofHolderHolder',
  son: 'ofHolderSon',
  daughter: 'ofHolderDaughter',
  husband: 'ofHolderHusband',
  wife: 'ofHolderWife',
  father: 'ofHolderFather',
  mother: 'ofHolderMother',
  brother: 'ofHolderBrother',
  sister: 'ofHolderSister',
  other: 'ofHolderOther',
} as const satisfies Record<string, PatientsKey>;

export const SEX_WORD = { male: 'sexMale', female: 'sexFemale' } as const satisfies Record<
  string,
  PatientsKey
>;

export const MATCH_WORD = {
  name: 'matchName',
  name_variant: 'matchNameVariant',
  name_order: 'matchNameOrder',
  phone: 'matchPhone',
  phone_tail: 'matchPhoneTail',
  file_number: 'matchFileNumber',
  previous_file_number: 'matchPreviousFileNumber',
  custom_field: 'matchCustomField',
} as const satisfies Record<string, PatientsKey>;

/** «34 سنة», «14 شهرًا», with «~ » before an estimated one. */
export function ageText(text: PatientText, birthDate: string, estimated: boolean): string {
  const age: Age = ageOf(birthDate);
  const words = text(age.unit === 'years' ? 'ageYears' : 'ageMonths', { count: age.value });
  return estimated ? `~ ${words}` : words;
}

/** «أنثى · 34 سنة». */
export function sexAge(
  text: PatientText,
  card: { sex: 'male' | 'female'; birthDate: string; birthDateEstimated: boolean },
): string {
  return `${text(SEX_WORD[card.sex])} · ${ageText(text, card.birthDate, card.birthDateEstimated)}`;
}
