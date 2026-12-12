// Billing setup (spec A-06 criteria 1–4, 32, 52; slice A-06-02). Tenant tables: tenant_id leads
// every key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation
// case each. The scalar settings (base currency, cash units, limits, SYP display) live in the
// settings cascade (`setting_value`); these tables hold what the cascade cannot:
// * billing_setup: one row per clinic, the settings' version (409 `stale`), who saved last and the
//   first financial posting (BIL-03: the base currency is locked from then on; later slices set
//   it with their first invoice, receipt or cash movement). Never deleted.
// * currency_setting: a branch's switch of one currency (criterion 1); no row = enabled. Updated
//   in place, never deleted.
// * expense_category: the clinic's expense categories, archived, never deleted (gap 58), so past
//   expenses keep theirs. The label is the clinic's own text.
// * billing_base_change: each base-currency change before the first posting, with its reason
//   (gap 57; the reason stays on this row, never in audit data). Append-only.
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
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch } from './tenancy.ts';

/** Release 1's currencies (BIL-02); the API's list is `CURRENCIES` in @shifa/money. */
export const BILLING_CURRENCIES = ['SYP', 'TRY', 'USD'] as const;
export type BillingCurrency = (typeof BILLING_CURRENCIES)[number];

const CURRENCY_CHECK = sql.raw(BILLING_CURRENCIES.map((c) => `'${c}'`).join(', '));

export const billingSetup = pgTable(
  'billing_setup',
  {
    tenantId: uuid('tenant_id')
      .primaryKey()
      .references(() => tenant.id),
    /** Raised by every save of the billing settings (the screen's `expectVersion`). */
    version: integer('version').notNull().default(0),
    /** The clinic's first invoice, receipt or cash movement; the base is locked from then on. */
    firstPostingAt: timestamp('first_posting_at', { withTimezone: true }),
    /**
     * The base currency as it stood at the first posting (A-06-04b), set with `first_posting_at`
     * and never changed: once locked, the base is read from here, not from the settings cascade.
     */
    lockedBase: text('locked_base').$type<BillingCurrency>(),
    /** The user who saved last (no foreign key); null before the first save. */
    updatedBy: uuid('updated_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check('billing_setup_version_check', sql`${t.version} >= 0`),
    check(
      'billing_setup_locked_base_check',
      sql`(${t.lockedBase} is null) = (${t.firstPostingAt} is null) and (${t.lockedBase} is null or ${t.lockedBase} in (${CURRENCY_CHECK}))`,
    ),
  ],
);

export const currencySetting = pgTable(
  'currency_setting',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().defaultRandom(),
    branchId: uuid('branch_id').notNull(),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    enabled: boolean('enabled').notNull(),
    setBy: uuid('set_by').notNull(),
    setAt: timestamp('set_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'currency_setting_pkey', columns: [t.tenantId, t.id] }),
    unique('currency_setting_branch_currency_key').on(t.tenantId, t.branchId, t.currency),
    foreignKey({
      name: 'currency_setting_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check('currency_setting_currency_check', sql`${t.currency} in (${CURRENCY_CHECK})`),
  ],
);

export const expenseCategory = pgTable(
  'expense_category',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().defaultRandom(),
    label: text('label').notNull(),
    position: integer('position').notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'expense_category_pkey', columns: [t.tenantId, t.id] }),
    index('expense_category_tenant_id_position_idx').on(t.tenantId, t.position),
    // An active label is unique in its clinic (an archived one may be typed again).
    uniqueIndex('expense_category_tenant_id_label_key')
      .on(t.tenantId, sql`lower(${t.label})`)
      .where(sql`${t.archivedAt} is null`),
    check(
      'expense_category_label_check',
      sql`char_length(btrim(${t.label})) between 1 and 40 and ${t.label} = btrim(${t.label})`,
    ),
    check('expense_category_position_check', sql`${t.position} between 0 and 1000`),
  ],
);

export const billingBaseChange = pgTable(
  'billing_base_change',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().defaultRandom(),
    fromCurrency: text('from_currency').$type<BillingCurrency>().notNull(),
    toCurrency: text('to_currency').$type<BillingCurrency>().notNull(),
    reason: text('reason').notNull(),
    changedBy: uuid('changed_by').notNull(),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'billing_base_change_pkey', columns: [t.tenantId, t.id] }),
    index('billing_base_change_tenant_id_changed_at_idx').on(t.tenantId, t.changedAt),
    check(
      'billing_base_change_currency_check',
      sql`${t.fromCurrency} in (${CURRENCY_CHECK}) and ${t.toCurrency} in (${CURRENCY_CHECK}) and ${t.fromCurrency} <> ${t.toCurrency}`,
    ),
    check(
      'billing_base_change_reason_check',
      sql`char_length(btrim(${t.reason})) between 1 and 200`,
    ),
  ],
);
