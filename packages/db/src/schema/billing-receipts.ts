// Receipts and mixed payments (spec A-06 criteria 15, 16, 21, 30, 31, 47; slice A-06-06). Tenant
// tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case each. Money is bigint minor units, rates NUMERIC; never a float.
// Every table but the counter is append-only (SELECT and INSERT only; a trigger refuses UPDATE and
// DELETE): a receipt is corrected by a refund (A-06-07), never edited.
// * receipt: one payment in the cashier's cash session for one patient in one branch, numbered
//   from receipt_counter (one clinic sequence per year). `currency` is what it was worked out in
//   (the oldest invoice's, OD-201); `rounding_minor` the signed rounding line in that currency
//   with its base equivalent (at most one per receipt by construction); `to_credit_minor` the
//   patient's credit in the base currency (A-06-07 reads it). `command_id` is unique per clinic.
//   `cash_movement.receipt_id` references it (foreign key in the custom migration: the sessions
//   schema cannot import this file without a cycle).
// * receipt_line: a tender (`in`, receive rate) or change (`out`, give rate, with how it was
//   reached) with the rate row used or the payment's own rate (override, with its reason code),
//   the equivalents in the receipt's currency and the base. A non-cash line is an SYP tender with
//   its reference (a transfer or wallet, criterion 21).
// * receipt_invoice: the invoices a receipt paid, oldest first, with what it applied to each in
//   that invoice's currency and the rate between the two currencies (null when the same).
// * payment_allocation: what a receipt applied to each invoice line, in the invoice's currency
//   (criterion 30): the source of collections per doctor and service (A-12). `doctor_member_id`:
//   whom it counts for, when that is not the line's dentist (billing-invoices.ts).
// * invoice_reduction, invoice_reduction_line: what was taken off an issued invoice, by line and unit
//   (B-02b criteria 17, 21; B-02-07), numbered within it, with what it was worth in the base at the
//   invoice's own rate; `receipt_id` is the refund that gave the excess back. What had been collected
//   on those lines goes to the others as pairs of allocations of the receipt it came with, which name
//   the reduction and add up to zero.
// * receipt_print: each print of a receipt; any print after the first is a copy («نسخة»).
// * receipt_counter: the last receipt number of a clinic's year. Updated in place.
// A-06-08: an offline receipt keeps the device's provisional number and the device (unique per
// device); `late` marks one the sync wrote on a session closed meanwhile (OD-208; a trigger lets
// only the sync path write it).
// References are the clinic's own text: never in audit data, logs or errors.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { memberDevice } from './appointments.ts';
import { BILLING_CURRENCIES, type BillingCurrency } from './billing.ts';
import { invoice, invoiceLine } from './billing-invoices.ts';
import { exchangeRate } from './billing-rates.ts';
import { cashSession } from './billing-sessions.ts';
import { createdAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const CURRENCY_CHECK = words(BILLING_CURRENCIES);

export const RECEIPT_KINDS = ['payment', 'deposit', 'refund'] as const;
export const RECEIPT_DIRECTIONS = ['in', 'out'] as const;
export const RATE_KINDS = ['receive', 'give'] as const;
export const OVERRIDE_REASON_CODES = ['market_moved', 'agreed', 'other'] as const;
export const CHANGE_HOWS = ['whole_units', 'nearest_unit'] as const;
export const RECEIPT_WIDTHS = ['58', '80', 'a5'] as const;
export const REFUND_REASON_CODES = [
  'not_provided',
  'wrong_charge',
  'patient_request',
  'other',
] as const;

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const minor = (name: string) => bigint(name, { mode: 'bigint' });
const at = (name: string) => timestamp(name, { withTimezone: true });

export const receipt = pgTable(
  'receipt',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    branchId: uuid('branch_id').notNull(),
    /** Null only for a refund to the patient's credit (no cash moved; A-06-07). */
    sessionId: uuid('session_id'),
    patientId: uuid('patient_id').notNull(),
    cashierMemberId: uuid('cashier_member_id').notNull(),
    kind: text('kind').$type<(typeof RECEIPT_KINDS)[number]>().notNull(),
    numberYear: integer('number_year'),
    number: integer('number'),
    provisionalNumber: integer('provisional_number'),
    /** The reception device that minted `provisional_number` offline (A-06-08). */
    provisionalDeviceId: uuid('provisional_device_id'),
    /** Written by the sync on a session closed meanwhile (OD-208): a difference for review. */
    late: boolean('late').notNull().default(false),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    baseCurrency: text('base_currency').$type<BillingCurrency>().notNull(),
    roundingMinor: minor('rounding_minor'),
    roundingBaseMinor: minor('rounding_base_minor'),
    /**
     * A refund's exchange difference, base currency: what it used of the money paid less what it
     * handed over and its rounding, since the rates moved (+ kept, − given beyond it).
     */
    exchangeBaseMinor: minor('exchange_base_minor'),
    toCreditMinor: minor('to_credit_minor'),
    commandId: uuid('command_id').notNull(),
    offline: boolean('offline').notNull().default(false),
    /** A refund's reason (A-06-07); its note stays here, never in audit data. */
    reasonCode: text('reason_code').$type<(typeof REFUND_REASON_CODES)[number]>(),
    note: text('note'),
    /** The receipt a refund gave back from, when it named one. */
    refundsReceiptId: uuid('refunds_receipt_id'),
    /** The user who took it (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'receipt_pkey', columns: [t.tenantId, t.id] }),
    unique('receipt_tenant_id_number_key').on(t.tenantId, t.numberYear, t.number),
    unique('receipt_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    index('receipt_tenant_id_session_id_idx').on(t.tenantId, t.sessionId),
    index('receipt_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    // A-12-02: the reports read a period's receipts
    index('receipt_tenant_id_branch_id_created_at_idx').on(t.tenantId, t.branchId, t.createdAt),
    uniqueIndex('receipt_tenant_id_provisional_key')
      .on(t.tenantId, t.provisionalDeviceId, t.provisionalNumber)
      .where(sql`${t.provisionalNumber} is not null`),
    foreignKey({
      name: 'receipt_provisional_device_fk',
      columns: [t.tenantId, t.provisionalDeviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    check(
      'receipt_provisional_check',
      sql`(${t.provisionalNumber} is null) = (${t.provisionalDeviceId} is null) and (not ${t.late} or (${t.offline} and ${t.sessionId} is not null))`,
    ),
    foreignKey({
      name: 'receipt_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'receipt_session_fk',
      columns: [t.tenantId, t.sessionId],
      foreignColumns: [cashSession.tenantId, cashSession.id],
    }),
    foreignKey({
      name: 'receipt_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'receipt_cashier_fk',
      columns: [t.tenantId, t.cashierMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'receipt_refunds_receipt_fk',
      columns: [t.tenantId, t.refundsReceiptId],
      foreignColumns: [t.tenantId, t.id],
    }),
    // A refund carries its reason (and alone may name a receipt, hold a note or no session).
    check(
      'receipt_refund_check',
      sql`(${t.kind} = 'refund') = (${t.reasonCode} is not null) and (${t.reasonCode} is null or ${t.reasonCode} in (${words(REFUND_REASON_CODES)})) and (${t.kind} = 'refund' or (${t.refundsReceiptId} is null and ${t.note} is null and ${t.sessionId} is not null)) and (${t.note} is null or char_length(${t.note}) between 1 and 200)`,
    ),
    check(
      'receipt_codes_check',
      sql`${t.kind} in (${words(RECEIPT_KINDS)}) and ${t.currency} in (${CURRENCY_CHECK}) and ${t.baseCurrency} in (${CURRENCY_CHECK})`,
    ),
    check(
      'receipt_number_check',
      sql`(${t.number} is null) = (${t.numberYear} is null) and (${t.number} is null or ${t.number} > 0) and (${t.provisionalNumber} is null or ${t.provisionalNumber} > 0) and (${t.number} is not null or ${t.provisionalNumber} is not null)`,
    ),
    check(
      'receipt_exchange_check',
      sql`${t.exchangeBaseMinor} is null or (${t.exchangeBaseMinor} <> 0 and ${t.kind} = 'refund' and ${t.toCreditMinor} is null)`,
    ),
    // At most one rounding line, never zero, and never with a credit (criteria 15, 16).
    check(
      'receipt_residue_check',
      sql`(${t.roundingMinor} is null) = (${t.roundingBaseMinor} is null) and (${t.roundingMinor} is null or ${t.roundingMinor} <> 0) and (${t.toCreditMinor} is null or ${t.toCreditMinor} > 0) and (${t.roundingMinor} is null or ${t.toCreditMinor} is null)`,
    ),
  ],
);

export const receiptLine = pgTable(
  'receipt_line',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    receiptId: uuid('receipt_id').notNull(),
    position: integer('position').notNull(),
    direction: text('direction').$type<(typeof RECEIPT_DIRECTIONS)[number]>().notNull(),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    amountMinor: minor('amount_minor').notNull(),
    /** The rate row used (null: the base currency, or the payment's own rate). */
    rateId: uuid('rate_id'),
    overrideRate: numeric('override_rate'),
    overrideReasonCode:
      text('override_reason_code').$type<(typeof OVERRIDE_REASON_CODES)[number]>(),
    /** The rate used, units per base unit ("1" for the base currency). */
    rate: numeric('rate').notNull(),
    rateKind: text('rate_kind').$type<(typeof RATE_KINDS)[number]>().notNull(),
    invoiceEquivalentMinor: minor('invoice_equivalent_minor').notNull(),
    baseEquivalentMinor: minor('base_equivalent_minor').notNull(),
    how: text('how').$type<(typeof CHANGE_HOWS)[number]>(),
    nonCash: boolean('non_cash').notNull().default(false),
    reference: text('reference'),
    /** The patient's credit spent as a tender (A-06-07): base currency, no cash moved. */
    credit: boolean('credit').notNull().default(false),
  },
  (t) => [
    primaryKey({ name: 'receipt_line_pkey', columns: [t.tenantId, t.id] }),
    unique('receipt_line_receipt_id_position_key').on(t.tenantId, t.receiptId, t.position),
    index('receipt_line_tenant_id_rate_id_idx').on(t.tenantId, t.rateId),
    foreignKey({
      name: 'receipt_line_receipt_fk',
      columns: [t.tenantId, t.receiptId],
      foreignColumns: [receipt.tenantId, receipt.id],
    }),
    foreignKey({
      name: 'receipt_line_rate_fk',
      columns: [t.tenantId, t.rateId],
      foreignColumns: [exchangeRate.tenantId, exchangeRate.id],
    }),
    check(
      'receipt_line_codes_check',
      sql`${t.direction} in (${words(RECEIPT_DIRECTIONS)}) and ${t.currency} in (${CURRENCY_CHECK}) and ${t.rateKind} in (${words(RATE_KINDS)}) and (${t.how} is null or ${t.how} in (${words(CHANGE_HOWS)})) and (${t.overrideReasonCode} is null or ${t.overrideReasonCode} in (${words(OVERRIDE_REASON_CODES)}))`,
    ),
    check(
      'receipt_line_amounts_check',
      sql`${t.position} >= 0 and ${t.amountMinor} > 0 and ${t.invoiceEquivalentMinor} >= 0 and ${t.baseEquivalentMinor} >= 0 and ${t.rate} > 0`,
    ),
    // A rate row or the payment's own rate, never both; the override with its reason.
    check(
      'receipt_line_rate_check',
      sql`(${t.overrideRate} is null) = (${t.overrideReasonCode} is null) and (${t.overrideRate} is null or ${t.overrideRate} > 0) and (${t.rateId} is null or ${t.overrideRate} is null)`,
    ),
    // Tenders at receive rates; change at give rates, with how it was reached.
    check(
      'receipt_line_direction_check',
      sql`(${t.direction} = 'in') = (${t.rateKind} = 'receive') and (${t.direction} = 'out') = (${t.how} is not null)`,
    ),
    // A transfer: an SYP tender with its reference. Credit: a non-cash tender with no reference,
    // rate row or override (A-06-07).
    check(
      'receipt_line_non_cash_check',
      sql`(${t.credit} or ${t.nonCash} = (${t.reference} is not null)) and (not ${t.nonCash} or ${t.credit} or (${t.currency} = 'SYP' and ${t.direction} = 'in' and ${t.overrideRate} is null)) and (not ${t.credit} or (${t.nonCash} and ${t.direction} = 'in' and ${t.reference} is null and ${t.overrideRate} is null and ${t.rateId} is null)) and (${t.reference} is null or char_length(${t.reference}) between 1 and 60)`,
    ),
  ],
);

