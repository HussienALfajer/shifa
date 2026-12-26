// The registration form's draft (slice A-03-09; contract rows "Save new" and "Edit"): what is
// typed, checked in the browser with the server's own rules (name parts, phones, age, the shared
// custom-field validator), turned into `POST /patients` or the changes only for `PATCH
// /patients/:id`, and the server's refusals mapped back to their fields.

import type { Schemas } from '@shifa/api-client-ts';
import {
  checkPatientFieldValue,
  cleanPatientNamePart,
  isPatientNamePart,
  normalisePhone,
  storedPatientFieldValue,
} from '@shifa/contracts';
import type { FormField, PatientChart, Relation } from '../data.ts';

export type FieldValue = string | number | boolean | string[];
export type AgeMode = 'date' | 'age';

export interface Draft {
  given: string;
  father: string;
  family: string;
  mother: string;
  phone: string;
  phone2: string;
  sex: 'male' | 'female' | null;
  ageMode: AgeMode;
  birthDate: string | null;
  age: number | null;
  ageUnit: 'years' | 'months';
  previous: string;
  relation: Relation | null;
  doctors: string[];
  fields: Record<string, FieldValue | null>;
}

export interface NameParts {
  given: string;
  father: string;
  family: string;
}

/** Where a problem shows: a core field, or a custom one by key (`cf_…`). */
export type Problems = Partial<
  Record<
    | 'given'
    | 'father'
    | 'family'
    | 'mother'
    | 'phone'
    | 'phone2'
    | 'sex'
    | 'birth'
    | 'previous'
    | 'relation'
    | 'doctors',
    string
  >
> & { fields?: Record<string, string> };

export const NAME_MAX = 40;

export function blankDraft(name?: NameParts, phone?: string): Draft {
  return {
    given: name?.given ?? '',
    father: name?.father ?? '',
    family: name?.family ?? '',
    mother: '',
    phone: phone ?? '',
    phone2: '',
    sex: null,
    ageMode: 'date',
    birthDate: null,
    age: null,
    ageUnit: 'years',
    previous: '',
    relation: null,
    doctors: [],
    fields: {},
  };
}

export function draftOf(chart: PatientChart): Draft {
  return {
    given: chart.givenName,
    father: chart.fatherName ?? '',
    family: chart.familyName ?? '',
    mother: chart.motherName ?? '',
    phone: chart.contactPhone,
    phone2: chart.secondPhone ?? '',
    sex: chart.sex,
    ageMode: 'date',
    birthDate: chart.birthDate,
    age: null,
    ageUnit: 'years',
    previous: chart.previousFileNumber ?? '',
    relation: chart.relation,
    doctors: chart.treatingDoctors.map((d) => d.memberId),
    fields: Object.fromEntries(chart.fields.map((f) => [f.key, f.value])),
  };
}

/** Each field's default, for a new chart: choices by id, as the definitions answer them. */
export function withDefaults(draft: Draft, fields: readonly FormField[]): Draft {
  const filled = { ...draft.fields };
  for (const f of fields) {
    if (filled[f.key] === undefined && f.default !== null && f.editable) filled[f.key] = f.default;
  }
  return { ...draft, fields: filled };
}

/** «سامر الخطيب» → given «سامر», father «الخطيب»: the typed words as name parts, in order. */
export function splitName(term: string): NameParts {
  const [given = '', father = '', ...rest] = term.trim().split(/\s+/);
  return { given, father, family: rest.join(' ') };
}

export const displayName = (d: Draft) =>
  [d.given, d.father, d.family]
    .map(cleanPatientNamePart)
    .filter((p) => p !== '')
    .join(' ');

const nameOk = (v: string) => {
  const clean = cleanPatientNamePart(v);
  return clean.length >= 1 && clean.length <= NAME_MAX && isPatientNamePart(clean);
};

const ageOk = (d: Draft) =>
  d.age !== null &&
  Number.isInteger(d.age) &&
  (d.ageUnit === 'years' ? d.age >= 2 && d.age <= 130 : d.age >= 0 && d.age <= 23);

const rulesOf = (f: FormField) => ({
  type: f.type,
  required: f.required,
  validation: f.validation,
  options: f.options.map((o) => ({ id: o.id, archived: false })),
});

