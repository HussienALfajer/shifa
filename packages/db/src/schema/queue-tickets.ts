// Tickets' public links (spec A-05 criteria 14–16, 40, 46; SCH-28; slice A-05-07). No name, phone
// or note of a patient: ids, hashes and times.
// * queue_ticket_token (tenant): a ticket's QR token, stored only as its SHA-256. The `server`
//   token is derived by the API (HMAC of clinic · appointment · local date under a server key), so
//   a reprint prints the same link and no token lies at rest; a `provisional` token is one the
//   reception device minted offline, registered at sync (A-05-09). `id` is the first 128 bits of
//   the hash (a surrogate key: the public read finds the row by it across clinics, through the
//   SECURITY DEFINER function queue_ticket_lookup() owned by the NOLOGIN role shifa_ticket);
//   `token_hash` holds the whole hash, compared too. `expires_at` is the end of the branch's day;
//   rows are deleted two days after it (on mint, per clinic). ENABLE + FORCE RLS with the tenant
//   policy (custom migration); an isolation case.
import { sql } from 'drizzle-orm';
import { check, foreignKey, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { appointment } from './appointments.ts';
import { createdAt, SHA256_HEX_CHECK } from './columns.ts';
import { tenant } from './platform.ts';
import { queueOccurrence } from './queue.ts';

/** `server`: derived by the API; `provisional`: minted by the device offline (A-05-09). */
export const TICKET_TOKEN_ORIGINS = ['server', 'provisional'] as const;

const keys = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ');

export const queueTicketToken = pgTable(
  'queue_ticket_token',
  {
    /** The first 32 hex digits of `token_hash` as a UUID (the public lookup's key). */
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    appointmentId: uuid('appointment_id').notNull(),
    /** The occurrence the ticket was printed in (`queue_occurrence.id`). */
    queueId: uuid('queue_id').notNull(),
    /** SHA-256 (hex) of the token. */
    tokenHash: text('token_hash').notNull(),
    origin: text('origin').$type<(typeof TICKET_TOKEN_ORIGINS)[number]>().notNull(),
    /** The end of the branch's day (its next local midnight). */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: 'queue_ticket_token_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'queue_ticket_token_occurrence_fk',
      columns: [t.tenantId, t.queueId],
      foreignColumns: [queueOccurrence.tenantId, queueOccurrence.id],
    }),
    index('queue_ticket_token_tenant_id_appointment_id_idx').on(t.tenantId, t.appointmentId),
    index('queue_ticket_token_tenant_id_expires_at_idx').on(t.tenantId, t.expiresAt),
    check('queue_ticket_token_hash_check', sql`${t.tokenHash} ~ ${sql.raw(SHA256_HEX_CHECK)}`),
    check('queue_ticket_token_id_check', sql`${t.id} = substr(${t.tokenHash}, 1, 32)::uuid`),
    check(
      'queue_ticket_token_origin_check',
      sql`${t.origin} in (${sql.raw(keys(TICKET_TOKEN_ORIGINS))})`,
    ),
  ],
);