export const receiptInvoice = pgTable(
  'receipt_invoice',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    receiptId: uuid('receipt_id').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    position: integer('position').notNull(),
    /** What the receipt applied to the invoice, in the invoice's currency. */
    appliedMinor: minor('applied_minor').notNull(),
    /** Units of the receipt's currency per unit of the invoice's; null when the same. */
    rate: numeric('rate'),
  },
  (t) => [
    primaryKey({ name: 'receipt_invoice_pkey', columns: [t.tenantId, t.id] }),
    unique('receipt_invoice_receipt_id_invoice_id_key').on(t.tenantId, t.receiptId, t.invoiceId),
    index('receipt_invoice_tenant_id_invoice_id_idx').on(t.tenantId, t.invoiceId),
    foreignKey({
      name: 'receipt_invoice_receipt_fk',
      columns: [t.tenantId, t.receiptId],
      foreignColumns: [receipt.tenantId, receipt.id],
    }),
    foreignKey({
      name: 'receipt_invoice_invoice_fk',
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoice.tenantId, invoice.id],
    }),
    check(
      'receipt_invoice_amounts_check',
      sql`${t.position} >= 0 and ${t.appliedMinor} >= 0 and (${t.rate} is null or ${t.rate} > 0)`,
    ),
  ],
);

