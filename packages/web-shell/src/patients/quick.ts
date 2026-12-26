// The short registration's rules (A-03's quick registration), shared by the booking's form and
// «مراجع بدون موعد» (audit PAT-02, PAT-04): what is typed is checked in the browser with the full
// form's own rules, which are the server's, so nothing the server refuses is sent or queued on the
// device; the age is typed in years and a child under two goes as months, the only form the
// contract takes for them.
import type { Schemas } from '@shifa/api-client-ts';
import { cleanPatientNamePart } from '@shifa/contracts';
import { blankDraft, check, problemsOf } from './form/draft.ts';

export interface QuickFields {
  given: string;
  father: string;
  family: string;
  phone: string;
  sex: 'female' | 'male' | null;
  age: number | null;
}

/** A field's error, a key of the `patients` texts. */
export type QuickError = 'errName' | 'errPhone' | 'errAge';
export type QuickErrors = Partial<
  Record<'given' | 'father' | 'family' | 'phone' | 'age', QuickError>
>;

/** The age typed in years as the contract takes it: under two, in months. */
export const quickAge = (years: number): Schemas['PatientAge'] =>
  years < 2 ? { value: years * 12, unit: 'months' } : { value: years, unit: 'years' };

/** Whether a required field is still empty. */
export const quickMissing = (q: QuickFields): boolean =>
  !q.given.trim() || !q.family.trim() || !q.phone.trim() || q.sex === null || q.age === null;

/** What is typed and would be refused, by field; an empty field is not an error here. */
export function quickErrors(q: QuickFields): QuickErrors {
  const age = q.age === null ? null : quickAge(q.age);
  const found = check(
    {
      ...blankDraft({ given: q.given, father: q.father, family: q.family }, q.phone),
      sex: q.sex,
      ageMode: 'age',
      age: age?.value ?? null,
      ageUnit: age?.unit ?? 'years',
    },
    [],
  );
  return {
    ...(q.given.trim() && found.given ? { given: 'errName' as const } : {}),
    ...(found.father ? { father: 'errName' as const } : {}),
    ...(found.family ? { family: 'errName' as const } : {}),
    ...(q.phone.trim() && found.phone ? { phone: 'errPhone' as const } : {}),
    ...(q.age !== null && found.birth ? { age: 'errAge' as const } : {}),
  };
}

/** A 400's details on the short form's fields; what it does not show is left out. */
export function quickErrorsOf(details: readonly { path: string }[]): QuickErrors {
  const at = problemsOf(details);
  return {
    ...(at.given ? { given: 'errName' as const } : {}),
    ...(at.father ? { father: 'errName' as const } : {}),
    ...(at.family ? { family: 'errName' as const } : {}),
    ...(at.phone ? { phone: 'errPhone' as const } : {}),
    ...(at.birth ? { age: 'errAge' as const } : {}),
  };
}

/** `POST /patients` and a walk-in's `newPatient` from a complete form (`quickMissing` false). */
export function quickPatient(
  id: string,
  q: QuickFields,
  acknowledged: string[],
): Schemas['CreatePatientRequest'] {
  return {
    id,
    givenName: cleanPatientNamePart(q.given),
    fatherName: q.father.trim() === '' ? null : cleanPatientNamePart(q.father),
    familyName: cleanPatientNamePart(q.family),
    contactPhone: q.phone.trim(),
    sex: q.sex ?? 'female',
    age: quickAge(q.age ?? 0),
    // The charts the member can see: their ids are what "register anyway" acknowledges.
    acknowledgedCandidateIds: acknowledged,
    // The clinic's required fields are not on this form: completed on the chart (audit PAT-03).
    quick: true,
  };
}
