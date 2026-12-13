// The patient's credit (spec A-06 criterion 18; A-06-01 gaps 16, 17, 23, 27; OD-206; slice
// A-06-07). Tenant table: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant
// policy (custom migration), an isolation case. Money is bigint minor units, rates NUMERIC.
// * patient_credit_entry: an append-only ledger in the clinic's base currency. Each row is signed:
//   what a receipt left over (`receipt_residue`, A-06-06's `receipt.to_credit_minor`), a deposit
//   with no invoice (`deposit`), a draft's deposit above its issued total (`deposit_excess`,
//   OD-206), a refund kept as credit (`refund_to_credit`) and a merge's credit arriving
//   (`merged_in`) add; credit spent in a payment (`applied`), given back in cash (`refunded`) and a
//   merged chart's credit leaving (`merged_out`) take away. `source_currency`, `source_minor` and
//   `rate` keep what the amount was in the money it came from and the rate it was taken at. The
//   balance is the sum per chart; a trigger refuses a row that would take it below zero (the API
//   also holds a per-chart transaction lock, so two payments never spend the same credit).
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  index,
  numeric,
  pgTable,
  primaryKey,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { BILLING_CURRENCIES, type BillingCurrency } from './billing.ts';
import { invoice } from './billing-invoices.ts';
import { receipt } from './billing-receipts.ts';
import { createdAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { branch } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const CURRENCY_CHECK = words(BILLING_CURRENCIES);

export const CREDIT_GAINS = [
  'receipt_residue',
  'deposit',
  'deposit_excess',
  'refund_to_credit',
  'merged_in',
] as const;
export const CREDIT_SPENDS = ['applied', 'refunded', 'merged_out'] as const;
export const CREDIT_SOURCES = [...CREDIT_GAINS, ...CREDIT_SPENDS] as const;
export type CreditSource = (typeof CREDIT_SOURCES)[number];

const minor = (name: string) => bigint(name, { mode: 'bigint' });

export const patientCreditEntry = pgTable(
  'patient_credit_entry',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    patientId: uuid('patient_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    source: text('source').$type<CreditSource>().notNull(),
    /** Signed, base minor units: + gained, − spent. */
    amountMinor: minor('amount_minor').notNull(),
    baseCurrency: text('base_currency').$type<BillingCurrency>().notNull(),
    receiptId: uuid('receipt_id'),
    invoiceId: uuid('invoice_id'),
    /** What it was in the money it came from (unsigned), with the receive rate it was taken at. */
    sourceCurrency: text('source_currency').$type<BillingCurrency>(),
    sourceMinor: minor('source_minor'),
    rate: numeric('rate'),
    /** The user who wrote it (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'patient_credit_entry_pkey', columns: [t.tenantId, t.id] }),
    index('patient_credit_entry_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    index('patient_credit_entry_tenant_id_receipt_id_idx').on(t.tenantId, t.receiptId),
    index('patient_credit_entry_tenant_id_invoice_id_idx').on(t.tenantId, t.invoiceId),
    foreignKey({
      name: 'patient_credit_entry_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'patient_credit_entry_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'patient_credit_entry_receipt_fk',
      columns: [t.tenantId, t.receiptId],
      foreignColumns: [receipt.tenantId, receipt.id],
    }),
    foreignKey({
      name: 'patient_credit_entry_invoice_fk',
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoice.tenantId, invoice.id],
    }),
    check(
      'patient_credit_entry_codes_check',
      sql`${t.source} in (${words(CREDIT_SOURCES)}) and ${t.baseCurrency} in (${CURRENCY_CHECK}) and (${t.sourceCurrency} is null or ${t.sourceCurrency} in (${CURRENCY_CHECK}))`,
    ),
    // Gains add, spends take away; never zero.
    check(
      'patient_credit_entry_sign_check',
      sql`(${t.source} in (${words(CREDIT_GAINS)}) and ${t.amountMinor} > 0) or (${t.source} in (${words(CREDIT_SPENDS)}) and ${t.amountMinor} < 0)`,
    ),
    check(
      'patient_credit_entry_source_check',
      sql`(${t.sourceCurrency} is null) = (${t.sourceMinor} is null) and (${t.sourceMinor} is null or ${t.sourceMinor} > 0) and (${t.rate} is null or ${t.rate} > 0)`,
    ),
    // Money moved by a receipt names it; a merge's rows name none.
    check(
      'patient_credit_entry_receipt_check',
      sql`(${t.source} in ('merged_in', 'merged_out')) = (${t.receiptId} is null)`,
    ),
  ],
);
