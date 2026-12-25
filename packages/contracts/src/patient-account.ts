// The patient's account (spec A-11a criteria 18, 19, 27, 32, 52, 65; ADR-0063; slice A-11a-04; the
// screen contract's rows of `A11Book` and `A11My`). A phone proven by A-09's code opens the person's one
// account, without a password, for 30 days on that device, in an HttpOnly cookie apart from every staff
// session. A number that has an account asks its holder's birth year on a new device before any name is
// shown. No answer says whether a number has an account before it is proven.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Sex } from './patient-card.ts';
import { BirthDateInput, CalendarDate, NamePart } from './patient-input.ts';
import { PhoneProof, PhoneProofParams, PhoneProofState } from './phone-verification.ts';
import { Hold } from './public-holds.ts';

const Stamp = z.iso.datetime();
const PrivacyVersion = z.int().min(1).max(100_000);

export const PATIENT_RULES = {
  sessionDays: 30,
  /** Wrong birth years before only «هذا الرقم جديد لي» and reception are left. */
  yearTries: 3,
  /** People one account books for. */
  personsMax: 20,
} as const;

/** The holder's word for the person; the clinic's chart keeps its own relation. */
export const PersonRelation = z
  .enum(['self', 'child', 'parent', 'spouse', 'sibling', 'other'])
  .meta({ id: 'PersonRelation' });
export type PersonRelation = z.infer<typeof PersonRelation>;

export const PersonName = z
  .object({ given: z.string(), father: z.string().nullable(), family: z.string() })
  .meta({ id: 'PersonName' });

export const Person = z
  .object({
    id: z.uuid(),
    name: PersonName,
    sex: Sex,
    birthDate: CalendarDate,
    /** Worked out from an age: show the age, not the day. */
    birthDateEstimated: z.boolean(),
    relation: PersonRelation,
  })
  .meta({ id: 'Person' });
export type Person = z.infer<typeof Person>;

export const NewPersonName = z
  .strictObject({ given: NamePart, father: NamePart.nullable(), family: NamePart })
  .meta({ id: 'NewPersonName' });
/** Whom to book for, typed for the first time: a birth date or an age. */
export const NewPerson = z
  .strictObject({
    name: NewPersonName,
    sex: Sex,
    birthDate: BirthDateInput.optional(),
    ageYears: z.int().min(0).max(120).optional(),
    relation: PersonRelation,
  })
  .superRefine((value, ctx) => {
    if ((value.birthDate === undefined) === (value.ageYears === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['birthDate'] });
    }
  })
  .meta({ id: 'NewPerson' });
export type NewPerson = z.infer<typeof NewPerson>;

/** `holdId`: the time that waits for the proof; left out on «مواعيدي». */
export const PatientSignInRequest = z
  .strictObject({
    phone: z.string().min(1).max(32),
    holdId: z.uuid().optional(),
    privacyVersion: PrivacyVersion,
  })
  .meta({ id: 'PatientSignInRequest' });
export type PatientSignInRequest = z.infer<typeof PatientSignInRequest>;

/** `open`: the session is open on this device. `birth_year`: nothing is, until it is answered. */
export const SignInNext = z.enum(['open', 'birth_year']).meta({ id: 'SignInNext' });
/** Whose birth year is asked: the holder's, or anyone's the account booked for when it has no holder. */
export const BirthYearOf = z.enum(['holder', 'family']).meta({ id: 'BirthYearOf' });

export const PatientSignIn = z
  .object({
    state: PhoneProofState,
    expiresAt: Stamp,
    /** Null until the phone is proven. */
    next: SignInNext.nullable(),
    /** Only with `birth_year`; `attemptsLeft` 0: only a new holder or reception. */
    birthYearOf: BirthYearOf.nullable(),
    attemptsLeft: z.int().min(0).nullable(),
    /** The time that waits; null without one. */
    hold: Hold.nullable(),
  })
  .meta({ id: 'PatientSignIn' });
export type PatientSignIn = z.infer<typeof PatientSignIn>;

export const SignInBirthYear = z
  .strictObject({
    year: z.int().min(1900).max(2100).optional(),
    /** «هذا الرقم جديد لي»: an empty account; the old one loses the number. */
    newHolder: z.literal(true).optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.year === undefined) === (value.newHolder === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['year'] });
    }
  })
  .meta({ id: 'SignInBirthYear' });
export type SignInBirthYear = z.infer<typeof SignInBirthYear>;

export const PatientSession = z
  .object({
    /** The country code and the last three digits. */
    phoneMasked: z.string(),
    persons: z.array(Person),
    /** The privacy text agreed to; booking asks again when it is behind `currentVersion`. */
    consentVersion: z.int().min(1).nullable(),
    currentVersion: z.int().min(1),
    expiresAt: Stamp,
  })
  .meta({ id: 'PatientSession' });
export type PatientSession = z.infer<typeof PatientSession>;

export const PersonList = z.object({ items: z.array(Person) }).meta({ id: 'PersonList' });
export type PersonList = z.infer<typeof PersonList>;

export const PatientConsent = z
  .strictObject({ privacyVersion: PrivacyVersion })
  .meta({ id: 'PatientConsent' });
export type PatientConsent = z.infer<typeof PatientConsent>;

export const patientSignInStart = defineContract({
  operationId: 'patientSignInStart',
  method: 'POST',
  path: '/patient/sign-in',
  summary: 'A code to send from the phone; one answer for every number',
  public: true,
  request: { body: PatientSignInRequest },
  // 400 a phone that is none; 409 `privacy_changed`; 429 with `until`, by device and address, never
  // by the number; 503 `verification_down`.
  responses: { 201: PhoneProof, 409: ErrorEnvelope, 429: ErrorEnvelope, 503: ErrorEnvelope },
});

export const patientSignInRead = defineContract({
  operationId: 'patientSignInRead',
  method: 'GET',
  path: '/patient/sign-in/:id',
  summary: 'How the proof stands; the first read after it opens the account on this device',
  public: true,
  request: { params: PhoneProofParams },
  responses: { 200: PatientSignIn, 404: ErrorEnvelope },
});

export const patientSignInBirthYear = defineContract({
  operationId: 'patientSignInBirthYear',
  method: 'POST',
  path: '/patient/sign-in/:id/birth-year',
  summary: 'Open an account that exists by its holder’s birth year, or start an empty one',
  public: true,
  request: { params: PhoneProofParams, body: SignInBirthYear },
  // 409 `year_wrong` with `attemptsLeft`; 410 `proof_expired`; 404 another device.
  responses: { 200: PatientSignIn, 404: ErrorEnvelope, 409: ErrorEnvelope, 410: ErrorEnvelope },
});

export const patientSessionRead = defineContract({
  operationId: 'patientSessionRead',
  method: 'GET',
  path: '/patient/session',
  summary: 'The account open on this device',
  responses: { 200: PatientSession },
});

export const patientSessionEnd = defineContract({
  operationId: 'patientSessionEnd',
  method: 'DELETE',
  path: '/patient/session',
  summary: 'Sign out: the device forgets the account and any proof still open',
  responses: { 204: null },
});

export const patientConsentSave = defineContract({
  operationId: 'patientConsentSave',
  method: 'PUT',
  path: '/patient/consent',
  summary: 'Agree to the privacy text in force',
  request: { body: PatientConsent },
  // 409 `privacy_changed`: another version is in force.
  responses: { 200: PatientSession, 409: ErrorEnvelope },
});

export const patientPersons = defineContract({
  operationId: 'patientPersons',
  method: 'GET',
  path: '/patient/persons',
  summary: 'The people this account books for',
  responses: { 200: PersonList },
});
