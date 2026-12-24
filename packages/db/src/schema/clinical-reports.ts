// Reports while they are written (spec A-08 criteria 19, 20, 47, 48, 50; slice A-08-05). A tenant
// table: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case.
// * report_draft: a sick leave, a medical report or a referral letter of the doctor who writes it,
//   from a visit or from the chart alone, saved whole with a version; its doctor may delete it.
//   `answers` answers the template version named beside it (@shifa/clinical-templates/report).
//   Issuing writes the paper to clinical_document and names it here: from then on a guard lets the
//   row follow a chart merge and nothing else.
// `answers` is the patient's record: never in audit data, logs, errors or signals.
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { clinicalDocument } from './clinical-documents.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const REPORT_KINDS = ['sick_leave', 'medical_report', 'referral'] as const;
export type ReportKindName = (typeof REPORT_KINDS)[number];
export const REPORT_STATES = ['draft', 'issued'] as const;
export type ReportStateName = (typeof REPORT_STATES)[number];

const at = (name: string) => timestamp(name, { withTimezone: true });

export const reportDraft = pgTable(
  'report_draft',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** Who writes it: nobody else opens it. */
    memberId: uuid('member_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    /** Null for one written from the chart. */
    visitId: uuid('visit_id'),
    /** Whose letterhead it takes: the visit's branch, or the one the doctor was in. */
    branchId: uuid('branch_id').notNull(),
    kind: text('kind').$type<ReportKindName>().notNull(),
    templateUrl: text('template_url').notNull(),
    templateVersion: integer('template_version').notNull(),
    /** `[{ linkId, text }]`, the written ones. */
    answers: jsonb('answers').$type<{ linkId: string; text: string }[]>().notNull(),
    state: text('state').$type<ReportStateName>().notNull().default('draft'),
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
    primaryKey({ name: 'report_draft_pkey', columns: [t.tenantId, t.id] }),
    index('report_draft_tenant_id_patient_id_member_id_idx').on(
      t.tenantId,
      t.patientId,
      t.memberId,
    ),
    index('report_draft_tenant_id_visit_id_idx')
      .on(t.tenantId, t.visitId)
      .where(sql`${t.visitId} is not null`),
    uniqueIndex('report_draft_tenant_id_document_id_key')
      .on(t.tenantId, t.documentId)
      .where(sql`${t.documentId} is not null`),
    uniqueIndex('report_draft_tenant_id_replaces_document_id_key')
      .on(t.tenantId, t.replacesDocumentId)
      .where(sql`${t.replacesDocumentId} is not null`),
    foreignKey({
      name: 'report_draft_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'report_draft_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'report_draft_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'report_draft_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'report_draft_document_fk',
      columns: [t.tenantId, t.documentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    foreignKey({
      name: 'report_draft_replaces_fk',
      columns: [t.tenantId, t.replacesDocumentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    check(
      'report_draft_check',
      sql`${t.kind} in (${words(REPORT_KINDS)}) and ${t.state} in (${words(REPORT_STATES)}) and (${t.state} = 'issued') = (${t.documentId} is not null) and ${t.templateVersion} >= 1 and ${t.version} >= 1`,
    ),
    check(
      'report_draft_answers_check',
      sql`jsonb_typeof(${t.answers}) = 'array' and jsonb_array_length(${t.answers}) <= 20 and octet_length(${t.answers}::text) <= 131072`,
    ),
  ],
);