export const EXCESS_AS = ['refund', 'credit'] as const;
export const invoiceReduction = pgTable(
  'invoice_reduction',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    invoiceId: uuid('invoice_id').notNull(),
    /** 1, 2, … of its invoice. */
    number: integer('number').notNull(),
    amountMinor: minor('amount_minor').notNull(),
    reason: text('reason').notNull(),
    excessAs: text('excess_as').$type<(typeof EXCESS_AS)[number]>(),
    /** In the invoice's currency. */
    excessMinor: minor('excess_minor'),
    receiptId: uuid('receipt_id'),
    commandId: uuid('command_id').notNull(),
    /** A user id (audit actor; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: at('created_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'invoice_reduction_pkey', columns: [t.tenantId, t.id] }),
    unique('invoice_reduction_tenant_id_invoice_id_number_key').on(
      t.tenantId,
      t.invoiceId,
      t.number,
    ),
    // What the allocations it moved name both of.
    unique('invoice_reduction_tenant_id_invoice_id_id_key').on(t.tenantId, t.invoiceId, t.id),
    index('invoice_reduction_tenant_id_command_id_idx').on(t.tenantId, t.commandId),
    // The reports read a period's reductions.
    index('invoice_reduction_tenant_id_created_at_idx').on(t.tenantId, t.createdAt),
    foreignKey({
      name: 'invoice_reduction_invoice_fk',
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoice.tenantId, invoice.id],
    }),
    foreignKey({
      name: 'invoice_reduction_receipt_fk',
      columns: [t.tenantId, t.receiptId],
      foreignColumns: [receipt.tenantId, receipt.id],
    }),
    check(
      'invoice_reduction_check',
      sql`${t.number} >= 1 and ${t.amountMinor} >= 0 and char_length(${t.reason}) between 1 and 500 and ${t.reason} = btrim(${t.reason})`,
    ),
    check(
      'invoice_reduction_excess_check',
      sql`num_nulls(${t.excessAs}, ${t.excessMinor}, ${t.receiptId}) in (0, 3) and (${t.excessAs} is null or (${t.excessAs} in (${words(EXCESS_AS)}) and ${t.excessMinor} > 0))`,
    ),
  ],
);

export const invoiceReductionLine = pgTable(
  'invoice_reduction_line',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    reductionId: uuid('reduction_id').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    invoiceLineId: uuid('invoice_line_id').notNull(),
    units: integer('units').notNull(),
    /** What those units cost after every discount, in the invoice's currency. */
    amountMinor: minor('amount_minor').notNull(),
    /** The same in the base at the invoice's rate; null when it had none. */
    baseMinor: minor('base_minor'),
  },
  (t) => [
    primaryKey({ name: 'invoice_reduction_line_pkey', columns: [t.tenantId, t.id] }),
    unique('invoice_reduction_line_reduction_id_line_id_key').on(
      t.tenantId,
      t.reductionId,
      t.invoiceLineId,
    ),
    index('invoice_reduction_line_tenant_id_line_id_idx').on(t.tenantId, t.invoiceLineId),
    index('invoice_reduction_line_tenant_id_invoice_id_idx').on(t.tenantId, t.invoiceId),
    foreignKey({
      name: 'invoice_reduction_line_reduction_fk',
      columns: [t.tenantId, t.invoiceId, t.reductionId],
      foreignColumns: [invoiceReduction.tenantId, invoiceReduction.invoiceId, invoiceReduction.id],
    }),
    foreignKey({
      name: 'invoice_reduction_line_line_fk',
      columns: [t.tenantId, t.invoiceLineId],
      foreignColumns: [invoiceLine.tenantId, invoiceLine.id],
    }),
    check(
      'invoice_reduction_line_check',
      sql`${t.units} between 1 and 99 and ${t.amountMinor} >= 0 and (${t.baseMinor} is null or ${t.baseMinor} >= 0)`,
    ),
  ],
);

