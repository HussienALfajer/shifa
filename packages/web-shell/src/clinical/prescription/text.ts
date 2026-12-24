// The prescription screens' words (slice A-08-06): the `prescriptions` namespace of @shifa/i18n, and
// the API's keys (forms, dose units, what a line lacks) to their words.
import type { PrescriptionsKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import type { DoseUnit, DraftLine, DrugForm, MissingPart } from './model.ts';

export type RxText = (key: PrescriptionsKey, values?: Record<string, unknown>) => string;

export function useRxText(): RxText {
  const { t } = useTranslation('prescriptions');
  return (key, values) => t(key, values ?? {});
}

export const FORM_WORD: Readonly<Record<DrugForm, PrescriptionsKey>> = {
  tablet: 'formTablet',
  chewable: 'formChewable',
  effervescent: 'formEffervescent',
  capsule: 'formCapsule',
  syrup: 'formSyrup',
  suspension: 'formSuspension',
  oral_drops: 'formOralDrops',
  sachet: 'formSachet',
  lozenge: 'formLozenge',
  mouthwash: 'formMouthwash',
  oral_gel: 'formOralGel',
  sublingual: 'formSublingual',
  cream: 'formCream',
  ointment: 'formOintment',
  gel: 'formGel',
  lotion: 'formLotion',
  solution: 'formSolution',
  shampoo: 'formShampoo',
  powder: 'formPowder',
  patch: 'formPatch',
  eye_drops: 'formEyeDrops',
  eye_ointment: 'formEyeOintment',
  ear_drops: 'formEarDrops',
  nasal_drops: 'formNasalDrops',
  nasal_spray: 'formNasalSpray',
  inhaler: 'formInhaler',
  nebuliser: 'formNebuliser',
  suppository: 'formSuppository',
  enema: 'formEnema',
  vaginal_tablet: 'formVaginalTablet',
  vaginal_cream: 'formVaginalCream',
  injection: 'formInjection',
  other: 'formOther',
};

export const UNIT_WORD: Readonly<Record<DoseUnit, PrescriptionsKey>> = {
  tablet: 'doseUnitTablet',
  capsule: 'doseUnitCapsule',
  ml: 'doseUnitMl',
  drop: 'doseUnitDrop',
  puff: 'doseUnitPuff',
  spray: 'doseUnitPuff',
  sachet: 'doseUnitSachet',
  suppository: 'doseUnitSuppository',
  application: 'doseUnitLayer',
  injection: 'doseUnitInjection',
  mg: 'doseUnitMg',
  iu: 'doseUnitIu',
};
export const unitWord = (text: RxText, unit: DoseUnit, form?: DrugForm): string =>
  text(unit === 'tablet' && form === 'lozenge' ? 'doseUnitLozenge' : UNIT_WORD[unit]);

const MISSING_WORD: Readonly<Record<MissingPart, PrescriptionsKey>> = {
  amount: 'missingAmount',
  frequency: 'missingFrequency',
  duration: 'missingDuration',
  instruction: 'missingInstruction',
};
export const missingWords = (text: RxText, parts: readonly MissingPart[]): string =>
  text('missing', { parts: parts.map((p) => text(MISSING_WORD[p])).join('، ') });

export const drugsCount = (text: RxText, count: number) => text('drugsCount', { count });

/** The Arabic name in a sentence about the drug, where there is one. */
export const spokenName = ({ drug, free }: DraftLine): string =>
  free?.name ?? drug?.nameAr ?? drug?.nameLatin ?? '';
