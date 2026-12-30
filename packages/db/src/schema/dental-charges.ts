// What was done of a mouth and what it is charged as (spec B-02b criteria 1–11, 14–17; slice
// B-02-07; docs/architecture/dental-plans.md, "Charging"). Tenant tables: tenant_id leads every key
// and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case each.
// * dental_done: a treatment carried out in a visit, by one command of the chart: of a plan, of the
//   price list, or neither. A command that carried out four treatments has four. Undoing it is
//   `undone_at`; the same work done again is the same row, never a second.
// * dental_done_record: the records of the chart it is made of, the planned ones it carried out too.
//   `held`: the record is accounted for here, done now or still on an invoice. One row holds a
//   record: that is what keeps the same work from being charged twice.
// * dental_charge: the line of an invoice that a treatment is charged by. `visit`: when it was done;
//   `agreement`: before, in installments; `extra`: units above those of an agreement. One live row
//   for a plan's treatment, one for each work (extra units aside), one for each line (criterion 2). The line of one that
//   was undone on a draft is gone, and with it its id.
// * dental_review: a row of «حسابات تحتاج مراجعة», written when its cause arises: work on no
//   invoice, or an invoice of what is not done any more. One open row for each.
// Teeth, reasons, amounts and names never leave these rows into audit data, logs, errors, URLs or
// signals.
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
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
import { invoice, invoiceLine } from './billing-invoices.ts';
import { service } from './billing-services.ts';
import { visit } from './clinical.ts';
import { dentalPlanItem } from './dental-plans.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

