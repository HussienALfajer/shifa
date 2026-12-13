// Commission rules (spec A-06 criteria 29, 53; A-06-01 gaps 59–62; slice A-06-07). Tenant table:
// tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case.
// * commission_rule: a doctor's percentage of collections from a date, with the lab cost deducted
//   off, in full or by a percentage. Append-only (SELECT and INSERT; a trigger refuses UPDATE and
//   DELETE): a later rule replaces an earlier one from its date; one rule per member and date.
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  numeric,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

export const LAB_MODES = ['off', 'full', 'percent'] as const;

export const commissionRule = pgTable(
  'commission_rule',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    memberId: uuid('member_id').notNull(),
    pct: numeric('pct').notNull(),
    effectiveFrom: date('effective_from', { mode: 'string' }).notNull(),
    labMode: text('lab_mode').$type<(typeof LAB_MODES)[number]>().notNull(),
    labPct: numeric('lab_pct'),
    /** The user who set it (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'commission_rule_pkey', columns: [t.tenantId, t.id] }),
    unique('commission_rule_member_id_effective_from_key').on(
      t.tenantId,
      t.memberId,
      t.effectiveFrom,
    ),
    foreignKey({
      name: 'commission_rule_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'commission_rule_check',
      sql`${t.pct} between 0 and 100 and ${t.labMode} in ('off', 'full', 'percent') and ((${t.labMode} = 'percent') = (${t.labPct} is not null)) and (${t.labPct} is null or ${t.labPct} between 0 and 100)`,
    ),
  ],
);
