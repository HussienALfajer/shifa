// Realtime outbox (spec A-05 criteria 19, 20; slice A-05-05; ADR-0015). A change writes one row
// in its own transaction (a rolled-back change leaves none); the relay publishes it to Centrifugo
// after commit and deletes it. A payload holds ids, numbers and kinds only (the strict
// `RealtimeSignal` of @shifa/contracts), never a name, phone or file number.
// * realtime_outbox: shifa_app inserts and reads its own clinic's rows (tenant policy); it never
//   updates or deletes one. The relay claims due rows across clinics only through the SECURITY
//   DEFINER functions owned by the no-login role shifa_realtime (RELAY_FUNCTIONS in the
//   classification), which alone has a policy beyond the tenant's.
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';

export const realtimeOutbox = pgTable(
  'realtime_outbox',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    /**
     * Time-ordered (PostgreSQL 18 `uuidv7()`, monotonic within a connection): the relay publishes
     * in id order. No sequence (A-01a criterion 1: a counter would show other clinics' writes).
     */
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /**
     * `queue:<tenant>:<branch>`, `screen:<tenant>:<screen>`, `clinical:<tenant>:<visit>` (A-07-02),
     * `member:<tenant>:<member>` (A-09-02), `turn:<tenant>:<queue>` for patients (A-11b-04).
     */
    channel: text('channel').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'realtime_outbox_pkey', columns: [t.tenantId, t.id] }),
    index('realtime_outbox_tenant_id_next_attempt_at_idx').on(t.tenantId, t.nextAttemptAt),
    check(
      'realtime_outbox_channel_check',
      sql`${t.channel} ~ '^(queue|clinical|screen|member|turn):[0-9a-f-]{36}:[0-9a-f-]{36}$' and split_part(${t.channel}, ':', 2) = ${t.tenantId}::text`,
    ),
    check('realtime_outbox_payload_check', sql`jsonb_typeof(${t.payload}) = 'object'`),
    check('realtime_outbox_attempts_check', sql`${t.attempts} >= 0`),
  ],
);
