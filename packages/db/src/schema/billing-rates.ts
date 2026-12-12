// Exchange rates (spec A-06 criteria 5–8, 50; slice A-06-03), entered by hand, append-only. A row
// is a rate of one currency against the base in force when it was entered (`base_currency`: rates
// against an earlier base are never read again, gap 57), for the clinic (`branch_id` null) or one
// branch (an override), from `effective_at` (now or later in the branch day). `receive` and `give`
// are units of the currency per base unit, NUMERIC at full precision, give ≤ receive. A row with
// `ends_branch_override` ends the branch's rate and carries no values (gap 45). `change_pct` is
// the change from the scope's previous rate when entered (null for the first; improvement 19);
// `reason` is why a change over the confirmation limit was entered (gap 43), `note` the author's;
// neither ever reaches audit data. `seq` orders rows entered at the same instant.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { BILLING_CURRENCIES, type BillingCurrency } from './billing.ts';
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch } from './tenancy.ts';

const CURRENCY_CHECK = sql.raw(BILLING_CURRENCIES.map((c) => `'${c}'`).join(', '));

export const exchangeRate = pgTable(
  'exchange_rate',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().defaultRandom(),
    seq: bigint('seq', { mode: 'number' }).notNull().generatedAlwaysAsIdentity(),
    branchId: uuid('branch_id'),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    baseCurrency: text('base_currency').$type<BillingCurrency>().notNull(),
    receive: numeric('receive'),
    give: numeric('give'),
    effectiveAt: timestamp('effective_at', { withTimezone: true }).notNull(),
    source: text('source').$type<'manual'>().notNull().default('manual'),
    note: text('note'),
    reason: text('reason'),
    changePct: numeric('change_pct'),
    endsBranchOverride: boolean('ends_branch_override').notNull().default(false),
    /** The user who entered it (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'exchange_rate_pkey', columns: [t.tenantId, t.id] }),
    index('exchange_rate_tenant_id_base_currency_effective_at_idx').on(
      t.tenantId,
      t.baseCurrency,
      t.currency,
      t.effectiveAt,
    ),
    foreignKey({
      name: 'exchange_rate_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check(
      'exchange_rate_currency_check',
      sql`${t.currency} in (${CURRENCY_CHECK}) and ${t.baseCurrency} in (${CURRENCY_CHECK}) and ${t.currency} <> ${t.baseCurrency}`,
    ),
    check('exchange_rate_source_check', sql`${t.source} = 'manual'`),
    check(
      'exchange_rate_values_check',
      sql`(${t.endsBranchOverride} and ${t.branchId} is not null and ${t.receive} is null and ${t.give} is null and ${t.changePct} is null) or (not ${t.endsBranchOverride} and ${t.receive} > 0 and ${t.give} > 0 and ${t.give} <= ${t.receive})`,
    ),
    check(
      'exchange_rate_text_check',
      sql`(${t.note} is null or char_length(btrim(${t.note})) between 1 and 200) and (${t.reason} is null or char_length(btrim(${t.reason})) between 1 and 200)`,
    ),
  ],
);
