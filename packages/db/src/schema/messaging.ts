// A clinic's WhatsApp (spec A-09 criteria 13–19, 31, 32, 48, 49; slice A-09-02; ADR-0036, ADR-0060).
// Tenant tables (FORCE RLS, isolation cases):
// * whatsapp_session: one row per clinic, all branches together: the linked number and how its
//   session stands. The session's name at the gateway is made from the clinic's id, so a webhook
//   finds its clinic without a lookup across clinics.
// * whatsapp_risk_acceptance: who accepted which version of the risk text, and when. Append-only.
// * whatsapp_opt_in: a phone that wrote to the clinic's number (criterion 15), tied to the number it
//   wrote to: another linked number starts without opt-ins. Only the time of its last message is
//   kept (criterion 18), never a text.
// * verified_phone: a phone whose holder reception saw (criterion 44): it serves every chart on it.
// * whatsapp_test: the owner's trial message to their own phone (criterion 48).
// * whatsapp_seen: webhook events already handled (hashes, pruned after the replay window).
// * messaging_daily: a clinic's counters per day, read by the super admin (criterion 31).
// * messaging_stop: the super admin's stop of a clinic's sending; the clinic only reads it.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, E164_CHECK, SHA256_HEX_CHECK, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const oneOf = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

/** What the gateway last said about a linked number's session. */
export const WHATSAPP_STATUSES = [
  'not_linked',
  'scanning',
  'linking',
  'linked',
  'unlinked_by_phone',
] as const;
export type WhatsAppStatus = (typeof WHATSAPP_STATUSES)[number];

/** Why sending is paused: 463, 475, or a warning on the account (capping, reach-out lock). */
export const WHATSAPP_CAUSES = ['restricted', 'capped', 'warned'] as const;
export type WhatsAppCause = (typeof WHATSAPP_CAUSES)[number];

export const whatsappSession = pgTable(
  'whatsapp_session',
  {
    tenantId: tenantId().primaryKey(),
    /** The linked number; kept when the phone unlinks, cleared when the owner does. */
    numberE164: text('number_e164'),
    status: text('status').$type<WhatsAppStatus>().notNull().default('not_linked'),
    /** The time the gateway gave the last status: an older event changes nothing. */
    statusAt: at('status_at').notNull().defaultNow(),
    /** Started, or started again, at this time: a QR nobody scans stops after 5 minutes. */
    scanStartedAt: at('scan_started_at'),
    linkedAt: at('linked_at'),
    linkedBy: uuid('linked_by'),
    /** The last proof that the phone is online: a delivery or read tick, or an inbound message. */
    lastSeenAt: at('last_seen_at'),
    /** Null while the gateway answers. */
    gatewayDownAt: at('gateway_down_at'),
    /** Sending waits until then, and after it for the owner's confirmation. */
    pausedUntil: at('paused_until'),
    needsResume: boolean('needs_resume').notNull().default(false),
    cause: text('cause').$type<WhatsAppCause>(),
    causeAt: at('cause_at'),
    /** The last warning seen: a standing one does not pause again after the owner resumed. */
    warning: text('warning'),
    checkedAt: at('checked_at'),
    /** The gap after the last message (ADR-0036): the next one waits until then. */
    nextSendAt: at('next_send_at'),
    /** Given up here while the gateway may still hold the session: the health check removes it. */
    removalOwed: boolean('removal_owed').notNull().default(false),
    version: integer('version').notNull().default(1),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('whatsapp_session_number_check', sql`${t.numberE164} ~ ${sql.raw(E164_CHECK)}`),
    check('whatsapp_session_status_check', sql`${t.status} in (${oneOf(WHATSAPP_STATUSES)})`),
    check('whatsapp_session_cause_check', sql`${t.cause} in (${oneOf(WHATSAPP_CAUSES)})`),
    check(
      'whatsapp_session_linked_check',
      sql`${t.status} <> 'linked' or (${t.numberE164} is not null and ${t.linkedAt} is not null)`,
    ),
    check(
      'whatsapp_session_pause_check',
      sql`${t.needsResume} = (${t.pausedUntil} is not null) and (not ${t.needsResume} or (${t.cause} is not null and ${t.causeAt} is not null))`,
    ),
    check('whatsapp_session_warning_check', sql`${t.warning} ~ '^[a-z0-9_]{1,64}$'`),
    check('whatsapp_session_version_check', sql`${t.version} > 0`),
  ],
);

