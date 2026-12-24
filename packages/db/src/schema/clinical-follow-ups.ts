// The follow-up a doctor picked in a visit, booked or not (spec A-09 criteria 9, 39; slice A-09-03).
// Tenant table, append-only: each pick is a row, and one without an interval removes it. What the
// doctor means now is the newest of these and of the plan bundles applied and not undone
// (plan_bundle_application), so undoing a bundle brings back what was before it.
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { tenant } from './platform.ts';

export const FOLLOW_UP_INTERVALS = ['1w', '2w', '1m', '3m', 'other'] as const;
export type FollowUpIntervalName = (typeof FOLLOW_UP_INTERVALS)[number];

export const visitFollowUpPlan = pgTable(
  'visit_follow_up_plan',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    interval: text('interval').$type<FollowUpIntervalName>(),
    dueOn: date('due_on', { mode: 'string' }),
    setBy: uuid('set_by').notNull(),
    setAt: timestamp('set_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_follow_up_plan_pkey', columns: [t.tenantId, t.id] }),
    index('visit_follow_up_plan_tenant_id_visit_id_set_at_idx').on(t.tenantId, t.visitId, t.setAt),
    foreignKey({
      name: 'visit_follow_up_plan_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check(
      'visit_follow_up_plan_check',
      sql`(${t.interval} is null) = (${t.dueOn} is null) and ${t.interval} in (${sql.raw(FOLLOW_UP_INTERVALS.map((v) => `'${v}'`).join(', '))})`,
    ),
  ],
);
