// Doctors' verification and the published directory (spec A-11a criteria 1 to 11, 44, 47 to 51, 63;
// ADR-0063; slice A-11a-02). Global tables: a verification, a photo and a text belong to the person,
// not to a clinic, and a published copy is what every stranger reads. ENABLE + FORCE RLS with
// policies of their own (custom migration): the person reaches their own rows, the super admin the
// verifications inside a verification action, and a clinic only what it shows of its own doctors.
// * doctor_verification: what was sent and decided. No clinic reads it.
// * doctor_profile: what a clinic of the doctor may read: the standing, the approved name and
//   specialty, the text. The standing and the approved values are written by the platform alone.
// * verification_paper: one paper, its bytes in the platform's own store under its own key; once
//   deleted, the wrapped key goes with the object, so nothing opens it again.
// * doctor_photo: the public photo, a small square JPEG made again without its metadata.
// * public_address: every address a clinic has or had; never given to another clinic.
// * published_clinic: the copy public requests read, public fields only (and the ids the API needs
//   to refresh it, which no answer carries).
import { sql } from 'drizzle-orm';
import {
  bytea,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, SHA256_HEX_CHECK, updatedAt } from './columns.ts';
import { FILE_TYPES, type FileTypeName } from './files.ts';
import { user } from './identity.ts';
import { city } from './places.ts';
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const at = (name: string) => timestamp(name, { withTimezone: true });

export const MEDICAL_SPECIALTIES = ['general', 'dental', 'orthopedics'] as const;
export type MedicalSpecialtyName = (typeof MEDICAL_SPECIALTIES)[number];
export const DOCTOR_STANDINGS = ['none', 'verified', 'stopped'] as const;
export type DoctorStandingName = (typeof DOCTOR_STANDINGS)[number];
/** Of what the doctor sent last; null once it was approved or closed, and before the first. */
export const VERIFICATION_REQUESTS = ['in_review', 'returned'] as const;
export type VerificationRequestName = (typeof VERIFICATION_REQUESTS)[number];
export const VERIFICATION_DECISIONS = ['returned', 'approved', 'stopped', 'reopened'] as const;
export type VerificationDecisionName = (typeof VERIFICATION_DECISIONS)[number];
export const PAPER_KINDS = ['identity', 'degree', 'licence'] as const;
export type PaperKindName = (typeof PAPER_KINDS)[number];
/** `uploading`, then `ready` until it is sent; `replaced` by a newer one, its bytes deleted. */
export const PAPER_STATES = [
  'uploading',
  'ready',
  'in_review',
  'accepted',
  'returned',
  'replaced',
] as const;
export type PaperStateName = (typeof PAPER_STATES)[number];

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => user.id);

