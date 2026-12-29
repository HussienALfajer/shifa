// Dental plans, their offers and the patient's answers (spec B-02a criteria 4–15, 22, 24; slice
// B-02-02; docs/architecture/dental-plans.md). Tenant tables: tenant_id leads every key and index,
// ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case each.
// * dental_plan: one plan of a chart. `draft` is what is not offered yet, without a price; a plan
//   has one until its first offer. A chart merge moves the plan.
// * dental_offer, dental_offer_item: a numbered version and the terms of each treatment it asks
//   about, frozen. Append-only: the triggers of the custom migration refuse a change to everyone.
// * dental_plan_item: a treatment that was offered at least once, under the id it had in the draft:
//   the terms in force, what the patient says of them, and whether it was taken off or done. While
//   the answer is yes a trigger keeps the terms, so an accepted price never moves.
// * dental_answer, dental_answer_item: one act of the patient, and what it said of each treatment.
//   Append-only.
// Nothing here says which records a plan holds or where it stands: both depend on the day and the
// chart, and are computed (@shifa/dental-plans).
// Names, teeth, prices, reasons and guardians are the patient's record: never in audit data, logs,
// errors, URLs or signals.
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { BILLING_CURRENCIES, type BillingCurrency } from './billing.ts';
import { DISCOUNT_KINDS, DISCOUNT_REASON_CODES, PRICE_SOURCES } from './billing-invoices.ts';
import { service } from './billing-services.ts';
import { clinicalDocument } from './clinical-documents.ts';
import { TOOTH_AREAS, type ToothAreaName } from './clinical-teeth.ts';
import { createdAt, updatedAt } from './columns.ts';
import { storedFile } from './files.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const DENTAL_ANSWERS = ['yes', 'no', 'open'] as const;
export type DentalAnswerName = (typeof DENTAL_ANSWERS)[number];
/** `app`: by the patient, from B-02-04 on. */
export const DENTAL_ANSWER_WAYS = ['signed', 'spoken', 'app'] as const;
export type DentalAnswerWay = (typeof DENTAL_ANSWER_WAYS)[number];
export const GUARDIAN_RELATIONS = ['father', 'mother', 'guardian'] as const;
export type GuardianRelationName = (typeof GUARDIAN_RELATIONS)[number];
export const TREATMENT_PER = ['tooth', 'unit', 'arch', 'quadrant', 'visit', 'mouth'] as const;
export type TreatmentPerName = (typeof TREATMENT_PER)[number];
type DiscountKindName = (typeof DISCOUNT_KINDS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const id = () => uuid('id').notNull().default(sql`uuidv7()`);
const minor = (name: string) => bigint(name, { mode: 'bigint' });
const at = (name: string) => timestamp(name, { withTimezone: true });
/** Fifteen digits, as in the price list. */
const MOST = sql.raw('999999999999999');
const typed = (column: AnyPgColumn, most: number) =>
  sql`char_length(${column}) between 1 and ${sql.raw(String(most))} and ${column} = btrim(${column})`;

export const dentalPlan = pgTable(
  'dental_plan',
  {
    tenantId: tenantId(),
    id: id(),
    patientId: uuid('patient_id').notNull(),
    /** The chart it was made on, once a merge moved it. */
    fromPatientId: uuid('from_patient_id'),
    /** Whose prices and days it goes by. */
    branchId: uuid('branch_id').notNull(),
    dentistMemberId: uuid('dentist_member_id').notNull(),
    name: text('name').notNull(),
    /** The API's `Draft`, checked on every read; null: nothing waits to be offered. */
    draft: jsonb('draft').$type<Record<string, unknown>>(),
    /** How many times it was offered: the `version` of the latest offer. */
    offered: integer('offered').notNull().default(0),
    /** Of every write; the form's `expectVersion`. */
    version: integer('version').notNull().default(1),
    /** Of what an answer rests on: the answers, and what was taken off. */
    answersVersion: integer('answers_version').notNull().default(0),
    stoppedAt: at('stopped_at'),
    stoppedBy: uuid('stopped_by'),
    stopReason: text('stop_reason'),
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'dental_plan_pkey', columns: [t.tenantId, t.id] }),
    index('dental_plan_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    index('dental_plan_tenant_id_dentist_member_id_created_at_idx').on(
      t.tenantId,
      t.dentistMemberId,
      t.createdAt,
    ),
    foreignKey({
      name: 'dental_plan_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'dental_plan_from_patient_fk',
      columns: [t.tenantId, t.fromPatientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'dental_plan_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'dental_plan_dentist_fk',
      columns: [t.tenantId, t.dentistMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'dental_plan_check',
      sql`${typed(t.name, 80)} and ${t.version} >= 1 and ${t.answersVersion} >= 0 and ${t.offered} >= 0 and (${t.offered} > 0 or ${t.draft} is not null)`,
    ),
    check(
      'dental_plan_draft_check',
      sql`${t.draft} is null or (jsonb_typeof(${t.draft}) = 'object' and octet_length(${t.draft}::text) <= 131072)`,
    ),
    check(
      'dental_plan_stopped_check',
      sql`num_nulls(${t.stoppedAt}, ${t.stoppedBy}, ${t.stopReason}) in (0, 3) and (${t.stopReason} is null or (${typed(t.stopReason, 500)})) and (${t.stoppedAt} is null or ${t.draft} is null or ${t.offered} = 0)`,
    ),
  ],
);

export const dentalOffer = pgTable(
  'dental_offer',
  {
    tenantId: tenantId(),
    id: id(),
    planId: uuid('plan_id').notNull(),
    /** 1, 2, … of its plan. */
    version: integer('version').notNull(),
    /** Its paper, issued with it. */
    documentId: uuid('document_id').notNull(),
    /** The paper's number, `2026-000009`. */
    number: text('number').notNull(),
    /** The last day in the branch, itself included. */
    validUntil: date('valid_until').notNull(),
    /** The names of the phases, null for one that has none. */
    phases: jsonb('phases').$type<(string | null)[]>().notNull(),
    /** The discounts on totals it was offered with; what they took is in the treatments' `part`. */
    discounts: jsonb('discounts').$type<Record<string, unknown>[]>().notNull(),
    discountReasonCode:
      text('discount_reason_code').$type<(typeof DISCOUNT_REASON_CODES)[number]>(),
    /** The user who gave a discount above the clinic's limit, and the share they gave, in percent. */
    discountApprovedBy: uuid('discount_approved_by'),
    discountPct: numeric('discount_pct').notNull(),
    offeredBy: uuid('offered_by').notNull(),
    offeredAt: at('offered_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'dental_offer_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_offer_tenant_id_plan_id_version_key').on(t.tenantId, t.planId, t.version),
    // What an answer names both of.
    unique('dental_offer_tenant_id_plan_id_id_key').on(t.tenantId, t.planId, t.id),
    unique('dental_offer_tenant_id_document_id_key').on(t.tenantId, t.documentId),
    foreignKey({
      name: 'dental_offer_plan_fk',
      columns: [t.tenantId, t.planId],
      foreignColumns: [dentalPlan.tenantId, dentalPlan.id],
    }),
    foreignKey({
      name: 'dental_offer_document_fk',
      columns: [t.tenantId, t.documentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    check(
      'dental_offer_check',
      sql`${t.version} >= 1 and ${t.number} ~ '^[0-9]{4}-[0-9]{6}$' and jsonb_typeof(${t.phases}) = 'array' and jsonb_array_length(${t.phases}) between 1 and 10 and jsonb_typeof(${t.discounts}) = 'array' and jsonb_array_length(${t.discounts}) <= 3`,
    ),
    check(
      'dental_offer_discount_check',
      sql`${t.discountPct} between 0 and 100 and (${t.discountReasonCode} is null) = (${t.discountApprovedBy} is null) and (${t.discountReasonCode} is null or ${t.discountReasonCode} in (${words(DISCOUNT_REASON_CODES)}))`,
    ),
  ],
);

export const dentalOfferItem = pgTable(
  'dental_offer_item',
  {
    tenantId: tenantId(),
    id: id(),
    planId: uuid('plan_id').notNull(),
    offerId: uuid('offer_id').notNull(),
    /** The treatment: the same id in the draft and in every version. */
    itemId: uuid('item_id').notNull(),
    serviceId: uuid('service_id').notNull(),
    /** As they were in the list. */
    name: text('name').notNull(),
    plain: text('plain').notNull(),
    minutes: integer('minutes').notNull(),
    lab: boolean('lab').notNull(),
    consentKind: text('consent_kind'),
    per: text('per').$type<TreatmentPerName>().notNull(),
    /** The planned records it carries out: `tooth_event.record_id`. */
    recordIds: uuid('record_ids').array().notNull(),
    teeth: integer('teeth').array().notNull(),
    area: text('area').$type<ToothAreaName>(),
    phase: integer('phase').notNull(),
    position: integer('position').notNull(),
    count: integer('count').notNull(),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    unitPriceMinor: minor('unit_price_minor').notNull(),
    priceSource: text('price_source').$type<(typeof PRICE_SOURCES)[number]>().notNull(),
    discountKind: text('discount_kind').$type<DiscountKindName>(),
    discountValue: numeric('discount_value'),
    /** What its own discount takes off, its part of those on totals, and what it costs then. */
    discountMinor: minor('discount_minor').notNull(),
    partMinor: minor('part_minor').notNull(),
    netMinor: minor('net_minor').notNull(),
    /** One of several choices for its place. */
    choiceId: uuid('choice_id'),
    recommended: boolean('recommended').notNull(),
  },
  (t) => [
    primaryKey({ name: 'dental_offer_item_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_offer_item_tenant_id_offer_id_item_id_key').on(t.tenantId, t.offerId, t.itemId),
    // What a treatment names all of: terms offered for it, in its own plan.
    unique('dental_offer_item_tenant_id_plan_id_item_id_id_key').on(
      t.tenantId,
      t.planId,
      t.itemId,
      t.id,
    ),
    foreignKey({
      name: 'dental_offer_item_offer_fk',
      columns: [t.tenantId, t.planId, t.offerId],
      foreignColumns: [dentalOffer.tenantId, dentalOffer.planId, dentalOffer.id],
    }),
    foreignKey({
      name: 'dental_offer_item_service_fk',
      columns: [t.tenantId, t.serviceId],
      foreignColumns: [service.tenantId, service.id],
    }),
    check(
      'dental_offer_item_check',
      sql`char_length(${t.name}) between 1 and 60 and char_length(${t.plain}) <= 300 and ${t.minutes} >= 0 and (${t.consentKind} is null or ${t.consentKind} ~ '^[a-z_]{1,40}$') and ${t.per} in (${words(TREATMENT_PER)}) and cardinality(${t.recordIds}) <= 16 and cardinality(${t.teeth}) <= 32 and (${t.area} is null or ${t.area} in (${words(TOOTH_AREAS)})) and ${t.phase} between 0 and 9 and ${t.position} >= 0 and ${t.count} between 1 and 50 and ${t.priceSource} in (${words(PRICE_SOURCES)}) and (${t.choiceId} is not null or not ${t.recommended})`,
    ),
    check(
      'dental_offer_item_money_check',
      sql`${t.currency} in (${words(BILLING_CURRENCIES)}) and ${t.unitPriceMinor} between 0 and ${MOST} and ${t.discountMinor} >= 0 and ${t.partMinor} >= 0 and ${t.netMinor} >= 0 and ${t.netMinor} = ${t.unitPriceMinor} * ${t.count} - ${t.discountMinor} - ${t.partMinor} and (${t.discountKind} is null) = (${t.discountValue} is null) and (${t.discountKind} is null or (${t.discountKind} in (${words(DISCOUNT_KINDS)}) and ${t.discountValue} >= 0)) and (${t.discountKind} is not null or ${t.discountMinor} = 0)`,
    ),
  ],
);

export const dentalPlanItem = pgTable(
  'dental_plan_item',
  {
    tenantId: tenantId(),
    /** Made by the client in the draft. */
    id: uuid('id').notNull(),
    planId: uuid('plan_id').notNull(),
    /** The terms in force. */
    offerItemId: uuid('offer_item_id').notNull(),
    answer: text('answer').$type<DentalAnswerName>().notNull().default('open'),
    /** Its place among the phases of the latest offer, and in the plan: no terms, so they move. */
    phase: integer('phase').notNull(),
    position: integer('position').notNull(),
    /** Taken off the plan, with its reason. */
    cancelledAt: at('cancelled_at'),
    cancelledBy: uuid('cancelled_by'),
    cancelReason: text('cancel_reason'),
    /** Left out of a later version: gone from the plan, kept in its offers. */
    droppedAt: at('dropped_at'),
    /** The branch's day it was carried out; nothing sets it before B-02-07. */
    doneOn: date('done_on'),
  },
  (t) => [
    primaryKey({ name: 'dental_plan_item_pkey', columns: [t.tenantId, t.id] }),
    index('dental_plan_item_tenant_id_plan_id_idx').on(t.tenantId, t.planId),
    foreignKey({
      name: 'dental_plan_item_plan_fk',
      columns: [t.tenantId, t.planId],
      foreignColumns: [dentalPlan.tenantId, dentalPlan.id],
    }),
    foreignKey({
      name: 'dental_plan_item_offer_item_fk',
      columns: [t.tenantId, t.planId, t.id, t.offerItemId],
      foreignColumns: [
        dentalOfferItem.tenantId,
        dentalOfferItem.planId,
        dentalOfferItem.itemId,
        dentalOfferItem.id,
      ],
    }),
    check(
      'dental_plan_item_check',
      sql`${t.answer} in (${words(DENTAL_ANSWERS)}) and ${t.phase} between 0 and 9 and ${t.position} >= 0 and (${t.doneOn} is null or ${t.answer} = 'yes') and (${t.droppedAt} is null or (${t.answer} <> 'yes' and ${t.cancelledAt} is null))`,
    ),
    check(
      'dental_plan_item_cancelled_check',
      sql`num_nulls(${t.cancelledAt}, ${t.cancelledBy}, ${t.cancelReason}) in (0, 3) and (${t.cancelReason} is null or (${typed(t.cancelReason, 500)})) and (${t.cancelledAt} is null or ${t.doneOn} is null)`,
    ),
  ],
);

export const dentalAnswer = pgTable(
  'dental_answer',
  {
    tenantId: tenantId(),
    id: id(),
    planId: uuid('plan_id').notNull(),
    /** The latest offer when it was said. */
    offerId: uuid('offer_id').notNull(),
    /** The plan's `answers_version` after it. */
    answersVersion: integer('answers_version').notNull(),
    how: text('how').$type<DentalAnswerWay>().notNull(),
    /** Who recorded it. */
    recordedBy: uuid('recorded_by').notNull(),
    recordedAt: at('recorded_at').notNull(),
    guardianName: text('guardian_name'),
    guardianRelation: text('guardian_relation').$type<GuardianRelationName>(),
    signatureFileId: uuid('signature_file_id'),
  },
  (t) => [
    primaryKey({ name: 'dental_answer_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_answer_tenant_id_plan_id_answers_version_key').on(
      t.tenantId,
      t.planId,
      t.answersVersion,
    ),
    foreignKey({
      name: 'dental_answer_offer_fk',
      columns: [t.tenantId, t.planId, t.offerId],
      foreignColumns: [dentalOffer.tenantId, dentalOffer.planId, dentalOffer.id],
    }),
    foreignKey({
      name: 'dental_answer_signature_fk',
      columns: [t.tenantId, t.signatureFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    check(
      'dental_answer_check',
      sql`${t.answersVersion} >= 1 and ${t.how} in (${words(DENTAL_ANSWER_WAYS)}) and (${t.how} = 'signed') = (${t.signatureFileId} is not null) and (${t.guardianName} is null) = (${t.guardianRelation} is null) and (${t.guardianName} is null or ((${typed(t.guardianName, 120)}) and ${t.guardianRelation} in (${words(GUARDIAN_RELATIONS)})))`,
    ),
  ],
);

export const dentalAnswerItem = pgTable(
  'dental_answer_item',
  {
    tenantId: tenantId(),
    id: id(),
    answerId: uuid('answer_id').notNull(),
    planId: uuid('plan_id').notNull(),
    itemId: uuid('item_id').notNull(),
    /** The terms it was said of. */
    offerItemId: uuid('offer_item_id').notNull(),
    answer: text('answer').$type<DentalAnswerName>().notNull(),
  },
  (t) => [
    primaryKey({ name: 'dental_answer_item_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_answer_item_tenant_id_answer_id_item_id_key').on(
      t.tenantId,
      t.answerId,
      t.itemId,
    ),
    foreignKey({
      name: 'dental_answer_item_answer_fk',
      columns: [t.tenantId, t.answerId],
      foreignColumns: [dentalAnswer.tenantId, dentalAnswer.id],
    }),
    foreignKey({
      name: 'dental_answer_item_offer_item_fk',
      columns: [t.tenantId, t.planId, t.itemId, t.offerItemId],
      foreignColumns: [
        dentalOfferItem.tenantId,
        dentalOfferItem.planId,
        dentalOfferItem.itemId,
        dentalOfferItem.id,
      ],
    }),
    check('dental_answer_item_check', sql`${t.answer} in (${words(DENTAL_ANSWERS)})`),
  ],
);