/** As the contract's `ToothChargeHow`, but for a line that was taken back. */
export const DONE_HOWS = [
  'added',
  'in_agreement',
  'free',
  'waits_for_price',
  'waits_for_review',
] as const;
export type DoneHowName = (typeof DONE_HOWS)[number];
export const CHARGED_BY = ['visit', 'agreement', 'extra'] as const;
export type ChargedByName = (typeof CHARGED_BY)[number];
export const CHARGE_ENDS = ['undone', 'voided', 'reduced'] as const;
export type ChargeEndName = (typeof CHARGE_ENDS)[number];
export const REVIEW_CAUSES = ['not_charged', 'not_done', 'impossible', 'no_price'] as const;
export type ReviewCauseName = (typeof REVIEW_CAUSES)[number];
/** `gone`: what it was about is over: undone, voided, done again. */
export const REVIEW_ENDS = ['charge', 'reduce', 'leave', 'gone'] as const;
export type ReviewEndName = (typeof REVIEW_ENDS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const id = () => uuid('id').notNull().default(sql`uuidv7()`);
const at = (name: string) => timestamp(name, { withTimezone: true });
const units = (column: AnyPgColumn) => sql`${column} between 1 and 99`;

export const dentalDone = pgTable(
  'dental_done',
  {
    tenantId: tenantId(),
    id: id(),
    visitId: uuid('visit_id').notNull(),
    /** The command of the chart, and which of its treatments: 0, 1, … */
    commandId: uuid('command_id').notNull(),
    part: integer('part').notNull(),
    /** The dentist of the visit, whoever recorded it. */
    doctorMemberId: uuid('doctor_member_id').notNull(),
    /** The branch's day. */
    doneOn: date('done_on').notNull(),
    planItemId: uuid('plan_item_id'),
    /** What it is charged as, or would be; null: nothing priced fits. */
    serviceId: uuid('service_id'),
    units: integer('units').notNull(),
    teeth: integer('teeth').array().notNull(),
    how: text('how').$type<DoneHowName>().notNull(),
    /**
     * The lines without work that gave way to it on the visit's draft (`takeTypedLines`): so many of
     * this service, to be put back when it is undone, and never taken again when it is done again.
     * `typedByMemberId`: the doctor who added them by a card; null: they are reception's.
     */
    typedServiceId: uuid('typed_service_id'),
    typedUnits: integer('typed_units').notNull().default(0),
    typedByMemberId: uuid('typed_by_member_id'),
    undoneAt: at('undone_at'),
    createdBy: uuid('created_by').notNull(),
    createdAt: at('created_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'dental_done_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_done_tenant_id_command_id_part_key').on(t.tenantId, t.commandId, t.part),
    index('dental_done_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    index('dental_done_tenant_id_plan_item_id_idx').on(t.tenantId, t.planItemId),
    foreignKey({
      name: 'dental_done_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'dental_done_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'dental_done_plan_item_fk',
      columns: [t.tenantId, t.planItemId],
      foreignColumns: [dentalPlanItem.tenantId, dentalPlanItem.id],
    }),
    foreignKey({
      name: 'dental_done_service_fk',
      columns: [t.tenantId, t.serviceId],
      foreignColumns: [service.tenantId, service.id],
    }),
    foreignKey({
      name: 'dental_done_typed_service_fk',
      columns: [t.tenantId, t.typedServiceId],
      foreignColumns: [service.tenantId, service.id],
    }),
    foreignKey({
      name: 'dental_done_typed_by_fk',
      columns: [t.tenantId, t.typedByMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'dental_done_typed_check',
      sql`${t.typedUnits} between 0 and 100 and (${t.typedUnits} = 0) = (${t.typedServiceId} is null) and (${t.typedByMemberId} is null or ${t.typedServiceId} is not null)`,
    ),
    check(
      'dental_done_check',
      sql`${t.part} between 0 and 99 and ${units(t.units)} and cardinality(${t.teeth}) <= 52 and ${t.how} in (${words(DONE_HOWS)})`,
    ),
  ],
);

export const dentalDoneRecord = pgTable(
  'dental_done_record',
  {
    tenantId: tenantId(),
    doneId: uuid('done_id').notNull(),
    /** `tooth_event.record_id`. */
    recordId: uuid('record_id').notNull(),
    /** A planned record that this work carried out. */
    planned: boolean('planned').notNull(),
    /** False once it was taken back. */
    done: boolean('done').notNull().default(true),
    held: boolean('held').notNull().default(true),
  },
  (t) => [
    primaryKey({ name: 'dental_done_record_pkey', columns: [t.tenantId, t.doneId, t.recordId] }),
    uniqueIndex('dental_done_record_tenant_id_record_id_held_key')
      .on(t.tenantId, t.recordId)
      .where(sql`${t.held}`),
    foreignKey({
      name: 'dental_done_record_done_fk',
      columns: [t.tenantId, t.doneId],
      foreignColumns: [dentalDone.tenantId, dentalDone.id],
    }),
    check('dental_done_record_check', sql`${t.held} or not ${t.done}`),
  ],
);

export const dentalCharge = pgTable(
  'dental_charge',
  {
    tenantId: tenantId(),
    id: id(),
    planItemId: uuid('plan_item_id'),
    /** The work it was charged with; null: an agreement's, before any. */
    doneId: uuid('done_id'),
    by: text('by').$type<ChargedByName>().notNull(),
    /** Those of its line that still count. */
    units: integer('units').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    lineId: uuid('line_id'),
    commandId: uuid('command_id').notNull(),
    createdBy: uuid('created_by').notNull(),
    createdAt: at('created_at').notNull(),
    endedAt: at('ended_at'),
    endedHow: text('ended_how').$type<ChargeEndName>(),
  },
  (t) => [
    primaryKey({ name: 'dental_charge_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('dental_charge_tenant_id_plan_item_id_live_key')
      .on(t.tenantId, t.planItemId)
      .where(sql`${t.endedAt} is null and ${t.by} <> 'extra'`),
    uniqueIndex('dental_charge_tenant_id_done_id_live_key')
      .on(t.tenantId, t.doneId)
      .where(sql`${t.endedAt} is null and ${t.by} <> 'extra'`),
    uniqueIndex('dental_charge_tenant_id_line_id_live_key')
      .on(t.tenantId, t.lineId)
      .where(sql`${t.endedAt} is null`),
    index('dental_charge_tenant_id_plan_item_id_idx').on(t.tenantId, t.planItemId),
    // Asked for each line that leaves a draft, and for each work.
    index('dental_charge_tenant_id_line_id_idx').on(t.tenantId, t.lineId),
    index('dental_charge_tenant_id_done_id_idx').on(t.tenantId, t.doneId),
    index('dental_charge_tenant_id_invoice_id_idx').on(t.tenantId, t.invoiceId),
    index('dental_charge_tenant_id_command_id_idx').on(t.tenantId, t.commandId),
    foreignKey({
      name: 'dental_charge_plan_item_fk',
      columns: [t.tenantId, t.planItemId],
      foreignColumns: [dentalPlanItem.tenantId, dentalPlanItem.id],
    }),
    foreignKey({
      name: 'dental_charge_done_fk',
      columns: [t.tenantId, t.doneId],
      foreignColumns: [dentalDone.tenantId, dentalDone.id],
    }),
    foreignKey({
      name: 'dental_charge_invoice_fk',
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoice.tenantId, invoice.id],
    }),
    foreignKey({
      name: 'dental_charge_line_fk',
      columns: [t.tenantId, t.lineId],
      foreignColumns: [invoiceLine.tenantId, invoiceLine.id],
    }),
    check(
      'dental_charge_check',
      sql`${t.by} in (${words(CHARGED_BY)}) and ${units(t.units)} and (${t.endedAt} is null) = (${t.endedHow} is null) and (${t.endedHow} is null or ${t.endedHow} in (${words(CHARGE_ENDS)}))`,
    ),
    // A line leaves only a draft, with what it charged.
    check(
      'dental_charge_line_check',
      sql`(${t.lineId} is null) = (${t.endedHow} is not distinct from 'undone')`,
    ),
    check(
      'dental_charge_by_check',
      sql`case ${t.by} when 'agreement' then ${t.planItemId} is not null and ${t.doneId} is null else ${t.doneId} is not null end`,
    ),
  ],
);

export const dentalReview = pgTable(
  'dental_review',
  {
    tenantId: tenantId(),
    id: id(),
    branchId: uuid('branch_id').notNull(),
    cause: text('cause').$type<ReviewCauseName>().notNull(),
    /** Work on no invoice; or, in `charge_id`, a line of what is not done. */
    doneId: uuid('done_id'),
    chargeId: uuid('charge_id'),
    units: integer('units').notNull(),
    day: date('day').notNull(),
    openedAt: at('opened_at').notNull(),
    endedAt: at('ended_at'),
    endedHow: text('ended_how').$type<ReviewEndName>(),
    endedBy: uuid('ended_by'),
    reason: text('reason'),
  },
  (t) => [
    primaryKey({ name: 'dental_review_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('dental_review_tenant_id_done_id_open_key')
      .on(t.tenantId, t.doneId)
      .where(sql`${t.endedAt} is null`),
    uniqueIndex('dental_review_tenant_id_charge_id_open_key')
      .on(t.tenantId, t.chargeId)
      .where(sql`${t.endedAt} is null`),
    index('dental_review_tenant_id_branch_id_open_idx')
      .on(t.tenantId, t.branchId, t.openedAt)
      .where(sql`${t.endedAt} is null`),
    foreignKey({
      name: 'dental_review_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'dental_review_done_fk',
      columns: [t.tenantId, t.doneId],
      foreignColumns: [dentalDone.tenantId, dentalDone.id],
    }),
    foreignKey({
      name: 'dental_review_charge_fk',
      columns: [t.tenantId, t.chargeId],
      foreignColumns: [dentalCharge.tenantId, dentalCharge.id],
    }),
    check(
      'dental_review_check',
      sql`${t.cause} in (${words(REVIEW_CAUSES)}) and ${units(t.units)} and case when ${t.cause} in ('not_charged', 'no_price') then ${t.doneId} is not null and ${t.chargeId} is null else ${t.chargeId} is not null and ${t.doneId} is null end`,
    ),
    check(
      'dental_review_ended_check',
      sql`num_nulls(${t.endedAt}, ${t.endedHow}, ${t.endedBy}) in (0, 3) and (${t.endedHow} is null or ${t.endedHow} in (${words(REVIEW_ENDS)})) and (${t.reason} is not null) = (${t.endedHow} is not null and ${t.endedHow} in ('reduce', 'leave')) and (${t.reason} is null or (char_length(${t.reason}) between 1 and 500 and ${t.reason} = btrim(${t.reason})))`,
    ),
  ],
);