export const doctorVerification = pgTable(
  'doctor_verification',
  {
    userId: userId().primaryKey(),
    /** As on the identity paper, and the same folded for the platform's search by name. */
    sentName: text('sent_name').notNull(),
    nameKey: text('name_key').notNull(),
    sentSpecialty: text('sent_specialty').$type<MedicalSpecialtyName>().notNull(),
    sentLicence: text('sent_licence').notNull(),
    /** Letters and digits only: the same number written another way is the same licence. */
    licenceKey: text('licence_key').notNull(),
    sentLicenceEndsOn: date('sent_licence_ends_on', { mode: 'string' }),
    sentAt: at('sent_at').notNull(),
    /** Where it was sent from, for the queue. */
    sentClinicId: uuid('sent_clinic_id')
      .notNull()
      .references(() => tenant.id),
    sentCityId: uuid('sent_city_id').references(() => city.id),
    approvedLicence: text('approved_licence'),
    /** As `licence_key`, of the approved one: a change on its way does not free the number. */
    approvedLicenceKey: text('approved_licence_key'),
    approvedLicenceEndsOn: date('approved_licence_ends_on', { mode: 'string' }),
    /** A-11a-04: the end the doctor's bell has told of, so that each one is told once. */
    licenceToldFor: date('licence_told_for', { mode: 'string' }),
    decision: text('decision').$type<VerificationDecisionName>(),
    decidedAt: at('decided_at'),
    decidedBy: uuid('decided_by'),
    decidedByName: text('decided_by_name'),
    /** Written to the doctor, never shown to a clinic (criterion 2). */
    stopReason: text('stop_reason'),
    /** The super admin who has it open; it blocks nobody. */
    openedBy: uuid('opened_by'),
    openedByName: text('opened_by_name'),
    openedAt: at('opened_at'),
    version: integer('version').notNull().default(1),
    lastCommandId: uuid('last_command_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('doctor_verification_sent_at_idx').on(t.sentAt),
    index('doctor_verification_licence_key_idx').on(t.licenceKey),
    check(
      'doctor_verification_sent_check',
      sql`char_length(btrim(${t.sentName})) between 1 and 120 and char_length(${t.nameKey}) between 1 and 240 and ${t.sentSpecialty} in (${words(MEDICAL_SPECIALTIES)}) and char_length(btrim(${t.sentLicence})) between 1 and 40 and char_length(${t.licenceKey}) between 1 and 40 and ${t.version} >= 1`,
    ),
    check(
      'doctor_verification_decision_check',
      sql`(${t.decision} is null or ${t.decision} in (${words(VERIFICATION_DECISIONS)})) and (${t.decision} is null) = (${t.decidedAt} is null) and (${t.decision} is null) = (${t.decidedBy} is null) and (${t.stopReason} is null or char_length(btrim(${t.stopReason})) between 1 and 500)`,
    ),
  ],
);

export const doctorProfile = pgTable(
  'doctor_profile',
  {
    userId: userId().primaryKey(),
    standing: text('standing').$type<DoctorStandingName>().notNull().default('none'),
    request: text('request').$type<VerificationRequestName>(),
    approvedName: text('approved_name'),
    approvedSpecialty: text('approved_specialty').$type<MedicalSpecialtyName>(),
    verifiedAt: at('verified_at'),
    /** The doctor's own words for every clinic (gap 18); no link and no number. */
    bio: text('bio'),
    photoId: uuid('photo_id'),
    version: integer('version').notNull().default(1),
    lastCommandId: uuid('last_command_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      'doctor_profile_check',
      sql`${t.standing} in (${words(DOCTOR_STANDINGS)}) and (${t.request} is null or ${t.request} in (${words(VERIFICATION_REQUESTS)})) and (${t.approvedSpecialty} is null or ${t.approvedSpecialty} in (${words(MEDICAL_SPECIALTIES)})) and (${t.bio} is null or char_length(${t.bio}) between 1 and 500) and ${t.version} >= 1`,
    ),
    check(
      'doctor_profile_verified_check',
      sql`${t.standing} <> 'verified' or (${t.approvedName} is not null and ${t.approvedSpecialty} is not null and ${t.verifiedAt} is not null)`,
    ),
  ],
);

export const verificationPaper = pgTable(
  'verification_paper',
  {
    /** The API makes it, since the paper's key is bound to it. */
    id: uuid('id').primaryKey(),
    userId: userId(),
    kind: text('kind').$type<PaperKindName>().notNull(),
    state: text('state').$type<PaperStateName>().notNull().default('uploading'),
    /** Of a returned one: what is wrong with it, for the doctor. */
    note: text('note'),
    /** Declared first, then found by content. */
    mime: text('mime').$type<FileTypeName>().notNull(),
    size: integer('size').notNull(),
    sha256: text('sha256').notNull(),
    received: integer('received').notNull().default(0),
    pages: integer('pages'),
    keyId: text('key_id').notNull(),
    /** Null once deleted: whatever is left of the object cannot be read. */
    wrappedKey: bytea('wrapped_key'),
    createdAt: at('created_at').notNull(),
    uploadedAt: at('uploaded_at'),
    sentAt: at('sent_at'),
    /** When its bytes go: an upload never sent, a replaced one, or by criterion 5. */
    deleteAfter: at('delete_after'),
    deletedAt: at('deleted_at'),
  },
  (t) => [
    uniqueIndex('verification_paper_user_id_kind_state_key')
      .on(t.userId, t.kind, t.state)
      .where(sql`${t.state} <> 'replaced'`),
    index('verification_paper_delete_after_idx')
      .on(t.deleteAfter)
      .where(sql`${t.deletedAt} is null`),
    check(
      'verification_paper_check',
      sql`${t.kind} in (${words(PAPER_KINDS)}) and ${t.state} in (${words(PAPER_STATES)}) and ${t.mime} in (${words(FILE_TYPES)}) and ${t.size} between 1 and 10485760 and ${t.received} between 0 and ${t.size} and ${t.sha256} ~ ${sql.raw(SHA256_HEX_CHECK)} and (${t.pages} is null or ${t.pages} between 1 and 20) and (${t.note} is null or char_length(btrim(${t.note})) between 1 and 300)`,
    ),
    check(
      'verification_paper_state_check',
      sql`(${t.state} in ('uploading', 'replaced') or (${t.received} = ${t.size} and ${t.pages} is not null and ${t.uploadedAt} is not null)) and (${t.wrappedKey} is null) = (${t.deletedAt} is not null) and (${t.wrappedKey} is null or octet_length(${t.wrappedKey}) = 60)`,
    ),
  ],
);

export const doctorPhoto = pgTable(
  'doctor_photo',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    bytes: bytea('bytes').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('doctor_photo_user_id_idx').on(t.userId),
    check('doctor_photo_bytes_check', sql`octet_length(${t.bytes}) between 1 and 1000000`),
  ],
);

export const publicAddress = pgTable(
  'public_address',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    address: text('address').notNull(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => tenant.id),
    /** Null: the clinic's address now. Set: an old one, leading to it until then (gap 15). */
    redirectsUntil: at('redirects_until'),
    changedAt: at('changed_at'),
    /** Why the platform took it away: the platform's own, no column the clinics' role may read. */
    changeReason: text('change_reason'),
    /** The super admin's command that made it the clinic's address. */
    commandId: uuid('command_id'),
    /** The how-manieth address of the clinic it is, or was. */
    version: integer('version').notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [
    unique('public_address_address_key').on(t.address),
    uniqueIndex('public_address_clinic_id_current_key')
      .on(t.clinicId)
      .where(sql`${t.redirectsUntil} is null`),
    check(
      'public_address_check',
      sql`${t.address} ~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$' and (${t.redirectsUntil} is null) = (${t.changedAt} is null) and (${t.redirectsUntil} is null) = (${t.changeReason} is null)`,
    ),
  ],
);

export const publishedClinic = pgTable(
  'published_clinic',
  {
    clinicId: uuid('clinic_id')
      .primaryKey()
      .references(() => tenant.id),
    /** The API's `PublishedCopy`; read back through its own schema. */
    content: jsonb('content').$type<unknown>().notNull(),
    builtAt: at('built_at').notNull(),
  },
  (t) => [
    check(
      'published_clinic_content_check',
      sql`jsonb_typeof(${t.content}) = 'object' and octet_length(${t.content}::text) <= 400000`,
    ),
  ],
);
