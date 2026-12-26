// The patient app's side of an account (spec A-11b criteria 2, 6, 27, 28, 38, 51, 74; ADR-0063; slice
// A-11b-04). Global tables without clinic data, ENABLE + FORCE RLS with policies of their own (custom
// migration); each goes with its account, person, session or proof.
// * patient_device: the phone of an app's session, by that session's id: its model, what it allows,
//   and the address push goes to. The token is a secret: never in an answer, a log or an audit row.
// * patient_account_proof: what a proof of a phone is for once somebody is signed in, or deletes an
//   account on the web: a new number, or the deletion.
// * patient_identity_claim: a code reception answers with the name and birth year of an identity
//   paper (criterion 74). It says which way is asked for, never to the member.
// * patient_consent_code: six digits an adult reads to a relative (criterion 38), as a keyed hash.
// * patient_try: attempts counted in the last hour, of a consent code or a check-in code.
// * patient_health: what somebody says of a person's health (criterion 27). Personal and medical:
//   never in audit data, logs, errors or signals.
// * patient_inbox: every message to the account, twelve months (criterion 28).
// * patient_favourite: a doctor kept, with the name to say when the page is gone.
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, E164_CHECK, SHA256_HEX_CHECK, updatedAt } from './columns.ts';
import { phoneProof } from './messaging-platform.ts';
import { patientAccount, patientPerson, patientSession } from './patient-accounts.ts';
import { tenant } from './platform.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const accountId = () =>
  uuid('account_id')
    .notNull()
    .references(() => patientAccount.id, { onDelete: 'cascade' });
const short = (column: AnyPgColumn, max: number) =>
  sql`(${column} is null or char_length(${column}) between 1 and ${sql.raw(String(max))})`;

export const DEVICE_PERMISSIONS = ['granted', 'denied', 'not_asked'] as const;
export const DEVICE_CHANNELS = ['high', 'default', 'low', 'none'] as const;
export const DEVICE_BATTERIES = ['free', 'restricted', 'unknown'] as const;

