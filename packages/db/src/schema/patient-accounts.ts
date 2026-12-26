// The patient's account and the online holds (spec A-11a criteria 17 to 19, 25, 27, 52, 60, 65;
// ADR-0063; slice A-11a-04). Global tables without clinic data, ENABLE + FORCE RLS with policies of
// their own (custom migration):
// * patient_account: one person's account, found by its proven number. It loses the number when its
//   new holder starts an empty one; until its owner is identified at a clinic nobody opens it.
// * patient_sign_in: what a phone_proof of a patient is for: the number to open, the hold that waits
//   and the privacy text agreed to. Behind the auth role alone; it goes with its proof.
// * patient_session: a device that proved the number; the token is stored as its hash only.
// * patient_person: whom the account books for. Personal data: never in audit data, logs or errors.
// * patient_consent: which privacy text was agreed to, and when (append-only).
// * booking_hold: a time or number somebody is about to book. No personal data: the device is a
//   keyed hash. It binds online patients only; reception books over it (criterion 17).
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, E164_CHECK, SHA256_HEX_CHECK } from './columns.ts';
import { phoneProof } from './messaging-platform.ts';
import { PATIENT_SEXES } from './patients.ts';
import { tenant } from './platform.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

/** The holder's word for the person; the chart keeps its own (PATIENT_RELATIONS). */
export const PERSON_RELATIONS = ['self', 'child', 'parent', 'spouse', 'sibling', 'other'] as const;
export type PersonRelationName = (typeof PERSON_RELATIONS)[number];

export const PATIENT_CLIENTS = ['web', 'app'] as const;
export type PatientClient = (typeof PATIENT_CLIENTS)[number];

/** Who asks after the wait: the account's holder, or somebody the number is new to. */
const SIGN_IN_WAITS_AS = ['holder', 'new_holder'] as const;
export type SignInWaitsAs = (typeof SIGN_IN_WAITS_AS)[number];

