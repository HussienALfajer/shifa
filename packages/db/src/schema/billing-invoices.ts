// Invoices (spec A-06 criteria 11–14, 35–38; slice A-06-04b). Tenant tables: tenant_id leads every
// key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case
// each. Money is bigint minor units, rates NUMERIC; never a float.
// * invoice: one chart, branch and doctor, optionally an appointment (or a visit). Its currency is its first line's; totals are stored in it with the base total at
//   the receive rate (null without a rate). `number` comes at issue from invoice_counter (one clinic
//   sequence per year, never reused); `provisional_number` is the number a reception device gave it
//   offline, with that device (A-06-08; unique per device). Voided with a reason,
//   never deleted (no DELETE grant); `replaced_by_id` names the draft a void opened. `paid_minor`
//   and `currency_lock` are written by A-06-06 and A-06-07. `version` is the drawer's
//   `expectVersion`. One open draft per appointment, visit and currency (B-02b criterion 3).
//   `reduced_minor` is what its reductions took off (billing-receipts.ts): it owes
//   `total_minor - reduced_minor`; only a reduction written with it raises it.
// * invoice_line: a line with its price kept from when it was added (criterion 51), its discount,
//   the receive rate it was converted at (`rate_id`, `rate`) and its lab cost (gap 61). A draft's
//   lines are replaced freely; an issued invoice's lines change only in their lab cost (the API
//   enforces it). A line a doctor added in their visit (A-07-06) has the source `visit` and names
//   them. `treatment`: done on the teeth or in an agreement of a dental plan (B-02-07); the drawer
//   neither changes nor removes it, and the invoice's own discount never reaches a `plan` one.
// * invoice_line_doctor: from when what is collected on a line counts for another dentist than the
//   line's (B-02b criterion 14). Append-only.
// * invoice_counter: the last number of a clinic's year. Updated in place, never deleted.
// * billing_command: each `commandId` a billing write was made with, so a repeat answers the same
//   invoice and another write's id is refused (contract, "One service for online and offline").
//   Append-only.
// Line names and notes are the clinic's own text: never in audit data, logs or errors.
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
import { appointment, memberDevice } from './appointments.ts';
import { BILLING_CURRENCIES, type BillingCurrency } from './billing.ts';
import { exchangeRate } from './billing-rates.ts';
import { service } from './billing-services.ts';
import { visit } from './clinical.ts';
import { createdAt, updatedAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const CURRENCY_CHECK = words(BILLING_CURRENCIES);

export const INVOICE_STATES = ['draft', 'issued', 'partly_paid', 'paid', 'voided'] as const;
export type InvoiceStateName = (typeof INVOICE_STATES)[number];
export const DISCOUNT_KINDS = ['amount', 'percent'] as const;
export const DISCOUNT_REASON_CODES = [
  'humanitarian',
  'relative_or_staff',
  'price_correction',
  'other',
] as const;
export const VOID_REASON_CODES = [
  'wrong_service',
  'wrong_patient',
  'wrong_doctor',
  'duplicate',
  'other',
] as const;
export const LINE_SOURCES = ['appointment_type', 'price_list', 'frequent', 'visit'] as const;
/** Of a dental plan, or of the price list (B-02-07). */
export const LINE_TREATMENTS = ['plan', 'chair'] as const;
export const PRICE_SOURCES = ['branch', 'clinic'] as const;
export const CURRENCY_LOCKS = ['payment', 'deposit'] as const;
export const BILLING_COMMAND_KINDS = [
  'invoice_open',
  'invoice_issue',
  'payment',
  'deposit',
  'refund',
  // The cashier's own movements, their target the movement (audit BIL-3)
  'expense',
  'safe_deposit',
  'float_adjustment',
  // Many services of the price list at once, their target the clinic (B-02-02)
  'treatments_pick',
  'prices_set',
  // Dental plans (B-02-07), their target the plan or the row of the review list
  'plan_agreement',
  'plan_stop',
  'review_end',
] as const;

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const minor = (name: string) => bigint(name, { mode: 'bigint' });
const at = (name: string) => timestamp(name, { withTimezone: true });

export const invoice = pgTable(
  'invoice',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    patientId: uuid('patient_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    doctorMemberId: uuid('doctor_member_id').notNull(),
    appointmentId: uuid('appointment_id'),
    /** The visit a doctor's services opened it for (A-07-06). */
    visitId: uuid('visit_id'),
    state: text('state').$type<InvoiceStateName>().notNull().default('draft'),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    /** False until a line or a currency change fixes the currency (an empty draft follows its first line). */
    currencyChosen: boolean('currency_chosen').notNull().default(false),
    /** A payment or a deposit fixes the currency (A-06-06, A-06-07; gap 12). */
    currencyLock: text('currency_lock').$type<(typeof CURRENCY_LOCKS)[number]>(),
    numberYear: integer('number_year'),
    number: integer('number'),
    provisionalNumber: integer('provisional_number'),
    /** The reception device that minted `provisional_number` offline (A-06-08). */
    provisionalDeviceId: uuid('provisional_device_id'),
    discountKind: text('discount_kind').$type<(typeof DISCOUNT_KINDS)[number]>(),
    discountValue: numeric('discount_value'),
    discountReasonCode:
      text('discount_reason_code').$type<(typeof DISCOUNT_REASON_CODES)[number]>(),
    /** The user who gave a discount above the limit (held `billing.discount.above_limit`). */
    discountApprovedBy: uuid('discount_approved_by'),
    /**
     * The largest share the discounts take, in percent, measured exactly when the lines were
     * saved (what the clinic's limit is checked against, again at issue).
     */
    discountPct: numeric('discount_pct').notNull().default('0'),
    subtotalMinor: minor('subtotal_minor').notNull().default(0n),
    discountMinor: minor('discount_minor').notNull().default(0n),
    totalMinor: minor('total_minor').notNull().default(0n),
    paidMinor: minor('paid_minor').notNull().default(0n),
    /** What its reductions took off the total (B-02-07). */
    reducedMinor: minor('reduced_minor').notNull().default(0n),
    baseCurrency: text('base_currency').$type<BillingCurrency>().notNull(),
    baseTotalMinor: minor('base_total_minor'),
    /** The receive rate of the invoice's currency the base total used (null: the base itself, or none). */
    baseRateId: uuid('base_rate_id'),
    baseRate: numeric('base_rate'),
    version: integer('version').notNull().default(0),
    issuedAt: at('issued_at'),
    issuedBy: uuid('issued_by'),
    voidedAt: at('voided_at'),
    voidedBy: uuid('voided_by'),
    voidReasonCode: text('void_reason_code').$type<(typeof VOID_REASON_CODES)[number]>(),
    voidNote: text('void_note'),
    replacedById: uuid('replaced_by_id'),
    replacesId: uuid('replaces_id'),
    /** User ids (audit actors; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'invoice_pkey', columns: [t.tenantId, t.id] }),
    unique('invoice_tenant_id_number_key').on(t.tenantId, t.numberYear, t.number),
    uniqueIndex('invoice_tenant_id_appointment_id_draft_key')
      .on(t.tenantId, t.appointmentId, t.currency)
      .where(sql`${t.state} = 'draft' and ${t.appointmentId} is not null`),
    index('invoice_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    index('invoice_tenant_id_branch_id_created_at_idx').on(t.tenantId, t.branchId, t.createdAt),
    // A-12-02: the reports read a period's issued and voided invoices
    index('invoice_tenant_id_branch_id_issued_at_idx')
      .on(t.tenantId, t.branchId, t.issuedAt)
      .where(sql`${t.issuedAt} is not null`),
    index('invoice_tenant_id_branch_id_voided_at_idx')
      .on(t.tenantId, t.branchId, t.voidedAt)
      .where(sql`${t.voidedAt} is not null`),
    index('invoice_tenant_id_appointment_id_idx').on(t.tenantId, t.appointmentId),
    uniqueIndex('invoice_tenant_id_visit_id_draft_key')
      .on(t.tenantId, t.visitId, t.currency)
      .where(sql`${t.state} = 'draft' and ${t.visitId} is not null`),
    index('invoice_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    uniqueIndex('invoice_tenant_id_provisional_key')
      .on(t.tenantId, t.provisionalDeviceId, t.provisionalNumber)
      .where(sql`${t.provisionalNumber} is not null`),
    foreignKey({
      name: 'invoice_provisional_device_fk',
      columns: [t.tenantId, t.provisionalDeviceId],
      foreignColumns: [memberDevice.tenantId, memberDevice.id],
    }),
    check(
      'invoice_provisional_check',
      sql`(${t.provisionalNumber} is null) = (${t.provisionalDeviceId} is null) and (${t.provisionalNumber} is null or ${t.provisionalNumber} > 0)`,
    ),
    foreignKey({
      name: 'invoice_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'invoice_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'invoice_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'invoice_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'invoice_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'invoice_base_rate_fk',
      columns: [t.tenantId, t.baseRateId],
      foreignColumns: [exchangeRate.tenantId, exchangeRate.id],
    }),
    foreignKey({
      name: 'invoice_replaced_by_fk',
      columns: [t.tenantId, t.replacedById],
      foreignColumns: [t.tenantId, t.id],
    }),
    foreignKey({
      name: 'invoice_replaces_fk',
      columns: [t.tenantId, t.replacesId],
      foreignColumns: [t.tenantId, t.id],
    }),
    check('invoice_state_check', sql`${t.state} in (${words(INVOICE_STATES)})`),
    check(
      'invoice_currency_check',
      sql`${t.currency} in (${CURRENCY_CHECK}) and ${t.baseCurrency} in (${CURRENCY_CHECK})`,
    ),
    check(
      'invoice_lock_check',
      sql`${t.currencyLock} is null or ${t.currencyLock} in (${words(CURRENCY_LOCKS)})`,
    ),
    check(
      'invoice_number_check',
      sql`(${t.number} is null) = (${t.numberYear} is null) and (${t.number} is null or ${t.number} > 0) and ((${t.number} is null) = (${t.state} = 'draft' or (${t.state} = 'voided' and ${t.issuedAt} is null)))`,
    ),
    check(
      'invoice_discount_check',
      sql`(${t.discountKind} is null) = (${t.discountValue} is null) and (${t.discountKind} is null or ${t.discountKind} in (${words(DISCOUNT_KINDS)})) and (${t.discountValue} is null or ${t.discountValue} >= 0) and (${t.discountReasonCode} is null or ${t.discountReasonCode} in (${words(DISCOUNT_REASON_CODES)}))`,
    ),
    check(
      'invoice_amounts_check',
      sql`${t.subtotalMinor} >= 0 and ${t.discountMinor} >= 0 and ${t.totalMinor} >= 0 and ${t.paidMinor} >= 0 and ${t.totalMinor} = ${t.subtotalMinor} - ${t.discountMinor} and (${t.baseTotalMinor} is null or ${t.baseTotalMinor} >= 0) and (${t.baseRate} is null or ${t.baseRate} > 0)`,
    ),
    check(
      'invoice_issued_check',
      sql`(${t.issuedAt} is null) = (${t.issuedBy} is null) and (${t.state} = 'draft') = (${t.issuedAt} is null and ${t.voidedAt} is null)`,
    ),
    check(
      'invoice_void_check',
      sql`(${t.state} = 'voided') = (${t.voidedAt} is not null) and (${t.voidedAt} is null) = (${t.voidedBy} is null) and (${t.voidedAt} is null) = (${t.voidReasonCode} is null) and (${t.voidReasonCode} is null or ${t.voidReasonCode} in (${words(VOID_REASON_CODES)})) and (${t.voidNote} is null or char_length(${t.voidNote}) between 1 and 200)`,
    ),
    check(
      'invoice_reduced_check',
      sql`${t.reducedMinor} between 0 and ${t.totalMinor} and (${t.reducedMinor} = 0 or ${t.state} not in ('draft', 'voided'))`,
    ),
    check('invoice_version_check', sql`${t.version} >= 0`),
  ],
);

export const invoiceLine = pgTable(
  'invoice_line',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    invoiceId: uuid('invoice_id').notNull(),
    position: integer('position').notNull(),
    serviceId: uuid('service_id').notNull(),
    /** The service's name when priced (the clinic's own text). */
    name: text('name').notNull(),
    source: text('source').$type<(typeof LINE_SOURCES)[number]>().notNull(),
    priceSource: text('price_source').$type<(typeof PRICE_SOURCES)[number]>().notNull(),
    unitCurrency: text('unit_currency').$type<BillingCurrency>().notNull(),
    unitPriceMinor: minor('unit_price_minor').notNull(),
    quantity: integer('quantity').notNull(),
    discountKind: text('discount_kind').$type<(typeof DISCOUNT_KINDS)[number]>(),
    discountValue: numeric('discount_value'),
    /** The line before and after its discount, in the invoice's currency. */
    grossMinor: minor('gross_minor').notNull(),
    totalMinor: minor('total_minor').notNull(),
    /** The receive rate of a line priced in another currency; null otherwise. */
    rateId: uuid('rate_id'),
    rate: numeric('rate'),
    labCostMinor: minor('lab_cost_minor'),
    doctorMemberId: uuid('doctor_member_id').notNull(),
    /** The doctor who added it in the visit (A-07-06); null for reception's lines. */
    addedByMemberId: uuid('added_by_member_id'),
    treatment: text('treatment').$type<(typeof LINE_TREATMENTS)[number]>(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'invoice_line_pkey', columns: [t.tenantId, t.id] }),
    index('invoice_line_tenant_id_invoice_id_idx').on(t.tenantId, t.invoiceId),
    index('invoice_line_tenant_id_service_id_idx').on(t.tenantId, t.serviceId),
    foreignKey({
      name: 'invoice_line_invoice_fk',
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoice.tenantId, invoice.id],
    }),
    foreignKey({
      name: 'invoice_line_service_fk',
      columns: [t.tenantId, t.serviceId],
      foreignColumns: [service.tenantId, service.id],
    }),
    foreignKey({
      name: 'invoice_line_rate_fk',
      columns: [t.tenantId, t.rateId],
      foreignColumns: [exchangeRate.tenantId, exchangeRate.id],
    }),
    foreignKey({
      name: 'invoice_line_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'invoice_line_added_by_fk',
      columns: [t.tenantId, t.addedByMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'invoice_line_added_by_check',
      sql`(${t.source} = 'visit') = (${t.addedByMemberId} is not null)`,
    ),
    check(
      'invoice_line_codes_check',
      sql`${t.source} in (${words(LINE_SOURCES)}) and ${t.priceSource} in (${words(PRICE_SOURCES)}) and ${t.unitCurrency} in (${CURRENCY_CHECK})`,
    ),
    check(
      'invoice_line_amounts_check',
      sql`${t.position} >= 0 and ${t.quantity} between 1 and 99 and ${t.unitPriceMinor} >= 0 and ${t.grossMinor} >= 0 and ${t.totalMinor} between 0 and ${t.grossMinor} and (${t.labCostMinor} is null or ${t.labCostMinor} >= 0)`,
    ),
    check(
      'invoice_line_discount_check',
      sql`(${t.discountKind} is null) = (${t.discountValue} is null) and (${t.discountKind} is null or ${t.discountKind} in (${words(DISCOUNT_KINDS)})) and (${t.discountValue} is null or ${t.discountValue} >= 0)`,
    ),
    check(
      'invoice_line_rate_check',
      sql`(${t.rateId} is null) = (${t.rate} is null) and (${t.rate} is null or ${t.rate} > 0)`,
    ),
    check(
      'invoice_line_treatment_check',
      sql`${t.treatment} is null or (${t.treatment} in (${words(LINE_TREATMENTS)}) and ${t.rateId} is null)`,
    ),
    check('invoice_line_name_check', sql`char_length(${t.name}) between 1 and 60`),
  ],
);

export const invoiceLineDoctor = pgTable(
  'invoice_line_doctor',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    invoiceLineId: uuid('invoice_line_id').notNull(),
    doctorMemberId: uuid('doctor_member_id').notNull(),
    since: at('since').notNull(),
    /** A user id (audit actor; no foreign key). */
    createdBy: uuid('created_by').notNull(),
  },
  (t) => [
    primaryKey({ name: 'invoice_line_doctor_pkey', columns: [t.tenantId, t.id] }),
    index('invoice_line_doctor_tenant_id_invoice_line_id_since_idx').on(
      t.tenantId,
      t.invoiceLineId,
      t.since,
    ),
    foreignKey({
      name: 'invoice_line_doctor_line_fk',
      columns: [t.tenantId, t.invoiceLineId],
      foreignColumns: [invoiceLine.tenantId, invoiceLine.id],
    }),
    foreignKey({
      name: 'invoice_line_doctor_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
  ],
);

export const invoiceCounter = pgTable(
  'invoice_counter',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    year: integer('year').notNull(),
    lastNumber: integer('last_number').notNull(),
  },
  (t) => [
    primaryKey({ name: 'invoice_counter_pkey', columns: [t.tenantId, t.id] }),
    unique('invoice_counter_tenant_id_year_key').on(t.tenantId, t.year),
    check('invoice_counter_check', sql`${t.year} between 2000 and 9999 and ${t.lastNumber} > 0`),
  ],
);

export const billingCommand = pgTable(
  'billing_command',
  {
    tenantId: tenantId(),
    /** The client's `commandId`. */
    id: uuid('id').notNull(),
    kind: text('kind').$type<(typeof BILLING_COMMAND_KINDS)[number]>().notNull(),
    /** The invoice the command acted on, the receipt or the drawer movement it wrote, or the clinic. */
    targetId: uuid('target_id').notNull(),
    userId: uuid('user_id').notNull(),
    deviceTime: at('device_time').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'billing_command_pkey', columns: [t.tenantId, t.id] }),
    index('billing_command_tenant_id_created_at_idx').on(t.tenantId, t.createdAt),
    check('billing_command_kind_check', sql`${t.kind} in (${words(BILLING_COMMAND_KINDS)})`),
  ],
);