/** The browser's check (the server checks again): problem keys by field. */
export function check(d: Draft, fields: readonly FormField[]): Problems {
  const p: Problems = {};
  if (d.given.trim() === '') p.given = 'errGivenMissing';
  else if (!nameOk(d.given)) p.given = 'errName';
  for (const k of ['father', 'family', 'mother'] as const) {
    if (d[k].trim() !== '' && !nameOk(d[k])) p[k] = 'errName';
  }
  if (d.phone.trim() === '') p.phone = 'errPhoneMissing';
  else if (!normalisePhone(d.phone).ok) p.phone = 'errPhone';
  if (d.phone2.trim() !== '' && !normalisePhone(d.phone2).ok) p.phone2 = 'errPhone';
  if (d.sex === null) p.sex = 'errSex';
  if (d.ageMode === 'date' && d.birthDate === null) p.birth = 'errBirthMissing';
  if (d.ageMode === 'age' && !ageOk(d)) p.birth = d.age === null ? 'errAgeMissing' : 'errAge';
  const own: Record<string, string> = {};
  for (const f of fields) {
    if (!f.editable) continue;
    if (checkPatientFieldValue(rulesOf(f), d.fields[f.key] ?? null) !== null)
      own[f.key] = 'errField';
  }
  if (Object.keys(own).length > 0) p.fields = own;
  return p;
}

export const problemCount = (p: Problems) =>
  Object.keys(p).filter((k) => k !== 'fields').length + Object.keys(p.fields ?? {}).length;

const optional = (v: string) => (v.trim() === '' ? undefined : cleanPatientNamePart(v));

function fieldValues(d: Draft, fields: readonly FormField[], only?: Set<string>) {
  const out: Record<string, FieldValue | null> = {};
  for (const f of fields) {
    if (!f.editable || (only && !only.has(f.key))) continue;
    const value = d.fields[f.key];
    if (value === undefined) continue;
    out[f.key] = storedPatientFieldValue(rulesOf(f), value) as FieldValue | null;
  }
  return out;
}

const birthOf = (d: Draft) =>
  d.ageMode === 'age' && d.age !== null
    ? { age: { value: d.age, unit: d.ageUnit } }
    : d.birthDate !== null
      ? { birthDate: d.birthDate }
      : {};

export function createBody(
  id: string,
  d: Draft,
  fields: readonly FormField[],
  askRelation: boolean,
  /**
   * The ids the member ticked «تحققت…» for, or null when nothing was acknowledged: then the key
   * is left out, since the server takes its presence as acknowledging hidden candidates
   * (review B1); unseen candidates come back as 409 `possible_duplicate`.
   */
  acknowledged: string[] | null,
): Schemas['CreatePatientRequest'] {
  const values = fieldValues(d, fields);
  return {
    id,
    givenName: cleanPatientNamePart(d.given),
    ...(optional(d.father) ? { fatherName: optional(d.father) } : {}),
    ...(optional(d.family) ? { familyName: optional(d.family) } : {}),
    ...(optional(d.mother) ? { motherName: optional(d.mother) } : {}),
    contactPhone: d.phone.trim(),
    ...(d.phone2.trim() ? { secondPhone: d.phone2.trim() } : {}),
    sex: d.sex ?? 'male',
    ...birthOf(d),
    ...(d.previous.trim() ? { previousFileNumber: d.previous.trim() } : {}),
    ...(askRelation && d.relation !== null ? { relation: d.relation } : {}),
    treatingDoctorIds: d.doctors,
    ...(Object.keys(values).length > 0 ? { fields: values } : {}),
    ...(acknowledged === null ? {} : { acknowledgedCandidateIds: acknowledged }),
  } as Schemas['CreatePatientRequest'];
}

const e164 = (v: string) => {
  const r = normalisePhone(v);
  return r.ok ? r.e164 : v.trim();
};

/** Whether a name part or the contact phone changed: candidates are checked again then. */
export function identityChanged(d: Draft, chart: PatientChart): boolean {
  return (
    cleanPatientNamePart(d.given) !== chart.givenName ||
    (optional(d.father) ?? null) !== chart.fatherName ||
    (optional(d.family) ?? null) !== chart.familyName ||
    e164(d.phone) !== chart.contactPhone
  );
}

