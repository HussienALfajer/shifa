// The platform's WhatsApp number and the proof that a person owns a phone (spec A-09 criteria 24–31,
// 46; slice A-09-02; ADR-0036). No clinic data, no tenant_id:
// * platform_whatsapp: one row, none until first linked or stopped. The super admin links, unlinks and stops all sending
//   (shifa_platform); what the gateway says of the session comes on the auth path; shifa_app reads
//   only whether all sending is stopped.
// * phone_proof: a phone being proven by a device (criterion 24). Behind the auth role alone. The
//   code, the device, the number and the address are stored as keyed hashes; rows go 24 hours after
//   they expire.
// * phone_claim: a claim a person's phone shows at reception (criterion 28). Behind the auth role
//   alone; it holds the number, which reception reads to check the person, and goes the same way.
// * platform_inbound: messages the platform's number received, as keyed hashes only: each is handled
//   once and answered at most once; also the limit per sender. Kept one day.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, E164_CHECK, SHA256_HEX_CHECK, updatedAt } from './columns.ts';
import { user } from './identity.ts';
import { WHATSAPP_STATUSES, type WhatsAppStatus } from './messaging.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const oneOf = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

/** The id of platform_whatsapp's one row. */
export const PLATFORM_WHATSAPP_ID = '00000000-0000-4000-8000-000000000001';

export const platformWhatsapp = pgTable(
  'platform_whatsapp',
  {
    /** Always the same: there is one platform number. */
    id: uuid('id').primaryKey().default(PLATFORM_WHATSAPP_ID),
    numberE164: text('number_e164'),
    status: text('status').$type<WhatsAppStatus>().notNull().default('not_linked'),
    statusAt: at('status_at').notNull().defaultNow(),
    scanStartedAt: at('scan_started_at'),
    linkedAt: at('linked_at'),
    lastSeenAt: at('last_seen_at'),
    gatewayDownAt: at('gateway_down_at'),
    checkedAt: at('checked_at'),
    /** As whatsapp_session.removal_owed. */
    removalOwed: boolean('removal_owed').notNull().default(false),
    /** All clinics' sending is stopped (criterion 46); phone verification goes on. */
    stoppedAll: boolean('stopped_all').notNull().default(false),
    /** The reason of the last stop or start. */
    stopReason: text('stop_reason'),
    stopChangedAt: at('stop_changed_at'),
    stopCommandId: uuid('stop_command_id'),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('platform_whatsapp_id_check', sql`${t.id} = ${sql.raw(`'${PLATFORM_WHATSAPP_ID}'`)}`),
    check('platform_whatsapp_number_check', sql`${t.numberE164} ~ ${sql.raw(E164_CHECK)}`),
    check('platform_whatsapp_status_check', sql`${t.status} in (${oneOf(WHATSAPP_STATUSES)})`),
    check(
      'platform_whatsapp_reason_check',
      sql`(not ${t.stoppedAll} or ${t.stopReason} is not null) and char_length(${t.stopReason}) between 3 and 500`,
    ),
  ],
);

export const PROOF_PURPOSES = [
  'patient_sign_in',
  'staff_phone',
  'staff_password',
  // A-11b-04: another number for the account, its deletion in the app, and on the web
  'patient_phone',
  'patient_deletion',
  'web_deletion',
  // B-02-11: the account's own number, for a session that a reception's word opened (ADR-0069)
  'patient_session',
] as const;
export type ProofPurpose = (typeof PROOF_PURPOSES)[number];
export const PROOF_STATES = ['waiting', 'hidden_number', 'wrong_sender', 'verified'] as const;
export type ProofState = (typeof PROOF_STATES)[number];