export const patientAccount = pgTable(
  'patient_account',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    /** Null once a new holder of the number said that it is theirs. */
    phoneE164: text('phone_e164'),
    retiredAt: at('retired_at'),
    /** Wrong birth years since the last right one, whichever proof they came with. */
    yearMisses: integer('year_misses').notNull().default(0),
    /** A-11b-04 (criteria 11, 51): asked to go, erased at `deletes_on`; until then it can return. */
    deletionAskedAt: at('deletion_asked_at'),
    deletesOn: at('deletes_on'),
    deletionCommandId: uuid('deletion_command_id'),
    /** What the live view was last asked: turns ahead (0: none; null: never) and minutes away. */
    lastNear: smallint('last_near'),
    lastTravel: smallint('last_travel'),
    /** The accounts its number opened before it: their bookings to come count in its limit. */
    earlierIds: uuid('earlier_ids').array().notNull().default(sql`'{}'::uuid[]`),
    /**
     * ADR-0069: when somebody last asked for it by a member's word or a paper, so that its next use is
     * written at once, and the clinics that read the papers that wait; when its holder's use last
     * refused that, and the clinics whose reading of a paper was refused so.
     */
    askedAt: at('asked_at'),
    askedIn: uuid('asked_in').array().notNull().default(sql`'{}'::uuid[]`),
    refusedAt: at('refused_at'),
    refusedIn: uuid('refused_in').array().notNull().default(sql`'{}'::uuid[]`),
    createdAt: createdAt(),
  },
  (t) => [
    index('patient_account_deletes_on_idx').on(t.deletesOn),
    check(
      'patient_account_deletion_check',
      sql`num_nulls(${t.deletionAskedAt}, ${t.deletesOn}, ${t.deletionCommandId}) in (0, 3)`,
    ),
    check(
      'patient_account_alerts_check',
      sql`(${t.lastNear} is null or ${t.lastNear} between 0 and 10)
        and (${t.lastTravel} is null or ${t.lastTravel} between 0 and 240)`,
    ),
    uniqueIndex('patient_account_phone_e164_key').on(t.phoneE164),
    check('patient_account_phone_check', sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)}`),
    check(
      'patient_account_retired_check',
      sql`(${t.phoneE164} is null) = (${t.retiredAt} is not null)`,
    ),
    check('patient_account_year_misses_check', sql`${t.yearMisses} between 0 and 3`),
  ],
);

export const patientSignIn = pgTable(
  'patient_sign_in',
  {
    proofId: uuid('proof_id')
      .primaryKey()
      .references(() => phoneProof.id, { onDelete: 'cascade' }),
    phoneE164: text('phone_e164').notNull(),
    holdId: uuid('hold_id'),
    privacyVersion: integer('privacy_version').notNull(),
    /** A-11b-04: who asks: the app gets a token, the web a cookie. The app names its phone. */
    client: text('client').$type<PatientClient>().notNull().default('web'),
    deviceModel: text('device_model'),
    appVersion: text('app_version'),
    /** The reception's code for this number, where no message arrives (phone_claim). */
    claimId: uuid('claim_id'),
    /**
     * Reception alone confirmed the number of an account that is there (ADR-0069): since when it
     * waits, for which account, and what opens after its day.
     */
    waitsSince: at('waits_since'),
    waitsFor: uuid('waits_for'),
    waitsAs: text('waits_as').$type<SignInWaitsAs>(),
  },
  (t) => [
    check(
      'patient_sign_in_waits_check',
      sql`num_nulls(${t.waitsSince}, ${t.waitsFor}, ${t.waitsAs}) in (0, 3)
        and (${t.waitsAs} is null or ${t.waitsAs} in (${words(SIGN_IN_WAITS_AS)}))`,
    ),
    check(
      'patient_sign_in_check',
      sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)} and ${t.privacyVersion} >= 1`,
    ),
    check(
      'patient_sign_in_client_check',
      sql`${t.client} in (${words(PATIENT_CLIENTS)})
        and (${t.deviceModel} is null or char_length(${t.deviceModel}) between 1 and 80)
        and (${t.appVersion} is null or char_length(${t.appVersion}) between 1 and 20)`,
    ),
  ],
);