/** Only what changed, `null` to clear an optional field (contract row "Edit"). */
export function updateBody(
  d: Draft,
  chart: PatientChart,
  fields: readonly FormField[],
  /** As for the create: null leaves the key out. */
  acknowledged: string[] | null,
  /** The new phone's family has a holder: the relation shown is sent (review B3). */
  askRelation: boolean,
): Schemas['UpdatePatientRequest'] {
  const body: Record<string, unknown> = { expectedUpdatedAt: chart.updatedAt };
  if (cleanPatientNamePart(d.given) !== chart.givenName)
    body['givenName'] = cleanPatientNamePart(d.given);
  const parts = [
    ['father', 'fatherName'],
    ['family', 'familyName'],
    ['mother', 'motherName'],
  ] as const;
  for (const [k, key] of parts) {
    const next = optional(d[k]) ?? null;
    if (next !== chart[key]) body[key] = next;
  }
  if (e164(d.phone) !== chart.contactPhone) body['contactPhone'] = d.phone.trim();
  const phone2 = d.phone2.trim() === '' ? null : e164(d.phone2);
  if (phone2 !== chart.secondPhone) body['secondPhone'] = phone2 === null ? null : d.phone2.trim();
  if (d.sex !== null && d.sex !== chart.sex) body['sex'] = d.sex;
  if (d.ageMode === 'age') Object.assign(body, birthOf(d));
  else if (d.birthDate !== null && d.birthDate !== chart.birthDate) body['birthDate'] = d.birthDate;
  const previous = d.previous.trim() === '' ? null : d.previous.trim();
  if (previous !== chart.previousFileNumber) body['previousFileNumber'] = previous;
  // A phone change moves the chart to that family and the server keeps no relation unless one
  // is sent: the one the form shows goes with it (criteria 9, 29).
  const moved = 'contactPhone' in body;
  const shown = d.relation !== null && d.relation !== 'holder' ? d.relation : null;
  if (moved) {
    if (askRelation && shown !== null) body['relation'] = shown;
  } else if (d.relation !== chart.relation && d.relation !== null) {
    body['relation'] = d.relation;
  }
  const before = chart.treatingDoctors.map((t) => t.memberId).sort();
  if (JSON.stringify([...d.doctors].sort()) !== JSON.stringify(before)) {
    body['treatingDoctorIds'] = d.doctors;
    // Who a booking or a visit added while the form was open stays on the chart.
    body['treatingDoctorsBefore'] = before;
  }
  const held = Object.fromEntries(chart.fields.map((f) => [f.key, f.value]));
  const changed = new Set(
    fields
      .filter(
        (f) => JSON.stringify(d.fields[f.key] ?? null) !== JSON.stringify(held[f.key] ?? null),
      )
      .map((f) => f.key),
  );
  const values = fieldValues(d, fields, changed);
  if (Object.keys(values).length > 0) body['fields'] = values;
  if (identityChanged(d, chart) && acknowledged !== null) {
    body['acknowledgedCandidateIds'] = acknowledged;
  }
  return body as Schemas['UpdatePatientRequest'];
}

const PATHS: Record<string, keyof Omit<Problems, 'fields'>> = {
  givenName: 'given',
  fatherName: 'father',
  familyName: 'family',
  motherName: 'mother',
  contactPhone: 'phone',
  secondPhone: 'phone2',
  sex: 'sex',
  birthDate: 'birth',
  age: 'birth',
  previousFileNumber: 'previous',
  relation: 'relation',
  treatingDoctorIds: 'doctors',
};

/** A 400's details as problems by field (`body.fields.<key>` under its control). */
export function problemsOf(details: readonly { path: string }[]): Problems {
  const p: Problems = {};
  for (const { path } of details) {
    const [, head, sub] = path.split('.');
    if (head === 'fields' && sub !== undefined) {
      p.fields = { ...p.fields, [sub]: 'errField' };
      continue;
    }
    const at = head === undefined ? undefined : PATHS[head];
    if (at !== undefined)
      p[at] =
        at === 'phone' || at === 'phone2'
          ? 'errPhone'
          : at === 'birth'
            ? 'errAge'
            : at === 'given' || at === 'father' || at === 'family' || at === 'mother'
              ? 'errName'
              : 'errFieldGeneric';
  }
  return p;
}
