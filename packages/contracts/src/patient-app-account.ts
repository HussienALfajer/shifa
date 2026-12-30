// The app's side of the account (spec A-11b criteria 2 to 4, 6, 51, 52, 69, 74; slice A-11b-04; the
// screen contract's «Start» and «حسابي»). The app sends its session as `Authorization: Patient
// <token>`, the secret of the phone that proves a number as `x-shifa-device`, and its version as
// `x-shifa-app: android/<version>` on every request: an older one than the oldest answers 426
// `app_too_old`; what it asks while nobody touches it carries `x-shifa-own-work: 1`. A proven phone
// alone never opens an account closed after three wrong years, nor one that lost its number: reception
// types the name and birth year of an identity paper instead, and no answer says before that whether
// such an account exists.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BirthYearOf, NewPersonName, PatientSession } from './patient-account.ts';
import { Sex } from './patient-card.ts';
import { AccountPerson } from './patient-family.ts';
import { BirthDateInput } from './patient-input.ts';
import { PhoneProof, PhoneProofParams, PhoneProofState, ProofWay } from './phone-verification.ts';

const Stamp = z.iso.datetime();
const Phone = z.string().min(1).max(32);

/** `Authorization: Patient <token>`: the app's session, answered once by the sign-in. */
export const PATIENT_TOKEN_SCHEME = 'Patient';
/** 32 random bytes as base64url, made by the app and kept in the keystore: the phone that proves. */
export const PATIENT_DEVICE_HEADER = 'x-shifa-device';
export const PATIENT_DEVICE_SECRET = /^[A-Za-z0-9_-]{43}$/;
/** `android/<version>`. */
export const PATIENT_APP_HEADER = 'x-shifa-app';
export const PATIENT_APP_VERSION = /^android\/(\d{1,4}\.\d{1,4}\.\d{1,4})$/;
/** `1` on what the app asks of its own accord, a push that arrived: nobody used the account by it. */
export const PATIENT_OWN_WORK_HEADER = 'x-shifa-own-work';

export const PATIENT_APP_RULES = {
  /** Without use. */
  sessionDays: 90,
  deletionDays: 14,
  /** Reception's code: once, and this long. */
  claimMinutes: 10,
  /** Names and years that do not agree, before the next day. */
  identityTries: 3,
} as const;

/** A code for reception to type or scan; `qr` is plain text, not a link. */
export const ReceptionCode = z
  .object({ code: z.string(), qr: z.string(), expiresAt: Stamp })
  .meta({ id: 'ReceptionCode' });
export type ReceptionCode = z.infer<typeof ReceptionCode>;

export const patientSignInClaim = defineContract({
  operationId: 'patientSignInClaim',
  method: 'POST',
  path: '/patient/sign-in/:id/claim',
  summary: 'A code reception confirms the phone with, where no message arrives',
  public: true,
  request: { params: PhoneProofParams },
  // 410 `proof_expired`.
  responses: { 201: ReceptionCode, 404: ErrorEnvelope, 410: ErrorEnvelope, 429: ErrorEnvelope },
});

export const patientSignInIdentityClaim = defineContract({
  operationId: 'patientSignInIdentityClaim',
  method: 'POST',
  path: '/patient/sign-in/:id/identity-claim',
  summary: 'After three wrong birth years: a code reception answers from an identity paper',
  public: true,
  request: { params: PhoneProofParams },
  // 409 `claim_stopped`: three mismatches today; 409 `conflict`: years are left; 410 `proof_expired`.
  responses: {
    201: ReceptionCode,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    429: ErrorEnvelope,
  },
});

export const AccountRecoveryRequest = z
  .strictObject({ oldPhone: Phone })
  .meta({ id: 'AccountRecoveryRequest' });
export type AccountRecoveryRequest = z.infer<typeof AccountRecoveryRequest>;
export const AccountRecovery = ReceptionCode.extend({ id: z.uuid() }).meta({
  id: 'AccountRecovery',
});
export type AccountRecovery = z.infer<typeof AccountRecovery>;
/** `stopped`: until the next day. `done`: the older account is open here, on the number proven. */
export const AccountRecoveryState = z
  .enum(['waiting', 'expired', 'stopped', 'done'])
  .meta({ id: 'AccountRecoveryState' });
export const AccountRecoveryRead = z
  .object({
    state: AccountRecoveryState,
    expiresAt: Stamp,
    /** `waiting` after the paper agreed, while the older account has its number: when it opens. */
    opensAt: Stamp.nullable(),
    /** Once, with `done`: the older account's session; the one that asked is over. */
    token: z.string().nullable(),
  })
  .meta({ id: 'AccountRecoveryRead' });