export const paymentAllocation = pgTable(
  'payment_allocation',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    receiptId: uuid('receipt_id').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    invoiceLineId: uuid('invoice_line_id').notNull(),
    /** In the invoice's currency; negative for a refund (collections net of refunds, A-12). */
    amountMinor: minor('amount_minor').notNull(),
    doctorMemberId: uuid('doctor_member_id'),
    reductionId: uuid('reduction_id'),
  },
  (t) => [
    primaryKey({ name: 'payment_allocation_pkey', columns: [t.tenantId, t.id] }),
    index('payment_allocation_tenant_id_receipt_id_idx').on(t.tenantId, t.receiptId),
    index('payment_allocation_tenant_id_invoice_id_idx').on(t.tenantId, t.invoiceId),
    index('payment_allocation_tenant_id_invoice_line_id_idx').on(t.tenantId, t.invoiceLineId),
    foreignKey({
      name: 'payment_allocation_receipt_fk',
      columns: [t.tenantId, t.receiptId],
      foreignColumns: [receipt.tenantId, receipt.id],
    }),
    foreignKey({
      name: 'payment_allocation_invoice_fk',
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoice.tenantId, invoice.id],
    }),
    foreignKey({
      name: 'payment_allocation_line_fk',
      columns: [t.tenantId, t.invoiceLineId],
      foreignColumns: [invoiceLine.tenantId, invoiceLine.id],
    }),
    index('payment_allocation_tenant_id_reduction_id_idx')
      .on(t.tenantId, t.reductionId)
      .where(sql`${t.reductionId} is not null`),
    foreignKey({
      name: 'payment_allocation_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'payment_allocation_reduction_fk',
      columns: [t.tenantId, t.invoiceId, t.reductionId],
      foreignColumns: [invoiceReduction.tenantId, invoiceReduction.invoiceId, invoiceReduction.id],
    }),
    check('payment_allocation_amount_check', sql`${t.amountMinor} <> 0`),
  ],
);