export const whatsappRiskAcceptance = pgTable(
  'whatsapp_risk_acceptance',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    /** The version of the risk text the owner read. */
    riskVersion: integer('risk_version').notNull(),
    acceptedBy: uuid('accepted_by').notNull(),
    /** The owner's command: a repeated one is one acceptance. */
    commandId: uuid('command_id').notNull(),
    acceptedAt: at('accepted_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'whatsapp_risk_acceptance_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('whatsapp_risk_acceptance_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    check('whatsapp_risk_acceptance_version_check', sql`${t.riskVersion} > 0`),
  ],
);

export const OPT_IN_STATES = ['on', 'stopped'] as const;
export type OptInState = (typeof OPT_IN_STATES)[number];

export const whatsappOptIn = pgTable(
  'whatsapp_opt_in',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    /** The clinic's number the phone wrote to. */
    numberE164: text('number_e164').notNull(),
    phoneE164: text('phone_e164').notNull(),
    state: text('state').$type<OptInState>().notNull(),
    /** When the phone last turned messages on, or stopped them (the message's own time). */
    stateAt: at('state_at').notNull(),
    /** The latest «اشتراك» and «إيقاف»: the state follows from them in whatever order they arrive. */
    askedOnAt: at('asked_on_at'),
    askedOffAt: at('asked_off_at'),
    firstAt: at('first_at').notNull(),
    lastInboundAt: at('last_inbound_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'whatsapp_opt_in_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('whatsapp_opt_in_tenant_id_number_e164_phone_e164_key').on(
      t.tenantId,
      t.numberE164,
      t.phoneE164,
    ),
    index('whatsapp_opt_in_tenant_id_state_state_at_idx').on(t.tenantId, t.state, t.stateAt),
    check('whatsapp_opt_in_number_check', sql`${t.numberE164} ~ ${sql.raw(E164_CHECK)}`),
    check('whatsapp_opt_in_phone_check', sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)}`),
    check('whatsapp_opt_in_state_check', sql`${t.state} in (${oneOf(OPT_IN_STATES)})`),
  ],
);

export const verifiedPhone = pgTable(
  'verified_phone',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    phoneE164: text('phone_e164').notNull(),
    /** The last time reception saw the person with this phone (criteria 28, 44). */
    verifiedAt: at('verified_at').notNull(),
    verifiedBy: uuid('verified_by').notNull(),
    /** The claim confirmed: the same confirmation again changes nothing. */
    claimId: uuid('claim_id').notNull(),
  },
  (t) => [
    primaryKey({ name: 'verified_phone_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('verified_phone_tenant_id_phone_e164_key').on(t.tenantId, t.phoneE164),
    check('verified_phone_phone_check', sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)}`),
  ],
);

export const WHATSAPP_TEST_STATES = [
  'waiting_opt_in',
  'sending',
  'sent',
  'delivered',
  'failed',
] as const;
export type WhatsAppTestState = (typeof WHATSAPP_TEST_STATES)[number];

export const whatsappTest = pgTable(
  'whatsapp_test',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    commandId: uuid('command_id').notNull(),
    /** The owner who tries it: only their own account's phone answers it. */
    userId: uuid('user_id').notNull(),
    phoneE164: text('phone_e164').notNull(),
    state: text('state').$type<WhatsAppTestState>().notNull().default('waiting_opt_in'),
    /** The part of the message id that its ticks share with it. */
    messageKey: text('message_key'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'whatsapp_test_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('whatsapp_test_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    index('whatsapp_test_tenant_id_message_key_idx').on(t.tenantId, t.messageKey),
    check('whatsapp_test_phone_check', sql`${t.phoneE164} ~ ${sql.raw(E164_CHECK)}`),
    check('whatsapp_test_state_check', sql`${t.state} in (${oneOf(WHATSAPP_TEST_STATES)})`),
    check('whatsapp_test_message_key_check', sql`${t.messageKey} ~ '^[0-9A-Za-z]{1,128}$'`),
  ],
);

export const whatsappSeen = pgTable(
  'whatsapp_seen',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    /** SHA-256 (hex) of the event's own identity. */
    eventHash: text('event_hash').notNull(),
    seenAt: at('seen_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'whatsapp_seen_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('whatsapp_seen_tenant_id_event_hash_key').on(t.tenantId, t.eventHash),
    index('whatsapp_seen_tenant_id_seen_at_idx').on(t.tenantId, t.seenAt),
    check('whatsapp_seen_event_hash_check', sql`${t.eventHash} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
  ],
);

export const messagingDaily = pgTable(
  'messaging_daily',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    /** The day in Damascus. */
    day: date('day', { mode: 'string' }).notNull(),
    sent: integer('sent').notNull().default(0),
    failed: integer('failed').notNull().default(0),
    /** WhatsApp's warnings (463, 475, capping, reach-out lock). */
    warnings: integer('warnings').notNull().default(0),
    /** Messages from people whose number WhatsApp hides (criterion 27). */
    hidden: integer('hidden').notNull().default(0),
  },
  (t) => [
    primaryKey({ name: 'messaging_daily_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('messaging_daily_tenant_id_day_key').on(t.tenantId, t.day),
    check(
      'messaging_daily_counts_check',
      sql`${t.sent} >= 0 and ${t.failed} >= 0 and ${t.warnings} >= 0 and ${t.hidden} >= 0`,
    ),
  ],
);

export const messagingStop = pgTable(
  'messaging_stop',
  {
    tenantId: tenantId().primaryKey(),
    stopped: boolean('stopped').notNull(),
    /** The super admin's words to the owner; null once allowed again. */
    reason: text('reason'),
    changedAt: at('changed_at').notNull().defaultNow(),
    commandId: uuid('command_id').notNull(),
    version: integer('version').notNull().default(1),
  },
  (t) => [
    check(
      'messaging_stop_reason_check',
      sql`(not ${t.stopped} or ${t.reason} is not null) and char_length(${t.reason}) between 3 and 500`,
    ),
    check('messaging_stop_version_check', sql`${t.version} > 0`),
  ],
);