export const patientDevice = pgTable(
  'patient_device',
  {
    /** The session's id: a device is one session of the app. */
    id: uuid('id')
      .primaryKey()
      .references(() => patientSession.id, { onDelete: 'cascade' }),
    accountId: accountId(),
    model: text('model'),
    brand: text('brand'),
    sdk: smallint('sdk'),
    appVersion: text('app_version'),
    pushToken: text('push_token'),
    permission: text('permission')
      .$type<(typeof DEVICE_PERMISSIONS)[number]>()
      .notNull()
      .default('not_asked'),
    channel: text('channel').$type<(typeof DEVICE_CHANNELS)[number]>().notNull().default('high'),
    battery: text('battery')
      .$type<(typeof DEVICE_BATTERIES)[number]>()
      .notNull()
      .default('unknown'),
    /** The silent notification that follows the live turn, and «متى أنطلق؟». */
    liveTurn: boolean('live_turn').notNull().default(true),
    leaveNow: boolean('leave_now').notNull().default(true),
    lastReceiptAt: at('last_receipt_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('patient_device_account_id_idx').on(t.accountId),
    uniqueIndex('patient_device_push_token_key').on(t.pushToken),
    check(
      'patient_device_check',
      sql`${short(t.model, 80)} and ${short(t.brand, 40)} and ${short(t.appVersion, 20)}
        and ${short(t.pushToken, 4096)} and (${t.sdk} is null or ${t.sdk} between 1 and 1000)
        and ${t.permission} in (${words(DEVICE_PERMISSIONS)})
        and ${t.channel} in (${words(DEVICE_CHANNELS)})
        and ${t.battery} in (${words(DEVICE_BATTERIES)})`,
    ),
  ],
);

export const patientAccountProof = pgTable(
  'patient_account_proof',
  {
    proofId: uuid('proof_id')
      .primaryKey()
      .references(() => phoneProof.id, { onDelete: 'cascade' }),
    /**
     * Null on the web, where nobody is signed in: the account is found once the phone is proven, and
     * kept here once its deletion waits (`waits_since`).
     */
    accountId: uuid('account_id').references(() => patientAccount.id, { onDelete: 'cascade' }),
    phoneE164: text('phone_e164').notNull(),
    /** The reception's code for this number, where no message arrives (phone_claim). */
    claimId: uuid('claim_id'),
    /** The birth year was right, or a paper agreed: the web page may go on to the deletion. */
    identifiedAt: at('identified_at'),
    /** Reception alone confirmed the number (ADR-0069): the deletion on the web waits its day since. */
    waitsSince: at('waits_since'),
    doneAt: at('done_at'),
    commandId: uuid('command_id'),
  },
  (t) => [
    index('patient_account_proof_account_id_idx').on(t.accountId),
    check(
      'patient_account_proof_waits_check',
      sql`${t.waitsSince} is null or ${t.accountId} is not null`,
    ),
    check(
      'patient_account_proof_check',
      sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)} and (${t.doneAt} is null) = (${t.commandId} is null)`,
    ),
  ],
);

export const IDENTITY_CLAIM_PURPOSES = ['sign_in', 'recovery', 'web_deletion'] as const;
export type IdentityClaimPurpose = (typeof IDENTITY_CLAIM_PURPOSES)[number];
export const IDENTITY_CLAIM_STATES = ['waiting', 'agreed', 'stopped', 'used'] as const;
export type IdentityClaimState = (typeof IDENTITY_CLAIM_STATES)[number];
/** Names and years that do not agree before a claim stops until the next day. */
export const IDENTITY_MISSES = 3;

export const patientIdentityClaim = pgTable(
  'patient_identity_claim',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    purpose: text('purpose').$type<IdentityClaimPurpose>().notNull(),
    codeHmac: text('code_hmac').notNull(),
    /** The proof a sign-in or a deletion on the web goes on from. */
    proofId: uuid('proof_id').references(() => phoneProof.id, { onDelete: 'cascade' }),
    /** The empty account that asks for an older one. */
    requesterId: uuid('requester_id').references(() => patientAccount.id, { onDelete: 'cascade' }),
    /** The keyed hash of the number the wanted account has or had: misses are counted by it. */
    subjectKey: text('subject_key').notNull(),
    /** The accounts that number opens or opened, when it was asked: only these are compared. */
    candidates: uuid('candidates').array().notNull().default(sql`'{}'::uuid[]`),
    /** The account that agreed with the paper. */
    subjectId: uuid('subject_id').references(() => patientAccount.id, { onDelete: 'cascade' }),
    state: text('state').$type<IdentityClaimState>().notNull().default('waiting'),
    misses: integer('misses').notNull().default(0),
    /** The reception's last command: repeating it answers the same. */
    commandId: uuid('command_id'),
    decidedIn: uuid('decided_in'),
    decidedBy: uuid('decided_by'),
    decidedAt: at('decided_at'),
    expiresAt: at('expires_at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('patient_identity_claim_code_hmac_key').on(t.codeHmac),
    index('patient_identity_claim_subject_key_created_at_idx').on(t.subjectKey, t.createdAt),
    index('patient_identity_claim_proof_id_idx').on(t.proofId),
    index('patient_identity_claim_requester_id_idx').on(t.requesterId),
    index('patient_identity_claim_subject_id_idx').on(t.subjectId),
    check(
      'patient_identity_claim_check',
      sql`${t.purpose} in (${words(IDENTITY_CLAIM_PURPOSES)}) and ${t.state} in (${words(IDENTITY_CLAIM_STATES)})
        and ${t.codeHmac} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.subjectKey} ~ ${sql.raw(SHA256_HEX_CHECK)}
        and ${t.misses} between 0 and ${sql.raw(String(IDENTITY_MISSES))}
        and (${t.purpose} = 'recovery') = (${t.requesterId} is not null)
        and (${t.purpose} = 'recovery') = (${t.proofId} is null)
        and (${t.state} in ('agreed', 'used')) = (${t.subjectId} is not null)`,
    ),
  ],
);

export const patientConsentCode = pgTable(
  'patient_consent_code',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    /** The adult whose file it opens. */
    accountId: accountId(),
    codeHmac: text('code_hmac').notNull(),
    commandId: uuid('command_id').notNull(),
    expiresAt: at('expires_at').notNull(),
    /** Ended by its giver, or by a newer one. */
    endedAt: at('ended_at'),
    usedAt: at('used_at'),
    /** Who typed it, for whom, and with which command: the same one again answers the same. */
    usedBy: uuid('used_by').references(() => patientAccount.id, { onDelete: 'cascade' }),
    usedFor: uuid('used_for'),
    usedCommandId: uuid('used_command_id'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('patient_consent_code_account_id_open_key')
      .on(t.accountId)
      .where(sql`${t.endedAt} is null and ${t.usedAt} is null`),
    uniqueIndex('patient_consent_code_code_hmac_open_key')
      .on(t.codeHmac)
      .where(sql`${t.endedAt} is null and ${t.usedAt} is null`),
    index('patient_consent_code_used_by_idx').on(t.usedBy),
    index('patient_consent_code_expires_at_idx').on(t.expiresAt),
    check(
      'patient_consent_code_check',
      sql`${t.codeHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}
        and num_nulls(${t.usedAt}, ${t.usedBy}, ${t.usedFor}, ${t.usedCommandId}) in (0, 4)
        and ${t.expiresAt} > ${t.createdAt}`,
    ),
  ],
);

export const PATIENT_TRY_KINDS = ['consent_code', 'check_in'] as const;
export type PatientTryKind = (typeof PATIENT_TRY_KINDS)[number];

export const patientTry = pgTable(
  'patient_try',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    accountId: accountId(),
    kind: text('kind').$type<PatientTryKind>().notNull(),
    at: at('at').notNull(),
  },
  (t) => [
    index('patient_try_account_id_kind_at_idx').on(t.accountId, t.kind, t.at),
    check('patient_try_check', sql`${t.kind} in (${words(PATIENT_TRY_KINDS)})`),
  ],
);

/** Of one question: a list, «لا يوجد», «لا أعرف», or null while nobody answered it. */
export type HealthAnswer = { says: 'none' | 'unknown' } | { says: 'items'; items: string[] };
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const;
export type BloodGroupName = (typeof BLOOD_GROUPS)[number];
const answer = (column: AnyPgColumn) =>
  sql`(${column} is null or (jsonb_typeof(${column}) = 'object' and octet_length(${column}::text) <= 8000))`;

export const patientHealth = pgTable(
  'patient_health',
  {
    personId: uuid('person_id')
      .primaryKey()
      .references(() => patientPerson.id, { onDelete: 'cascade' }),
    accountId: accountId(),
    allergies: jsonb('allergies').$type<HealthAnswer>(),
    chronic: jsonb('chronic').$type<HealthAnswer>(),
    medicines: jsonb('medicines').$type<HealthAnswer>(),
    blood: text('blood').$type<BloodGroupName>(),
    version: integer('version').notNull().default(1),
    commandId: uuid('command_id').notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('patient_health_account_id_idx').on(t.accountId),
    check(
      'patient_health_check',
      sql`${answer(t.allergies)} and ${answer(t.chronic)} and ${answer(t.medicines)}
        and (${t.blood} is null or ${t.blood} in (${words(BLOOD_GROUPS)})) and ${t.version} >= 1`,
    ),
  ],
);

/** What a line speaks of: times and numbers, never a kind of paper, a specialty or a text. */
export interface InboxSubject {
  startsAt?: string;
  number?: number;
  ahead?: number;
  expectedAt?: string;
  delayMinutes?: number;
  /** Where to go, of a call: a room, or the doctor's name. */
  destination?: string;
}

export const patientInbox = pgTable(
  'patient_inbox',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    accountId: accountId(),
    /** The clinic's message or news it came from: delivered again, it is one line. */
    sourceId: uuid('source_id').notNull(),
    event: text('event').notNull(),
    /** No foreign key: a line outlives a person who was removed. */
    personId: uuid('person_id'),
    clinicId: uuid('clinic_id').references(() => tenant.id),
    clinicName: text('clinic_name'),
    subject: jsonb('subject').$type<InboxSubject>(),
    /** What it opens: an appointment or a paper, by id. */
    target: jsonb('target').$type<{ kind: string; id: string }>(),
    /** The clinic's WhatsApp carried it too. */
    whatsapp: boolean('whatsapp').notNull().default(false),
    at: at('at').notNull(),
    readAt: at('read_at'),
  },
  (t) => [
    unique('patient_inbox_account_id_source_id_key').on(t.accountId, t.sourceId),
    index('patient_inbox_account_id_at_idx').on(t.accountId, t.at),
    check(
      'patient_inbox_check',
      sql`${t.event} ~ '^[a-z_]{1,40}$' and ${short(t.clinicName, 200)}
        and (${t.subject} is null or octet_length(${t.subject}::text) <= 1024)
        and (${t.target} is null or octet_length(${t.target}::text) <= 256)`,
    ),
  ],
);

export const patientFavourite = pgTable(
  'patient_favourite',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    accountId: accountId(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => tenant.id),
    memberId: uuid('member_id').notNull(),
    /** The name on the public page when it was kept. */
    doctorName: text('doctor_name').notNull(),
    clinicName: text('clinic_name').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique('patient_favourite_account_id_clinic_id_member_id_key').on(
      t.accountId,
      t.clinicId,
      t.memberId,
    ),
    check(
      'patient_favourite_check',
      sql`char_length(${t.doctorName}) between 1 and 200 and char_length(${t.clinicName}) between 1 and 200`,
    ),
  ],
);