export const phoneProof = pgTable(
  'phone_proof',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    purpose: text('purpose').$type<ProofPurpose>().notNull(),
    state: text('state').$type<ProofState>().notNull().default('waiting'),
    codeHmac: text('code_hmac').notNull(),
    /** Of the secret in the asking device's cookie. */
    deviceHmac: text('device_hmac').notNull(),
    phoneHmac: text('phone_hmac').notNull(),
    ipHmac: text('ip_hmac').notNull(),
    /** The person it is for: their own phone, or the member who may set a password (else null). */
    userId: uuid('user_id').references(() => user.id, { onDelete: 'cascade' }),
    expiresAt: at('expires_at').notNull(),
    verifiedAt: at('verified_at'),
    /** The clinic whose reception confirmed the phone (phone_claim); null: the phone itself wrote. */
    provenIn: uuid('proven_in'),
    /** Its one use (a password set). */
    usedAt: at('used_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('phone_proof_code_hmac_key').on(t.codeHmac),
    index('phone_proof_device_hmac_created_at_idx').on(t.deviceHmac, t.createdAt),
    index('phone_proof_ip_hmac_created_at_idx').on(t.ipHmac, t.createdAt),
    index('phone_proof_user_id_idx').on(t.userId),
    index('phone_proof_expires_at_idx').on(t.expiresAt),
    check('phone_proof_purpose_check', sql`${t.purpose} in (${oneOf(PROOF_PURPOSES)})`),
    check('phone_proof_state_check', sql`${t.state} in (${oneOf(PROOF_STATES)})`),
    check(
      'phone_proof_hashes_check',
      sql`${t.codeHmac} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.deviceHmac} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.phoneHmac} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.ipHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}`,
    ),
    check(
      'phone_proof_verified_check',
      sql`(${t.state} = 'verified') = (${t.verifiedAt} is not null) and (${t.usedAt} is null or ${t.verifiedAt} is not null)`,
    ),
    check('phone_proof_proven_in_check', sql`${t.provenIn} is null or ${t.verifiedAt} is not null`),
  ],
);

export const phoneClaim = pgTable(
  'phone_claim',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    codeHmac: text('code_hmac').notNull(),
    deviceHmac: text('device_hmac').notNull(),
    phoneE164: text('phone_e164').notNull(),
    expiresAt: at('expires_at').notNull(),
    verifiedAt: at('verified_at'),
    /** The reception's command that verified it: repeating it answers the same. */
    commandId: uuid('command_id'),
    /**
     * The clinic and member that saw the person. A patient's proof and session keep the clinic
     * (`proven_in`): they reach that clinic's charts alone, and no account that is there at once.
     */
    verifiedIn: uuid('verified_in'),
    verifiedBy: uuid('verified_by'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('phone_claim_code_hmac_key').on(t.codeHmac),
    index('phone_claim_device_hmac_created_at_idx').on(t.deviceHmac, t.createdAt),
    index('phone_claim_expires_at_idx').on(t.expiresAt),
    check('phone_claim_phone_check', sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)}`),
    check(
      'phone_claim_hashes_check',
      sql`${t.codeHmac} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.deviceHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}`,
    ),
    check(
      'phone_claim_verified_check',
      sql`num_nulls(${t.verifiedAt}, ${t.commandId}, ${t.verifiedIn}, ${t.verifiedBy}) in (0, 4)`,
    ),
  ],
);

export const platformInbound = pgTable(
  'platform_inbound',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** SHA-256 (hex) of the event's own identity. */
    eventHash: text('event_hash').notNull(),
    /** Null for an event that is no message, or a sender whose number is hidden. */
    senderHmac: text('sender_hmac'),
    hidden: boolean('hidden').notNull().default(false),
    receivedAt: at('received_at').notNull().defaultNow(),
    /** Taken before the one reply is sent, so there is never a second. */
    repliedAt: at('replied_at'),
  },
  (t) => [
    uniqueIndex('platform_inbound_event_hash_key').on(t.eventHash),
    index('platform_inbound_sender_hmac_received_at_idx').on(t.senderHmac, t.receivedAt),
    index('platform_inbound_received_at_idx').on(t.receivedAt),
    check(
      'platform_inbound_hashes_check',
      sql`${t.eventHash} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.senderHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}`,
    ),
  ],
);