export type AccountRecoveryRead = z.infer<typeof AccountRecoveryRead>;

export const patientRecoveryStart = defineContract({
  operationId: 'patientRecoveryStart',
  method: 'POST',
  path: '/patient/account/recovery',
  summary:
    'Ask for the account another number of mine opened; the answer never says if there is one',
  request: { body: AccountRecoveryRequest },
  // 400 a phone that is none; 409 `account_in_use`: this account names somebody or booked already;
  // 409 `claim_stopped`.
  responses: { 201: AccountRecovery, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const patientRecoveryRead = defineContract({
  operationId: 'patientRecoveryRead',
  method: 'GET',
  path: '/patient/account/recovery/:id',
  summary: 'How it stands; the first read after reception agreed opens the older account',
  request: { params: PhoneProofParams },
  responses: { 200: AccountRecoveryRead, 404: ErrorEnvelope },
});

export const PatientCommand = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'PatientCommand' });
export type PatientCommand = z.infer<typeof PatientCommand>;

export const patientAccountRestore = defineContract({
  operationId: 'patientAccountRestore',
  method: 'POST',
  path: '/patient/account/restore',
  summary: 'Keep an account that is being deleted; what was cancelled stays cancelled',
  request: { body: PatientCommand },
  // 410 `account_erased`. Until this, every other route of the account answers 409 `being_deleted`.
  responses: { 200: PatientSession, 410: ErrorEnvelope },
});

/** `expectVersion`: 0 the first time. */
export const SaveSelfRequest = z
  .strictObject({
    name: NewPersonName,
    sex: Sex,
    birthDate: BirthDateInput,
    expectVersion: z.int().min(0),
  })
  .meta({ id: 'SaveSelfRequest' });
export type SaveSelfRequest = z.infer<typeof SaveSelfRequest>;

export const patientSelfSave = defineContract({
  operationId: 'patientSelfSave',
  method: 'PUT',
  path: '/patient/persons/self',
  summary: 'Who the holder is; another name, sex or birth year later closes the files opened by it',
  request: { body: SaveSelfRequest },
  // 409 `stale`.
  responses: { 200: AccountPerson, 409: ErrorEnvelope },
});

// The account's own number, proven by the phone itself after a clinic's reception confirmed it.
/** `verified`: this session reaches the whole account now (`inOneClinic` is false). */
export const SessionProof = z
  .object({ state: PhoneProofState, expiresAt: Stamp })
  .meta({ id: 'SessionProof' });
export type SessionProof = z.infer<typeof SessionProof>;

export const patientSessionProof = defineContract({
  operationId: 'patientSessionProof',
  method: 'POST',
  path: '/patient/session/proof',
  summary: 'Prove the account’s own number from a phone that a clinic alone confirmed (ADR-0069)',
  // 409 `conflict`: the phone proved it already.
  responses: { 201: PhoneProof, 409: ErrorEnvelope, 429: ErrorEnvelope, 503: ErrorEnvelope },
});

export const patientSessionProofRead = defineContract({
  operationId: 'patientSessionProofRead',
  method: 'GET',
  path: '/patient/session/proof/:id',
  summary: 'How that proof stands; the first read after it opens the whole account to this session',
  request: { params: PhoneProofParams },
  responses: { 200: SessionProof, 404: ErrorEnvelope },
});

// A new number.
export const PhoneChangeRequest = z
  .strictObject({ phone: Phone })
  .meta({ id: 'PhoneChangeRequest' });
export type PhoneChangeRequest = z.infer<typeof PhoneChangeRequest>;
export const PhoneChange = z
  .object({
    state: PhoneProofState,
    expiresAt: Stamp,
    /** The account has the new number. */
    moved: z.boolean(),
    /** The country code and the last three digits, once moved. */
    phoneMasked: z.string().nullable(),
  })
  .meta({ id: 'PhoneChange' });
export type PhoneChange = z.infer<typeof PhoneChange>;

export const patientPhoneChange = defineContract({
  operationId: 'patientPhoneChange',
  method: 'POST',
  path: '/patient/phone-change',
  summary: 'Prove a new number of the holder’s',
  request: { body: PhoneChangeRequest },
  // 400 a phone that is none, or the one in use; 409 `phone_unproven`, here and below: a clinic alone
  // confirmed this phone, and the number is the account's in every clinic (ADR-0069).
  responses: { 201: PhoneProof, 409: ErrorEnvelope, 429: ErrorEnvelope, 503: ErrorEnvelope },
});

export const patientPhoneChangeRead = defineContract({
  operationId: 'patientPhoneChangeRead',
  method: 'GET',
  path: '/patient/phone-change/:id',
  summary: 'How the proof stands; the first read after it moves the account to the number',
  request: { params: PhoneProofParams },
  // 409 `phone_in_use`, said only after the proof: another account has the number.
  responses: { 200: PhoneChange, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const patientPhoneChangeTake = defineContract({
  operationId: 'patientPhoneChangeTake',
  method: 'POST',
  path: '/patient/phone-change/:id/take',
  summary: 'Take the proven number from the other account, which loses it',
  request: { params: PhoneProofParams, body: PatientCommand },
  responses: { 200: PhoneChange, 404: ErrorEnvelope, 409: ErrorEnvelope, 410: ErrorEnvelope },
});

// Deletion, in the app.
export const DeletionAppointments = z.enum(['keep', 'cancel']).meta({ id: 'DeletionAppointments' });
export type DeletionAppointments = z.infer<typeof DeletionAppointments>;
export const DeletionPlan = z
  .object({
    /** Appointments to come, and those of them that may still be cancelled. */
    upcoming: z.int().min(0),
    cancellable: z.int().min(0),
    days: z.int().min(1),
    /** A clinic alone confirmed the phone: these are its own, and the others stay booked. */
    inOneClinic: z.boolean(),
  })
  .meta({ id: 'DeletionPlan' });
export type DeletionPlan = z.infer<typeof DeletionPlan>;
export const DeletionProof = z
  .object({ state: PhoneProofState, expiresAt: Stamp })
  .meta({ id: 'DeletionProof' });
export type DeletionProof = z.infer<typeof DeletionProof>;
export const DeleteAccountRequest = z
  .strictObject({ commandId: z.uuid(), proofId: z.uuid(), appointments: DeletionAppointments })
  .meta({ id: 'DeleteAccountRequest' });
export type DeleteAccountRequest = z.infer<typeof DeleteAccountRequest>;
/** `kept`: still booked, by choice or past their deadline. */
export const AccountDeletion = z
  .object({ deletesOn: Stamp, cancelled: z.int().min(0), kept: z.int().min(0) })
  .meta({ id: 'AccountDeletion' });
export type AccountDeletion = z.infer<typeof AccountDeletion>;

export const patientDeletionPlan = defineContract({
  operationId: 'patientDeletionPlan',
  method: 'GET',
  path: '/patient/account/deletion',
  summary: 'What deleting the account would meet',
  responses: { 200: DeletionPlan },
});

/** `{}`: by the message. */
export const DeletionProofRequest = z
  .strictObject({ way: ProofWay.optional() })
  .meta({ id: 'DeletionProofRequest' });
export type DeletionProofRequest = z.infer<typeof DeletionProofRequest>;

export const patientDeletionProof = defineContract({
  operationId: 'patientDeletionProof',
  method: 'POST',
  path: '/patient/account/deletion/proof',
  summary: 'Prove the account’s own number again, for the deletion alone',
  request: { body: DeletionProofRequest },
  responses: { 201: PhoneProof, 429: ErrorEnvelope, 503: ErrorEnvelope },
});

export const patientDeletionProofRead = defineContract({
  operationId: 'patientDeletionProofRead',
  method: 'GET',
  path: '/patient/account/deletion/proof/:id',
  summary: 'How that proof stands',
  request: { params: PhoneProofParams },
  responses: { 200: DeletionProof, 404: ErrorEnvelope },
});

export const patientDeletionProofClaim = defineContract({
  operationId: 'patientDeletionProofClaim',
  method: 'POST',
  path: '/patient/account/deletion/proof/:id/claim',
  summary: 'Prove it at reception, which is not told what for',
  request: { params: PhoneProofParams },
  responses: { 201: ReceptionCode, 404: ErrorEnvelope, 410: ErrorEnvelope, 429: ErrorEnvelope },
});

export const patientAccountDelete = defineContract({
  operationId: 'patientAccountDelete',
  method: 'POST',
  path: '/patient/account/deletion',
  summary: 'Delete the account in 14 days; every session ends now',
  request: { body: DeleteAccountRequest },
  // 409 `proof_needed`: not proven, too old or used.
  responses: { 200: AccountDeletion, 409: ErrorEnvelope },
});

// Deletion on the web, without the app.
export const WebDeletionRequest = z
  .strictObject({ phone: Phone, way: ProofWay.optional() })
  .meta({ id: 'WebDeletionRequest' });
export type WebDeletionRequest = z.infer<typeof WebDeletionRequest>;
/**
 * `no_account`: said only after the proof. `reception`: three wrong years; its code goes on. A number
 * that reception alone confirmed waits a day once it is confirmed (`waiting`), then is asked again;
 * `stopped`: the account was used meanwhile, or refused one like it a short while ago (ADR-0069).
 */
export const WebDeletionNext = z
  .enum([
    'birth_year',
    'reception',
    'appointments',
    'confirm',
    'waiting',
    'stopped',
    'no_account',
    'done',
  ])
  .meta({ id: 'WebDeletionNext' });
export const WebDeletion = z
  .object({
    state: PhoneProofState,
    expiresAt: Stamp,
    /** Null until the phone is proven. */
    next: WebDeletionNext.nullable(),
    birthYearOf: BirthYearOf.nullable(),
    attemptsLeft: z.int().min(0).nullable(),
    /** With `waiting`: from when this device may confirm it again, until `expiresAt`. */
    opensAt: Stamp.nullable(),
    /** Null until it is known whose account it is; of a number reception confirmed, that clinic's. */
    plan: DeletionPlan.nullable(),
    deletion: AccountDeletion.nullable(),
  })
  .meta({ id: 'WebDeletion' });
export type WebDeletion = z.infer<typeof WebDeletion>;
export const WebDeletionBirthYear = z
  .strictObject({ year: z.int().min(1900).max(2100) })
  .meta({ id: 'WebDeletionBirthYear' });
export type WebDeletionBirthYear = z.infer<typeof WebDeletionBirthYear>;
export const WebDeletionConfirm = z
  .strictObject({ commandId: z.uuid(), appointments: DeletionAppointments })
  .meta({ id: 'WebDeletionConfirm' });
export type WebDeletionConfirm = z.infer<typeof WebDeletionConfirm>;

export const webDeletionStart = defineContract({
  operationId: 'webDeletionStart',
  method: 'POST',
  path: '/public/account-deletion',
  summary: 'Prove a number to delete its account; one answer for every number, and no session',
  public: true,
  request: { body: WebDeletionRequest },
  responses: { 201: PhoneProof, 429: ErrorEnvelope, 503: ErrorEnvelope },
});

export const webDeletionRead = defineContract({
  operationId: 'webDeletionRead',
  method: 'GET',
  path: '/public/account-deletion/:id',
  summary: 'How the deletion stands, for the device that began it',
  public: true,
  request: { params: PhoneProofParams },
  responses: { 200: WebDeletion, 404: ErrorEnvelope },
});

export const webDeletionClaim = defineContract({
  operationId: 'webDeletionClaim',
  method: 'POST',
  path: '/public/account-deletion/:id/claim',
  summary: 'Prove the number at reception, which is not told what for',
  public: true,
  request: { params: PhoneProofParams },
  responses: { 201: ReceptionCode, 404: ErrorEnvelope, 410: ErrorEnvelope, 429: ErrorEnvelope },
});

export const webDeletionBirthYear = defineContract({
  operationId: 'webDeletionBirthYear',
  method: 'POST',
  path: '/public/account-deletion/:id/birth-year',
  summary: 'Whose account it is',
  public: true,
  request: { params: PhoneProofParams, body: WebDeletionBirthYear },
  // 409 `year_wrong` with `attemptsLeft`; 410 `proof_expired`.
  responses: { 200: WebDeletion, 404: ErrorEnvelope, 409: ErrorEnvelope, 410: ErrorEnvelope },
});

export const webDeletionIdentityClaim = defineContract({
  operationId: 'webDeletionIdentityClaim',
  method: 'POST',
  path: '/public/account-deletion/:id/identity-claim',
  summary: 'After three wrong years: a code reception answers from an identity paper',
  public: true,
  request: { params: PhoneProofParams },
  responses: {
    201: ReceptionCode,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    429: ErrorEnvelope,
  },
});

export const webDeletionConfirm = defineContract({
  operationId: 'webDeletionConfirm',
  method: 'POST',
  path: '/public/account-deletion/:id/confirm',
  summary: 'Delete the account in 14 days, or start its wait; the same command answers the same',
  public: true,
  request: { params: PhoneProofParams, body: WebDeletionConfirm },
  // 409 `proof_needed`; 410 `proof_expired`.
  responses: { 200: WebDeletion, 404: ErrorEnvelope, 409: ErrorEnvelope, 410: ErrorEnvelope },
});
