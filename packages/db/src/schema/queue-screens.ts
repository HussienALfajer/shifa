// Waiting-room screens and their pairing (spec A-05 criteria 17, 19, 29, 30, 37, 45; slice
// A-05-06). No name, phone or note of a patient anywhere: names of screens, ids, hashes and times.
// * queue_screen (tenant): a screen of a branch, what it shows (doctors or rooms, in order), the
//   SHA-256 of its device token's secret (null until paired), its wrong-code window, when its TV
//   was last seen (and whether over a socket) and when it was revoked (it then leaves the list;
//   never deleted). Tenant_id leads every key and index; ENABLE + FORCE RLS with the tenant
//   policy (custom migration); an isolation case.
// * screen_pairing (system): the codes TVs ask for before any clinic is known. HMACs of the code
//   and the IP, the SHA-256 of the poll token, the device kind, times, and once paired the device
//   token sealed (AES-256-GCM under a server key): no clinic or screen id. Reached by shifa_auth
//   alone, as auth_throttle; rows deleted an hour after they expire.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, SHA256_HEX_CHECK, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch } from './tenancy.ts';

/** A column per doctor, or per room. */
export const SCREEN_SHOW_BY = ['doctor', 'room'] as const;
/** The device kind, from the TV's user agent. */
export const SCREEN_DEVICE_KINDS = ['android_tv', 'fully_kiosk', 'browser', 'other'] as const;

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');
const at = (name: string) => timestamp(name, { withTimezone: true });

export const queueScreen = pgTable(
  'queue_screen',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().defaultRandom(),
    branchId: uuid('branch_id').notNull(),
    name: text('name').notNull(),
    showBy: text('show_by').$type<(typeof SCREEN_SHOW_BY)[number]>().notNull(),
    /** The doctors shown (memberships), in order; empty with `show_by` room. */
    memberIds: uuid('member_ids').array().notNull().default(sql`'{}'::uuid[]`),
    /** The rooms shown, in order; empty with `show_by` doctor. */
    roomIds: uuid('room_ids').array().notNull().default(sql`'{}'::uuid[]`),
    /** SHA-256 (hex) of the device token's secret; null until paired. */
    tokenHash: text('token_hash'),
    deviceKind: text('device_kind').$type<(typeof SCREEN_DEVICE_KINDS)[number]>(),
    pairedAt: at('paired_at'),
    /** Wrong codes entered for this screen since `pair_window_start` (10 minutes). */
    pairFailures: integer('pair_failures').notNull().default(0),
    pairWindowStart: at('pair_window_start'),
    lastSeenAt: at('last_seen_at'),
    /** Whether the last read came from a TV holding a socket. */
    lastSeenLive: boolean('last_seen_live').notNull().default(false),
    revokedAt: at('revoked_at'),
    /** The user who added it (audit actor; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_screen_pkey', columns: [t.tenantId, t.id] }),
    index('queue_screen_tenant_id_branch_id_idx').on(t.tenantId, t.branchId),
    uniqueIndex('queue_screen_branch_name_key')
      .on(t.tenantId, t.branchId, sql`lower(${t.name})`)
      .where(sql`${t.revokedAt} is null`),
    foreignKey({
      name: 'queue_screen_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check('queue_screen_show_by_check', sql`${t.showBy} in (${sql.raw(keys(SCREEN_SHOW_BY))})`),
    check(
      'queue_screen_items_check',
      sql`case ${t.showBy} when 'doctor'
        then cardinality(${t.memberIds}) between 1 and 8 and cardinality(${t.roomIds}) = 0
        else cardinality(${t.roomIds}) between 1 and 8 and cardinality(${t.memberIds}) = 0 end`,
    ),
    check(
      'queue_screen_device_kind_check',
      sql`${t.deviceKind} is null or ${t.deviceKind} in (${sql.raw(keys(SCREEN_DEVICE_KINDS))})`,
    ),
    check(
      'queue_screen_token_hash_check',
      sql`${t.tokenHash} is null or ${t.tokenHash} ~ ${sql.raw(SHA256_HEX_CHECK)}`,
    ),
    check('queue_screen_paired_check', sql`(${t.tokenHash} is null) = (${t.pairedAt} is null)`),
    check('queue_screen_pair_failures_check', sql`${t.pairFailures} >= 0`),
    check('queue_screen_name_check', sql`char_length(${t.name}) between 1 and 40`),
  ],
);

export const screenPairing = pgTable(
  'screen_pairing',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** HMAC-SHA-256 (hex) of the 6-digit code under a server key. */
    codeHmac: text('code_hmac').notNull(),
    /** SHA-256 (hex) of the TV's poll token. */
    pollHash: text('poll_hash').notNull(),
    /** HMAC-SHA-256 (hex) of the IP that asked (IPv6 by its /64), for the rate limit. */
    ipHmac: text('ip_hmac').notNull(),
    deviceKind: text('device_kind').$type<(typeof SCREEN_DEVICE_KINDS)[number]>().notNull(),
    expiresAt: at('expires_at').notNull(),
    pairedAt: at('paired_at'),
    /** The device token sealed for its TV (base64url), wiped once polled. */
    sealed: text('sealed'),
    /** The first poll after pairing took the token. */
    deliveredAt: at('delivered_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('screen_pairing_code_hmac_key').on(t.codeHmac),
    uniqueIndex('screen_pairing_poll_hash_key').on(t.pollHash),
    index('screen_pairing_ip_hmac_created_at_idx').on(t.ipHmac, t.createdAt),
    index('screen_pairing_expires_at_idx').on(t.expiresAt),
    check('screen_pairing_code_hmac_check', sql`${t.codeHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
    check('screen_pairing_poll_hash_check', sql`${t.pollHash} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
    check('screen_pairing_ip_hmac_check', sql`${t.ipHmac} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
    check(
      'screen_pairing_device_kind_check',
      sql`${t.deviceKind} in (${sql.raw(keys(SCREEN_DEVICE_KINDS))})`,
    ),
    check(
      'screen_pairing_sealed_check',
      sql`${t.sealed} is null or (${t.pairedAt} is not null and ${t.deliveredAt} is null)`,
    ),
  ],
);
