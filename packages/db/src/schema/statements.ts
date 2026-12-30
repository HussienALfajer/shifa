// A-12-03 (spec A-12 criteria 16–22, 45–50): the doctors' monthly statements once approved, and what
// was paid on them. Tenant tables, append-only (SELECT and INSERT; a trigger refuses UPDATE and
// DELETE). Money is bigint minor units, rates NUMERIC; never a float.
// * doctor_statement: one doctor's month, frozen by the approval in the clinic's base currency. A
//   negative total goes into the next month's `carried_in_minor`.
// * doctor_statement_line: what the total is made of. `line`: a collection (or what was given back
//   of one in the same month). `adjustment`: what an earlier month owes or is owed, by its cause.
//   `month` is the month it belongs to, `rule_id` the rule it was worked out by (null: no rule, no
//   share) and `lab_cost_minor` the invoice line's lab cost used, in the invoice's currency: a
//   later one is settled against it.
// * doctor_payout: a payment, from a drawer (with its movement) or outside one; a reversal is an
//   opposite row that names it. `fraction_minor` is what the cash unit left out (+) or added (−)
//   when the payment closed the statement.
// Notes are the clinic's own text: never in audit data, logs or errors.
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { BILLING_CURRENCIES, type BillingCurrency } from './billing.ts';
import { commissionRule } from './billing-commission.ts';
import { invoiceLine } from './billing-invoices.ts';
import { exchangeRate } from './billing-rates.ts';
import { paymentAllocation, receipt } from './billing-receipts.ts';
import { cashMovement, cashSession } from './billing-sessions.ts';
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const CURRENCY_CHECK = words(BILLING_CURRENCIES);
const MONTH = sql.raw(`'^20[0-9]{2}-(0[1-9]|1[0-2])$'`);

const STATEMENT_CAUSES = ['refund', 'late_receipt', 'lab_cost', 'reduction'] as const;
export type StatementCauseName = (typeof STATEMENT_CAUSES)[number];
const PAYOUT_SOURCES = ['drawer', 'outside'] as const;
export type PayoutSourceName = (typeof PAYOUT_SOURCES)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const minor = (name: string) => bigint(name, { mode: 'bigint' });

export const doctorStatement = pgTable(
  'doctor_statement',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    memberId: uuid('member_id').notNull(),
    /** `2026-11`. */
    month: text('month').notNull(),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    collectedMinor: minor('collected_minor').notNull(),
    labMinor: minor('lab_minor').notNull(),
    shareMinor: minor('share_minor').notNull(),
    adjustmentsMinor: minor('adjustments_minor').notNull(),
    carriedInMinor: minor('carried_in_minor').notNull(),
    totalMinor: minor('total_minor').notNull(),
    commandId: uuid('command_id').notNull(),
    /** The user who approved it (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'doctor_statement_pkey', columns: [t.tenantId, t.id] }),
    unique('doctor_statement_tenant_id_member_id_month_key').on(t.tenantId, t.memberId, t.month),
    unique('doctor_statement_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    foreignKey({
      name: 'doctor_statement_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'doctor_statement_codes_check',
      sql`${t.month} ~ ${MONTH} and ${t.currency} in (${CURRENCY_CHECK})`,
    ),
    check(
      'doctor_statement_total_check',
      sql`${t.carriedInMinor} <= 0 and ${t.totalMinor} = ${t.shareMinor} + ${t.adjustmentsMinor} + ${t.carriedInMinor}`,
    ),
  ],
);

export const doctorStatementLine = pgTable(
  'doctor_statement_line',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    statementId: uuid('statement_id').notNull(),
    position: integer('position').notNull(),
    kind: text('kind').$type<'line' | 'adjustment'>().notNull(),
    cause: text('cause').$type<StatementCauseName>(),
    month: text('month').notNull(),
    allocationId: uuid('allocation_id').notNull(),
    receiptId: uuid('receipt_id').notNull(),
    invoiceLineId: uuid('invoice_line_id').notNull(),
    /** The day of the collection, the refund or the late receipt. */
    dayOn: date('day_on', { mode: 'string' }).notNull(),
    /** In the invoice's currency; 0 for a lab cost settled. */
    ownMinor: minor('own_minor').notNull(),
    ownCurrency: text('own_currency').$type<BillingCurrency>().notNull(),
    /** In the statement's currency, as the three below. */
    collectedMinor: minor('collected_minor').notNull(),
    labMinor: minor('lab_minor').notNull(),
    shareMinor: minor('share_minor').notNull(),
    ruleId: uuid('rule_id'),
    /** The invoice line's whole lab cost it was worked out with (null: none was set). */
    labCostMinor: minor('lab_cost_minor'),
  },
  (t) => [
    primaryKey({ name: 'doctor_statement_line_pkey', columns: [t.tenantId, t.id] }),
    unique('doctor_statement_line_statement_id_position_key').on(
      t.tenantId,
      t.statementId,
      t.position,
    ),
    // Whether an allocation is accounted for, and what a line has been worked out with so far.
    index('doctor_statement_line_tenant_id_allocation_id_idx').on(t.tenantId, t.allocationId),
    foreignKey({
      name: 'doctor_statement_line_statement_fk',
      columns: [t.tenantId, t.statementId],
      foreignColumns: [doctorStatement.tenantId, doctorStatement.id],
    }),
    foreignKey({
      name: 'doctor_statement_line_allocation_fk',
      columns: [t.tenantId, t.allocationId],
      foreignColumns: [paymentAllocation.tenantId, paymentAllocation.id],
    }),
    foreignKey({
      name: 'doctor_statement_line_receipt_fk',
      columns: [t.tenantId, t.receiptId],
      foreignColumns: [receipt.tenantId, receipt.id],
    }),
    foreignKey({
      name: 'doctor_statement_line_invoice_line_fk',
      columns: [t.tenantId, t.invoiceLineId],
      foreignColumns: [invoiceLine.tenantId, invoiceLine.id],
    }),
    foreignKey({
      name: 'doctor_statement_line_rule_fk',
      columns: [t.tenantId, t.ruleId],
      foreignColumns: [commissionRule.tenantId, commissionRule.id],
    }),
    check(
      'doctor_statement_line_codes_check',
      sql`${t.kind} in ('line', 'adjustment') and (${t.kind} = 'adjustment') = (${t.cause} is not null) and (${t.cause} is null or ${t.cause} in (${words(STATEMENT_CAUSES)})) and ${t.month} ~ ${MONTH} and ${t.ownCurrency} in (${CURRENCY_CHECK}) and ${t.position} >= 0`,
    ),
    // Without a rule nothing is deducted and nothing is due.
    check(
      'doctor_statement_line_rule_check',
      sql`${t.ruleId} is not null or (${t.labMinor} = 0 and ${t.shareMinor} = 0)`,
    ),
  ],
);