export const patientSession = pgTable(
  'patient_session',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    accountId: uuid('account_id')
      .notNull()
      .references(() => patientAccount.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    /** A-11b-04: a cookie is refused as a token, and the reverse. */
    client: text('client').$type<PatientClient>().notNull().default('web'),
    /** The clinic whose reception confirmed its phone: it reads that clinic's part of the account alone. */
    provenIn: uuid('proven_in'),
    createdAt: createdAt(),
    /** The app's moves on with its use; a cookie's does not. */
    expiresAt: at('expires_at').notNull(),
    lastUsedAt: at('last_used_at').notNull().defaultNow(),
    /** Ended by its holder or from another device: the phone is told so, and erases its store. */
    endedAt: at('ended_at'),
  },
  (t) => [
    check('patient_session_client_check', sql`${t.client} in (${words(PATIENT_CLIENTS)})`),
    uniqueIndex('patient_session_token_hash_key').on(t.tokenHash),
    index('patient_session_account_id_idx').on(t.accountId),
    index('patient_session_expires_at_idx').on(t.expiresAt),
    check('patient_session_token_check', sql`${t.tokenHash} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
    check('patient_session_expires_check', sql`${t.expiresAt} > ${t.createdAt}`),
  ],
);

const part = (column: AnyPgColumn) =>
  sql`(${column} is null or (char_length(${column}) between 1 and 40 and ${column} = btrim(${column})))`;

export const patientPerson = pgTable(
  'patient_person',
  {
    /** Made from the booking that first named the person, so a repeated request adds nobody. */
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => patientAccount.id, { onDelete: 'cascade' }),
    relation: text('relation').$type<PersonRelationName>().notNull(),
    givenName: text('given_name').notNull(),
    fatherName: text('father_name'),
    familyName: text('family_name').notNull(),
    sex: text('sex').$type<(typeof PATIENT_SEXES)[number]>().notNull(),
    birthDate: date('birth_date', { mode: 'string' }).notNull(),
    birthDateEstimated: boolean('birth_date_estimated').notNull().default(false),
    version: integer('version').notNull().default(1),
    /** A-11b-04: the holder said themselves who they are (criterion 71): a later change is one. */
    savedAt: at('saved_at'),
    /** They then said to be somebody else: a chart opens as their own at a reception only. */
    renamedAt: at('renamed_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('patient_person_account_id_idx').on(t.accountId),
    uniqueIndex('patient_person_self_key').on(t.accountId).where(sql`${t.relation} = 'self'`),
    check(
      'patient_person_check',
      sql`${t.relation} in (${words(PERSON_RELATIONS)}) and ${t.sex} in (${words(PATIENT_SEXES)})
        and ${part(t.givenName)} and ${part(t.fatherName)} and ${part(t.familyName)}`,
    ),
  ],
);

export const patientConsent = pgTable(
  'patient_consent',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    accountId: uuid('account_id')
      .notNull()
      .references(() => patientAccount.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    at: at('at').notNull(),
  },
  (t) => [
    uniqueIndex('patient_consent_account_id_version_key').on(t.accountId, t.version),
    check('patient_consent_version_check', sql`${t.version} >= 1`),
  ],
);

export const bookingHold = pgTable(
  'booking_hold',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    deviceHmac: text('device_hmac').notNull(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => tenant.id),
    memberId: uuid('member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    typeId: uuid('type_id').notNull(),
    /** The time held; of a number, its expected time when it was held. */
    startsAt: at('starts_at').notNull(),
    /** The end with the type's buffer; of a number, the shift's end. */
    busyUntil: at('busy_until').notNull(),
    /** The shift occurrence of a number: its date, its start in minutes and the number expected. */
    queueDate: date('queue_date', { mode: 'string' }),
    queueShiftStart: integer('queue_shift_start'),
    queueNumber: integer('queue_number'),
    /** The day it counts in, on the branch's clock. */
    day: date('day', { mode: 'string' }).notNull(),
    heldAt: at('held_at').notNull(),
    until: at('until').notNull(),
    /** Its device has proven a phone: it no longer counts in the cap of holds nobody stands behind. */
    proven: boolean('proven').notNull().default(false),
    /** Who asked, whatever device it says it is: a keyed hash of the account, else of the network. */
    askerHmac: text('asker_hmac'),
    /** Left, replaced by another or used by a booking. */
    releasedAt: at('released_at'),
    /** The booking it became. */
    usedBy: uuid('used_by'),
  },
  (t) => [
    index('booking_hold_device_hmac_idx').on(t.deviceHmac),
    index('booking_hold_clinic_id_member_id_until_idx').on(t.clinicId, t.memberId, t.until),
    index('booking_hold_until_idx').on(t.until),
    check('booking_hold_device_check', sql`${t.deviceHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
    check('booking_hold_asker_check', sql`${t.askerHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
    check(
      'booking_hold_times_check',
      sql`${t.busyUntil} > ${t.startsAt} and ${t.until} > ${t.heldAt}
        and ${t.until} <= ${t.heldAt} + interval '15 minutes'
        and (${t.usedBy} is null or ${t.releasedAt} is not null)`,
    ),
    check(
      'booking_hold_queue_check',
      sql`num_nulls(${t.queueDate}, ${t.queueShiftStart}, ${t.queueNumber}) in (0, 3)
        and (${t.queueShiftStart} is null or ${t.queueShiftStart} between 0 and 1439)
        and (${t.queueNumber} is null or ${t.queueNumber} >= 1)`,
    ),
  ],
);
