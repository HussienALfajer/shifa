// What signing a visit writes, and what may be added after it (spec A-07 criteria 19, 20, 38; CLN-24
// to CLN-26, CLN-31; slice A-07-07). Tenant tables: tenant_id leads every key and index, ENABLE +
// FORCE RLS with the tenant policy, an isolation case each. The triggers of the custom migration
// refuse a row for a visit signed already (visit_addendum: for one not signed).
// * visit_service: the services the visit was signed with; its invoices go on changing on their own.
// * visit_observation: each vital and BMI of the visit as a record a query reads, by the
//   definitions of @shifa/clinical-templates (code, unit and their version).
// * visit_condition: each diagnosis of the visit as it was signed.
// * visit_addendum: a correction or a later addition, never changed; a wrong one is followed by
//   another.
// * visit_addendum_notice: the visit's doctor has an addendum of another to read (gap 8).
// The first four are append-only. Every one but the notice holds the patient's record: never in
// audit data, logs, errors or signals.
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { BillingCurrency } from './billing.ts';
import { visit } from './clinical.ts';
import {
  type DiagnosisStatusName,
  named,
  namedRule,
  qualified,
  qualifiedRule,
} from './clinical-diagnoses.ts';
import { type VitalMarkName, vitalSet } from './clinical-vitals.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const ADDENDUM_REASONS = ['correction', 'late_entry', 'result', 'other'] as const;
export type AddendumReasonName = (typeof ADDENDUM_REASONS)[number];
export const OBSERVED = [
  'systolic',
  'diastolic',
  'pulse',
  'temperature',
  'weight',
  'height',
  'spo2',
  'bmi',
] as const;
export type ObservedName = (typeof OBSERVED)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const visitService = pgTable(
  'visit_service',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    /** Its place among the visit's services, from 0. */
    position: integer('position').notNull(),
    /** Ids of billing's rows as they were (no foreign key: a draft's line may be removed). */
    invoiceId: uuid('invoice_id').notNull(),
    invoiceLineId: uuid('invoice_line_id').notNull(),
    serviceId: uuid('service_id').notNull(),
    name: text('name').notNull(),
    quantity: integer('quantity').notNull(),
    unitCurrency: text('unit_currency').$type<BillingCurrency>().notNull(),
    unitPriceMinor: bigint('unit_price_minor', { mode: 'bigint' }).notNull(),
    /** The doctor who added it in the visit; null for reception's. */
    addedByMemberId: uuid('added_by_member_id'),
  },
  (t) => [
    primaryKey({ name: 'visit_service_pkey', columns: [t.tenantId, t.id] }),
    index('visit_service_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    foreignKey({
      name: 'visit_service_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'visit_service_added_by_fk',
      columns: [t.tenantId, t.addedByMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'visit_service_check',
      sql`${t.position} >= 0 and ${t.quantity} >= 1 and ${t.unitPriceMinor} >= 0 and ${t.unitCurrency} in ('SYP', 'TRY', 'USD') and char_length(${t.name}) between 1 and 60`,
    ),
  ],
);

export const visitObservation = pgTable(
  'visit_observation',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    vitalSetId: uuid('vital_set_id').notNull(),
    observed: text('observed').$type<ObservedName>().notNull(),
    /** The definition it was extracted by: LOINC code, UCUM unit and the definitions' version. */
    code: text('code').notNull(),
    unit: text('unit').notNull(),
    definitionVersion: text('definition_version').notNull(),
    value: numeric('value', { precision: 6, scale: 1 }).notNull(),
    /** The mark it was recorded with; null for a vital no range marks. */
    mark: text('mark').$type<VitalMarkName>(),
    observedAt: at('observed_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_observation_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('visit_observation_tenant_id_vital_set_id_observed_key').on(
      t.tenantId,
      t.vitalSetId,
      t.observed,
    ),
    index('visit_observation_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    index('visit_observation_tenant_id_observed_observed_at_idx').on(
      t.tenantId,
      t.observed,
      t.observedAt,
    ),
    foreignKey({
      name: 'visit_observation_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'visit_observation_vital_set_fk',
      columns: [t.tenantId, t.vitalSetId],
      foreignColumns: [vitalSet.tenantId, vitalSet.id],
    }),
    check(
      'visit_observation_check',
      sql`${t.observed} in (${words(OBSERVED)}) and ${t.code} ~ '^[0-9]{1,7}-[0-9]$' and char_length(${t.unit}) between 1 and 20 and char_length(${t.definitionVersion}) between 1 and 20 and (${t.mark} is null or ${t.mark} in ('normal', 'high', 'low', 'unclassified'))`,
    ),
  ],
);

export const visitCondition = pgTable(
  'visit_condition',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    /** The visit's diagnosis it is, one each. */
    diagnosisId: uuid('diagnosis_id').notNull(),
    ...named(),
    ...qualified(),
    status: text('status').$type<DiagnosisStatusName>().notNull(),
    /** When the doctor added it. */
    recordedAt: at('recorded_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_condition_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('visit_condition_tenant_id_diagnosis_id_key').on(t.tenantId, t.diagnosisId),
    index('visit_condition_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    index('visit_condition_tenant_id_code_idx').on(t.tenantId, t.code),
    foreignKey({
      name: 'visit_condition_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check('visit_condition_named_check', namedRule(t)),
    check('visit_condition_qualified_check', qualifiedRule(t)),
    check('visit_condition_check', sql`${t.status} in ('active', 'resolved')`),
  ],
);

export const visitAddendum = pgTable(
  'visit_addendum',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    /** The note's section it is about, if any. */
    linkId: text('link_id'),
    reason: text('reason').$type<AddendumReasonName>().notNull(),
    /** Only with `other`. */
    otherReason: text('other_reason'),
    text: text('text').notNull(),
    authorMemberId: uuid('author_member_id').notNull(),
    writtenAt: at('written_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_addendum_pkey', columns: [t.tenantId, t.id] }),
    index('visit_addendum_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    foreignKey({
      name: 'visit_addendum_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'visit_addendum_author_fk',
      columns: [t.tenantId, t.authorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'visit_addendum_check',
      sql`(${t.linkId} is null or ${t.linkId} ~ '^[a-z][a-z0-9_]{0,63}$') and ${t.reason} in (${words(ADDENDUM_REASONS)}) and (${t.reason} = 'other') = (${t.otherReason} is not null)`,
    ),
    check(
      'visit_addendum_text_check',
      sql`char_length(${t.text}) between 1 and 2000 and (${t.otherReason} is null or char_length(${t.otherReason}) between 1 and 80)`,
    ),
  ],
);

export const visitAddendumNotice = pgTable(
  'visit_addendum_notice',
  {
    tenantId: tenantId(),
    addendumId: uuid('addendum_id').notNull(),
    visitId: uuid('visit_id').notNull(),
    /** The visit's doctor. */
    memberId: uuid('member_id').notNull(),
    createdAt: at('created_at').notNull(),
    /** When they opened the visit after it. */
    seenAt: at('seen_at'),
  },
  (t) => [
    primaryKey({ name: 'visit_addendum_notice_pkey', columns: [t.tenantId, t.addendumId] }),
    index('visit_addendum_notice_tenant_id_member_id_unseen_idx')
      .on(t.tenantId, t.memberId)
      .where(sql`${t.seenAt} is null`),
    foreignKey({
      name: 'visit_addendum_notice_addendum_fk',
      columns: [t.tenantId, t.addendumId],
      foreignColumns: [visitAddendum.tenantId, visitAddendum.id],
    }),
    foreignKey({
      name: 'visit_addendum_notice_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'visit_addendum_notice_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
  ],
);