export const doctorPayout = pgTable(
  'doctor_payout',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    statementId: uuid('statement_id').notNull(),
    source: text('source').$type<PayoutSourceName>().notNull(),
    sessionId: uuid('session_id'),
    movementId: uuid('movement_id'),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    /** What was paid; negative for a reversal, as the two amounts below. */
    amountMinor: minor('amount_minor').notNull(),
    /** Null: the base currency. */
    rateId: uuid('rate_id'),
    rate: numeric('rate').notNull(),
    baseEquivalentMinor: minor('base_equivalent_minor').notNull(),
    /** Signed on its own: + left out by the cash unit, − added by it. */
    fractionMinor: minor('fraction_minor').notNull(),
    note: text('note'),
    reversesId: uuid('reverses_id'),
    commandId: uuid('command_id').notNull(),
    /** The user who paid or reversed it (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'doctor_payout_pkey', columns: [t.tenantId, t.id] }),
    unique('doctor_payout_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    // A payment is reversed once.
    uniqueIndex('doctor_payout_tenant_id_reverses_id_key')
      .on(t.tenantId, t.reversesId)
      .where(sql`${t.reversesId} is not null`),
    index('doctor_payout_tenant_id_statement_id_idx').on(t.tenantId, t.statementId),
    // The month's payouts beside the expenses, and their fractions in the rounding report.
    index('doctor_payout_tenant_id_created_at_idx').on(t.tenantId, t.createdAt),
    foreignKey({
      name: 'doctor_payout_statement_fk',
      columns: [t.tenantId, t.statementId],
      foreignColumns: [doctorStatement.tenantId, doctorStatement.id],
    }),
    foreignKey({
      name: 'doctor_payout_session_fk',
      columns: [t.tenantId, t.sessionId],
      foreignColumns: [cashSession.tenantId, cashSession.id],
    }),
    foreignKey({
      name: 'doctor_payout_movement_fk',
      columns: [t.tenantId, t.movementId],
      foreignColumns: [cashMovement.tenantId, cashMovement.id],
    }),
    foreignKey({
      name: 'doctor_payout_rate_fk',
      columns: [t.tenantId, t.rateId],
      foreignColumns: [exchangeRate.tenantId, exchangeRate.id],
    }),
    foreignKey({
      name: 'doctor_payout_reverses_fk',
      columns: [t.tenantId, t.reversesId],
      foreignColumns: [t.tenantId, t.id],
    }),
    check(
      'doctor_payout_codes_check',
      sql`${t.source} in (${words(PAYOUT_SOURCES)}) and ${t.currency} in (${CURRENCY_CHECK}) and ${t.rate} > 0`,
    ),
    check(
      'doctor_payout_source_check',
      sql`(${t.source} = 'drawer') = (${t.sessionId} is not null) and (${t.source} = 'drawer') = (${t.movementId} is not null)`,
    ),
    check(
      'doctor_payout_amount_check',
      sql`case when ${t.reversesId} is null then ${t.amountMinor} > 0 and ${t.baseEquivalentMinor} >= 0 else ${t.amountMinor} < 0 and ${t.baseEquivalentMinor} <= 0 end`,
    ),
    // Outside a drawer and in a reversal the words say how or why.
    check(
      'doctor_payout_note_check',
      sql`(${t.note} is not null or (${t.source} = 'drawer' and ${t.reversesId} is null)) and (${t.note} is null or char_length(${t.note}) between 1 and 200)`,
    ),
  ],
);
