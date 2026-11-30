// The merge's words (slice A-03-10; `A03Merge`): each differing identity field by its label, and
// each value as the chart shows it: phones in their national form, sex by its word, a date of
// birth as «14/05/1992» or, estimated, «~1991 (عمر 35)»; «—» for an empty one.
import type { Schemas } from '@shifa/api-client-ts';
import type { PatientsKey } from '@shifa/i18n';
import { ageOf, nationalPhone, shortDate } from '../format.ts';
import { type PatientText, SEX_WORD } from '../text.ts';

export type MergePreview = Schemas['PatientMergePreview'];
export type MergeDifference = Schemas['MergeDifference'];
export type MergeField = Schemas['MergeField'];
export type MergeSide = 'keep' | 'other';

export const FIELD_WORD = {
  givenName: 'given',
  fatherName: 'father',
  familyName: 'family',
  motherName: 'mother',
  contactPhone: 'phone',
  secondPhone: 'phone2',
  sex: 'sex',
  birthDate: 'birthDate',
  previousFileNumber: 'previous',
} as const satisfies Record<MergeField, PatientsKey>;

const PHONES = new Set<MergeField>(['contactPhone', 'secondPhone']);

/** A value of a differing field, as shown. Phones carry isolates so they read left to right. */
export function mergeValue(
  text: PatientText,
  field: MergeField,
  value: string | null,
  estimated: boolean | undefined,
): string {
  if (value === null || value === '') return '—';
  if (PHONES.has(field)) return `⁦${nationalPhone(value)}⁩`;
  if (field === 'sex')
    return value === 'male' || value === 'female' ? text(SEX_WORD[value]) : value;
  if (field === 'birthDate') {
    if (estimated !== true) return shortDate(value);
    const age = ageOf(value);
    return text('mergeApproxBirth', { year: value.slice(0, 4), age: age.value });
  }
  return value;
}

/** A line under a field's choice: why one value may be better. */
export function mergeHint(text: PatientText, diff: MergeDifference): string | undefined {
  if (diff.field === 'contactPhone') return text('mergePhoneHint');
  if (diff.field === 'birthDate' && diff.keepEstimated !== diff.otherEstimated) {
    return text('mergeBirthHint');
  }
  return undefined;
}
