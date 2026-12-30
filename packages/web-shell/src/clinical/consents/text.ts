// The words of consents (slice B-02-10): the namespace `consents` of @shifa/i18n, typed by its keys.
import type { Schemas } from '@shifa/api-client-ts';
import type { ConsentsKey } from '@shifa/i18n';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export type ConsentsText = (key: ConsentsKey, values?: Record<string, unknown>) => string;
/** `sex`: of the patient, where what is said names them. */
export function useConsentsText(sex: 'male' | 'female' = 'male'): ConsentsText {
  const { t } = useTranslation('consents');
  return useMemo<ConsentsText>(() => (key, values) => t(key, { sex, ...values }), [t, sex]);
}

export type ConsentKind = Schemas['ConsentKind'];
/** In the order every list of them has. */
export const KINDS = [
  'general',
  'extraction',
  'root_canal',
  'implant',
  'orthodontics',
  'whitening',
] as const satisfies readonly ConsentKind[];

/** What a text says between its title and the statement, in the order the patient reads it. */
export const PARTS = [
  ['what', 'partWhat'],
  ['benefits', 'partBenefits'],
  ['risks', 'partRisks'],
  ['alternatives', 'partAlternatives'],
  ['without', 'partWithout'],
] as const satisfies readonly (readonly [keyof Schemas['ConsentParts'], ConsentsKey])[];

export const KIN = [
  'father',
  'mother',
  'guardian',
  'spouse',
  'child',
  'sibling',
  'relative',
] as const;
/** Who signs for somebody under eighteen. */
export const GUARDIANS = KIN.slice(0, 3);
export const WHY_NOT = ['cannot_write', 'cannot_see', 'too_ill', 'cannot_decide'] as const;
export type Kin = (typeof KIN)[number];
export type WhyNot = (typeof WHY_NOT)[number];
