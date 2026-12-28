// audit_event (PLT-47, A-01a criterion 14): append-only for every application role (no UPDATE or
// DELETE privilege, plus a statement trigger that refuses even the owner). `tenant_id` null =
// a platform or sign-in event, invisible to shifa_app. Only ids and a small `data` object; never
// phones, tokens, passwords, codes or cookies.
import { sql } from 'drizzle-orm';
import { check, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const auditEvent = pgTable(
  'audit_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Null for platform and pre-tenant (sign-in) events. No foreign key: the log outlives rows. */
    tenantId: uuid('tenant_id'),
    actorId: uuid('actor_id'),
    targetId: uuid('target_id'),
    /** One of the names in src/audit.ts; the database checks the dotted lower-case form. */
    event: text('event').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    requestId: text('request_id'),
    /**
     * Small allowlisted details (ids, enum values; A-03-04: lists of ids, such as the candidate
     * charts registered anyway); at most 1 kB.
     */
    data: jsonb('data')
      .$type<Record<string, string | number | boolean | null | readonly string[]>>()
      .notNull()
      .default({}),
  },
  (t) => [
    index('audit_event_tenant_id_at_idx').on(t.tenantId, t.at),
    // A-03-07 (spec A-03 criteria 18, 19, 25): a chart's openings, newest first (its read log),
    // and a member's own openings (their recently opened charts). Partial: chart reads only. The
    // read log also lists the chart's clinical reads (A-07-02; the target is the chart).
    index('audit_event_tenant_id_target_id_at_chart_viewed_idx')
      .on(t.tenantId, t.targetId, t.at)
      .where(
        sql`${t.event} in ('patient.chart_viewed', 'clinical.visit_viewed', 'clinical.chart_viewed', 'clinical.attachment_opened', 'clinical.document_opened', 'dental.chart_viewed')`,
      ),
    index('audit_event_tenant_id_actor_id_at_chart_viewed_idx')
      .on(t.tenantId, t.actorId, t.at)
      .where(sql`${t.event} = 'patient.chart_viewed'`),
    // A-07-03 (spec A-07 criterion 56): «سجل التغييرات» of the clinical settings, newest first.
    index('audit_event_tenant_id_at_clinical_settings_idx')
      .on(t.tenantId, t.at, t.id)
      .where(sql`${t.event} = 'clinical.settings_changed'`),
    // A-08-02: which fields the saves since a stale one changed.
    index('audit_event_tenant_id_at_print_settings_idx')
      .on(t.tenantId, t.at)
      .where(sql`${t.event} = 'clinic.print_settings_changed'`),
    check('audit_event_event_check', sql`${t.event} ~ '^[a-z][a-z_]*(\\.[a-z][a-z_]*)+$'`),
    check('audit_event_request_id_check', sql`${t.requestId} ~ '^[A-Za-z0-9._:-]{1,64}$'`),
    check(
      'audit_event_data_check',
      sql`jsonb_typeof(${t.data}) = 'object' and octet_length(${t.data}::text) <= 1024`,
    ),
  ],
);
