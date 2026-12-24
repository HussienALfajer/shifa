// Installment plans (spec A-06 criteria 19, 43; A-06-01 gap 21; slice A-06-07). Tenant tables:
// tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case each. Money is bigint minor units in the invoice's currency.
// * installment_plan: one per invoice, its down payment and what the invoice had paid when the
//   plan was first made (`paid_before_minor`: the plan adds up to the total less it). Updated in
//   place by an edit (`version`), never deleted.
// * installment: the dated rows. What each has been paid is not stored: the invoice's paid amount
//   since the plan fills the down payment, then the rows in position order (a refund lowers it, and
//   the amount is owed again, OD-205). An edit keeps the rows payments reached and retires the
//   others (`retired_at`, written once); rows are never deleted, and a trigger refuses any other
//   change.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { invoice } from './billing-invoices.ts';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';

const minor = (name: string) => bigint(name, { mode: 'bigint' });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);

export const installmentPlan = pgTable(
  'installment_plan',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    invoiceId: uuid('invoice_id').notNull(),
    version: integer('version').notNull().default(1),
    downPaymentMinor: minor('down_payment_minor').notNull(),
    paidBeforeMinor: minor('paid_before_minor').notNull(),
    /** False: «لا تذكّر», the clinic agreed otherwise (A-09-03, OD-268). */
    remindersOn: boolean('reminders_on').notNull().default(true),
    /** User ids (audit actors; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'installment_plan_pkey', columns: [t.tenantId, t.id] }),
    unique('installment_plan_tenant_id_invoice_id_key').on(t.tenantId, t.invoiceId),
    foreignKey({
      name: 'installment_plan_invoice_fk',
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoice.tenantId, invoice.id],
    }),
    check(
      'installment_plan_amounts_check',
      sql`${t.version} >= 1 and ${t.downPaymentMinor} >= 0 and ${t.paidBeforeMinor} >= 0`,
    ),
  ],
);

export const installment = pgTable(
  'installment',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    planId: uuid('plan_id').notNull(),
    position: integer('position').notNull(),
    dueDate: date('due_date', { mode: 'string' }).notNull(),
    amountMinor: minor('amount_minor').notNull(),
    retiredAt: timestamp('retired_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'installment_pkey', columns: [t.tenantId, t.id] }),
    index('installment_tenant_id_plan_id_idx').on(t.tenantId, t.planId),
    // A-09-03: what is due tomorrow, for its one reminder.
    index('installment_tenant_id_due_date_idx')
      .on(t.tenantId, t.dueDate)
      .where(sql`${t.retiredAt} is null`),
    uniqueIndex('installment_tenant_id_plan_id_position_key')
      .on(t.tenantId, t.planId, t.position)
      .where(sql`${t.retiredAt} is null`),
    foreignKey({
      name: 'installment_plan_fk',
      columns: [t.tenantId, t.planId],
      foreignColumns: [installmentPlan.tenantId, installmentPlan.id],
    }),
    check('installment_amounts_check', sql`${t.position} >= 0 and ${t.amountMinor} > 0`),
  ],
);