export const receiptPrint = pgTable(
  'receipt_print',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    receiptId: uuid('receipt_id').notNull(),
    width: text('width').$type<(typeof RECEIPT_WIDTHS)[number]>().notNull(),
    /** The user who printed it (no foreign key). */
    printedBy: uuid('printed_by').notNull(),
    printedAt: at('printed_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'receipt_print_pkey', columns: [t.tenantId, t.id] }),
    index('receipt_print_tenant_id_receipt_id_idx').on(t.tenantId, t.receiptId),
    foreignKey({
      name: 'receipt_print_receipt_fk',
      columns: [t.tenantId, t.receiptId],
      foreignColumns: [receipt.tenantId, receipt.id],
    }),
    check('receipt_print_width_check', sql`${t.width} in (${words(RECEIPT_WIDTHS)})`),
  ],
);

export const receiptCounter = pgTable(
  'receipt_counter',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    year: integer('year').notNull(),
    lastNumber: integer('last_number').notNull(),
  },
  (t) => [
    primaryKey({ name: 'receipt_counter_pkey', columns: [t.tenantId, t.id] }),
    unique('receipt_counter_tenant_id_year_key').on(t.tenantId, t.year),
    check('receipt_counter_check', sql`${t.year} between 2000 and 9999 and ${t.lastNumber} > 0`),
  ],
);
