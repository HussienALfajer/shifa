// A visit's prescriptions while they are written, and a doctor's templates (spec A-08 criteria 5–8, 14,
// 38, 42, 45; slice A-08-03). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS
// with the tenant policy (custom migration), an isolation case each.
// * prescription: a draft of a visit, saved whole with a version; its doctor may delete it. Issuing
//   writes the paper to clinical_document, names it here and closes the row: from then on a guard
//   refuses every change of it and of its lines, which stay to answer what was prescribed (recent
//   drugs, the last prescription, where a clinic drug was used).
// * prescription_line: a drug of the platform's list by its id, of the clinic's by its row, or free
//   text; the dose in columns, any of them open while a draft. `ack_*`: the doctor's reason for a
//   drug that meets a recorded allergy, and the allergies it answered; another one asks again.
//   The line's id is the client's, so a line written offline keeps it.
// * prescription_template: «قوالبي», a doctor's own lines under a name, never of a patient. `lines`
//   as the contract's `RxLineInput`; they name drugs as a favourite does.
// Lines and reasons are the patient's record: never in audit data, logs, errors or signals.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { clinicalDocument } from './clinical-documents.ts';
import { clinicDrug } from './clinical-drugs.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const PRESCRIPTION_STATES = ['draft', 'issued'] as const;
export type PrescriptionStateName = (typeof PRESCRIPTION_STATES)[number];
export const DOSE_UNITS = [
  'tablet',
  'capsule',
  'ml',
  'drop',
  'puff',
  'spray',
  'sachet',
  'suppository',
  'application',
  'injection',
  'mg',
  'iu',
] as const;
export const DOSE_FREQUENCIES = ['perDay', 'everyHours', 'once'] as const;
export const DOSE_TIMINGS = ['before', 'with', 'after', 'bedtime', 'none'] as const;
export const DOSE_DURATION_UNITS = ['day', 'week', 'month', 'ongoing'] as const;

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const prescription = pgTable(
  'prescription',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** Its chart, doctor and branch are the visit's: a merge moves it with the visit. */
    visitId: uuid('visit_id').notNull(),
    state: text('state').$type<PrescriptionStateName>().notNull().default('draft'),
    advice: text('advice'),
    /** The cancelled document it is written instead of (criterion 50). */
    replacesDocumentId: uuid('replaces_document_id'),
    /** The paper it was issued as. */
    documentId: uuid('document_id'),
    version: integer('version').notNull().default(1),
    createdAt: at('created_at').notNull(),
    createdBy: uuid('created_by').notNull(),
    updatedAt: at('updated_at').notNull(),
    updatedBy: uuid('updated_by').notNull(),
  },
  (t) => [
    primaryKey({ name: 'prescription_pkey', columns: [t.tenantId, t.id] }),
    index('prescription_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    uniqueIndex('prescription_tenant_id_document_id_key')
      .on(t.tenantId, t.documentId)
      .where(sql`${t.documentId} is not null`),
    uniqueIndex('prescription_tenant_id_replaces_document_id_key')
      .on(t.tenantId, t.replacesDocumentId)
      .where(sql`${t.replacesDocumentId} is not null`),
    foreignKey({
      name: 'prescription_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'prescription_document_fk',
      columns: [t.tenantId, t.documentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    foreignKey({
      name: 'prescription_replaces_fk',
      columns: [t.tenantId, t.replacesDocumentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    check(
      'prescription_check',
      sql`${t.state} in (${words(PRESCRIPTION_STATES)}) and (${t.state} = 'issued') = (${t.documentId} is not null) and (${t.advice} is null or char_length(${t.advice}) between 1 and 500) and ${t.version} >= 1`,
    ),
  ],
);

export const ACK_STATES = ['match', 'related'] as const;

export const prescriptionLine = pgTable(
  'prescription_line',
  {
    tenantId: tenantId(),
    prescriptionId: uuid('prescription_id').notNull(),
    /** The client's: unique within its prescription. */
    id: uuid('id').notNull(),
    /** From 1, in the doctor's order. */
    position: integer('position').notNull(),
    /** One of the three: a platform drug's id, a clinic drug, or free text. */
    drugId: text('drug_id'),
    clinicDrugId: uuid('clinic_drug_id'),
    freeName: text('free_name'),
    freeInstruction: text('free_instruction'),
    amount: numeric('amount', { precision: 9, scale: 3 }),
    unit: text('unit').$type<(typeof DOSE_UNITS)[number]>(),
    frequency: text('frequency').$type<(typeof DOSE_FREQUENCIES)[number]>(),
    /** Times a day, or the hours between; null with `once`. */
    frequencyValue: integer('frequency_value'),
    asNeeded: boolean('as_needed').notNull().default(false),
    timing: text('timing').$type<(typeof DOSE_TIMINGS)[number]>(),
    durationUnit: text('duration_unit').$type<(typeof DOSE_DURATION_UNITS)[number]>(),
    durationCount: integer('duration_count'),
    quantity: integer('quantity'),
    /** The quantity follows the dose; the doctor typed none. */
    quantityComputed: boolean('quantity_computed').notNull().default(false),
    note: text('note'),
    ackReason: text('ack_reason'),
    ackAt: at('ack_at'),
    ackBy: uuid('ack_by'),
    /** The history items the reason answered. */
    ackItemIds: uuid('ack_item_ids').array(),
    /** How often each of them had been changed then: a changed one is asked about again. */
    ackItemRevisions: integer('ack_item_revisions').array(),
    /** What the drug was found to be then: a reason for `related` does not answer `match`. */
    ackState: text('ack_state').$type<(typeof ACK_STATES)[number]>(),
    /** Ticked for «الأدوية الحالية» when it was issued. */
    toMedications: boolean('to_medications').notNull().default(false),
  },
  (t) => [
    primaryKey({ name: 'prescription_line_pkey', columns: [t.tenantId, t.prescriptionId, t.id] }),
    uniqueIndex('prescription_line_tenant_id_prescription_id_position_key').on(
      t.tenantId,
      t.prescriptionId,
      t.position,
    ),
    index('prescription_line_tenant_id_clinic_drug_id_idx')
      .on(t.tenantId, t.clinicDrugId)
      .where(sql`${t.clinicDrugId} is not null`),
    foreignKey({
      name: 'prescription_line_prescription_fk',
      columns: [t.tenantId, t.prescriptionId],
      foreignColumns: [prescription.tenantId, prescription.id],
    }),
    foreignKey({
      name: 'prescription_line_clinic_drug_fk',
      columns: [t.tenantId, t.clinicDrugId],
      foreignColumns: [clinicDrug.tenantId, clinicDrug.id],
    }),
    check(
      'prescription_line_drug_check',
      sql`${t.position} between 1 and 15 and num_nonnulls(${t.drugId}, ${t.clinicDrugId}, ${t.freeName}) = 1 and (${t.drugId} is null or ${t.drugId} ~ '^[a-z0-9-]{1,100}$') and (${t.freeName} is null) = (${t.freeInstruction} is null) and (${t.freeName} is null or (char_length(${t.freeName}) between 1 and 120 and char_length(${t.freeInstruction}) between 1 and 300))`,
    ),
    check(
      'prescription_line_dose_check',
      sql`(${t.amount} is null or ${t.amount} > 0) and (${t.unit} is null or ${t.unit} in (${words(DOSE_UNITS)})) and (${t.timing} is null or ${t.timing} in (${words(DOSE_TIMINGS)})) and (case when ${t.frequency} is null or ${t.frequency} = 'once' then ${t.frequencyValue} is null when ${t.frequency} = 'perDay' then ${t.frequencyValue} is not null and ${t.frequencyValue} between 1 and 6 when ${t.frequency} = 'everyHours' then ${t.frequencyValue} is not null and ${t.frequencyValue} between 1 and 72 else false end) and (case when ${t.durationUnit} is null or ${t.durationUnit} = 'ongoing' then ${t.durationCount} is null when ${t.durationUnit} in ('day', 'week', 'month') then ${t.durationCount} is not null and ${t.durationCount} between 1 and 365 else false end)`,
    ),
    // Free text says its own dose.
    check(
      'prescription_line_free_check',
      sql`${t.freeName} is null or (num_nonnulls(${t.amount}, ${t.unit}, ${t.frequency}, ${t.timing}, ${t.durationUnit}, ${t.quantity}) = 0 and not ${t.asNeeded} and not ${t.quantityComputed})`,
    ),
    check(
      'prescription_line_text_check',
      sql`(${t.quantity} is null or ${t.quantity} between 1 and 9999) and (${t.note} is null or char_length(${t.note}) between 1 and 200)`,
    ),
    check(
      'prescription_line_ack_check',
      sql`num_nulls(${t.ackReason}, ${t.ackAt}, ${t.ackBy}, ${t.ackItemIds}, ${t.ackItemRevisions}, ${t.ackState}) in (0, 6) and (${t.ackReason} is null or (char_length(${t.ackReason}) between 1 and 200 and cardinality(${t.ackItemIds}) between 1 and 300 and cardinality(${t.ackItemRevisions}) = cardinality(${t.ackItemIds}) and ${t.ackState} in (${words(ACK_STATES)})))`,
    ),
  ],
);

export const prescriptionTemplate = pgTable(
  'prescription_template',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    memberId: uuid('member_id').notNull(),
    name: text('name').notNull(),
    /** The name folded (Arabic spelling, case, spaces) by the API: once per doctor. */
    matchKey: text('match_key').notNull(),
    lines: jsonb('lines').$type<Record<string, unknown>[]>().notNull(),
    useCount: integer('use_count').notNull().default(0),
    lastUsedAt: at('last_used_at'),
    version: integer('version').notNull().default(1),
    createdAt: at('created_at').notNull(),
    updatedAt: at('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'prescription_template_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('prescription_template_tenant_id_member_id_match_key_key').on(
      t.tenantId,
      t.memberId,
      t.matchKey,
    ),
    foreignKey({
      name: 'prescription_template_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'prescription_template_check',
      sql`char_length(${t.name}) between 1 and 80 and char_length(${t.matchKey}) between 1 and 200 and ${t.version} >= 1 and ${t.useCount} >= 0 and (${t.useCount} = 0) = (${t.lastUsedAt} is null)`,
    ),
    check(
      'prescription_template_lines_check',
      sql`jsonb_typeof(${t.lines}) = 'array' and jsonb_array_length(${t.lines}) between 1 and 15 and octet_length(${t.lines}::text) <= 65536`,
    ),
  ],
);
