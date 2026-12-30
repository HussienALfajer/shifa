// Issued documents and their numbers (spec A-08 criteria 9, 10, 21, 22, 49, 50; OD-260, OD-262,
// OD-263; slice A-08-03, prescriptions; the reports join in A-08-05). Tenant tables: tenant_id leads
// every key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation
// case each.
// * clinical_document: one paper as it was issued. `content` holds all it prints, frozen, so
//   printing never reads the chart, the settings or the doctor's profile again; the signature and
//   the stamp are the file ids chosen then. From its insert on a guard lets two things happen only:
//   it is cancelled, once (and then reception may say once that its printed paper came back), and a
//   chart merge moves it, which keeps the name and the file number printed. Never deleted.
// * document_counter: the last number of each kind and year of the clinic (`2026-000123`). Taken in
//   the transaction that issues, under the row's lock, so two at once get two numbers.
// `content` and `cancel_note` are the patient's record: never in audit data, logs, errors, signals.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { storedFile } from './files.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { SIGNING_CHOICES, type SigningChoiceName } from './print.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

/**
 * `dental_chart`: the mouth of a day (B-01-06); `dental_offer`: a plan's priced offer (B-02-02). The
 * patient's app shows neither. `dental_consent`: a consent to treatment (B-02-09).
 */
export const DOCUMENT_KINDS = [
  'prescription',
  'sick_leave',
  'medical_report',
  'referral',
  'dental_chart',
  'dental_offer',
  'dental_consent',
] as const;
export type DocumentKindName = (typeof DOCUMENT_KINDS)[number];
export const DOCUMENT_STATES = ['issued', 'cancelled'] as const;
export type DocumentStateName = (typeof DOCUMENT_STATES)[number];
export const CANCEL_REASONS = ['wrong_content', 'wrong_dates', 'wrong_patient', 'other'] as const;
export type CancelReasonName = (typeof CANCEL_REASONS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const clinicalDocument = pgTable(
  'clinical_document',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    patientId: uuid('patient_id').notNull(),
    /** The chart it was issued on, once a merge moved it. */
    fromPatientId: uuid('from_patient_id'),
    /** Null for a report written from the chart (A-08-05), and for the mouth (B-01-06). */
    visitId: uuid('visit_id'),
    branchId: uuid('branch_id').notNull(),
    /** Who issued it: only they cancel it (OD-263). */
    doctorMemberId: uuid('doctor_member_id').notNull(),
    kind: text('kind').$type<DocumentKindName>().notNull(),
    /** The clinic's calendar year it was issued in, and its place in it: `2026-000123`. */
    year: integer('year').notNull(),
    sequence: integer('sequence').notNull(),
    issuedAt: at('issued_at').notNull(),
    issuedBy: uuid('issued_by').notNull(),
    /** The contract's `Frozen`. */
    content: jsonb('content').$type<Record<string, unknown>>().notNull(),
    signing: text('signing').$type<SigningChoiceName>().notNull(),
    signatureFileId: uuid('signature_file_id'),
    signatureClean: boolean('signature_clean'),
    stampFileId: uuid('stamp_file_id'),
    stampClean: boolean('stamp_clean'),
    /** The letterhead's logo as it was; kept with the document. */
    logoFileId: uuid('logo_file_id'),
    replacesDocumentId: uuid('replaces_document_id'),
    state: text('state').$type<DocumentStateName>().notNull().default('issued'),
    cancelledAt: at('cancelled_at'),
    cancelledBy: uuid('cancelled_by'),
    cancelReason: text('cancel_reason').$type<CancelReasonName>(),
    cancelNote: text('cancel_note'),
    /** «استُرجعت الورقة»: the printed paper of a cancelled document is back in the clinic's hands. */
    recoveredAt: at('recovered_at'),
    recoveredBy: uuid('recovered_by'),
    version: integer('version').notNull().default(1),
  },
  (t) => [
    primaryKey({ name: 'clinical_document_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('clinical_document_tenant_id_kind_year_sequence_key').on(
      t.tenantId,
      t.kind,
      t.year,
      t.sequence,
    ),
    // One replacement of a cancelled document (criterion 50).
    uniqueIndex('clinical_document_tenant_id_replaces_document_id_key')
      .on(t.tenantId, t.replacesDocumentId)
      .where(sql`${t.replacesDocumentId} is not null`),
    index('clinical_document_tenant_id_patient_id_issued_at_idx').on(
      t.tenantId,
      t.patientId,
      t.issuedAt,
    ),
    index('clinical_document_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    // A doctor's recent drugs, and a branch's papers of a day.
    index('clinical_document_tenant_id_doctor_member_id_issued_at_idx').on(
      t.tenantId,
      t.doctorMemberId,
      t.issuedAt,
    ),
    index('clinical_document_tenant_id_branch_id_issued_at_idx').on(
      t.tenantId,
      t.branchId,
      t.issuedAt,
    ),
    foreignKey({
      name: 'clinical_document_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'clinical_document_from_patient_fk',
      columns: [t.tenantId, t.fromPatientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'clinical_document_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'clinical_document_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'clinical_document_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'clinical_document_signature_fk',
      columns: [t.tenantId, t.signatureFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    foreignKey({
      name: 'clinical_document_stamp_fk',
      columns: [t.tenantId, t.stampFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    foreignKey({
      name: 'clinical_document_logo_fk',
      columns: [t.tenantId, t.logoFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    foreignKey({
      name: 'clinical_document_replaces_fk',
      columns: [t.tenantId, t.replacesDocumentId],
      foreignColumns: [t.tenantId, t.id],
    }),
    // An offer ends with its plan's next one, or a stop: its paper is neither cancelled nor replaced.
    check(
      'clinical_document_check',
      sql`${t.kind} in (${words(DOCUMENT_KINDS)}) and ${t.state} in (${words(DOCUMENT_STATES)}) and ${t.year} between 2000 and 2999 and ${t.sequence} between 1 and 999999 and ${t.version} >= 1 and ${t.replacesDocumentId} is distinct from ${t.id} and (${t.kind} <> 'prescription' or ${t.visitId} is not null) and (${t.kind} <> 'dental_offer' or (${t.state} = 'issued' and ${t.replacesDocumentId} is null)) and (${t.kind} <> 'dental_consent' or ${t.replacesDocumentId} is null)`,
    ),
    check(
      'clinical_document_content_check',
      sql`jsonb_typeof(${t.content}) = 'object' and octet_length(${t.content}::text) <= 524288`,
    ),
    // A picture of the signature with or without the stamp, or neither (criterion 30). A consent is
    // signed by its patient: `hand` of its dentist, with the patient's picture where there is one.
    check(
      'clinical_document_signing_check',
      sql`${t.signing} in (${words(SIGNING_CHOICES)}) and case ${t.kind} when 'dental_consent' then ${t.signing} = 'hand' else (${t.signing} = 'image') = (${t.signatureFileId} is not null) end and (${t.signing} = 'image' or ${t.stampFileId} is null) and (${t.signatureFileId} is null) = (${t.signatureClean} is null) and (${t.stampFileId} is null) = (${t.stampClean} is null)`,
    ),
    check(
      'clinical_document_recovered_check',
      sql`(${t.recoveredAt} is null) = (${t.recoveredBy} is null) and (${t.recoveredAt} is null or ${t.state} = 'cancelled')`,
    ),
    check(
      'clinical_document_cancelled_check',
      sql`(${t.state} = 'cancelled') = (${t.cancelledAt} is not null) and num_nulls(${t.cancelledAt}, ${t.cancelledBy}, ${t.cancelReason}) in (0, 3) and (${t.cancelReason} is null or ${t.cancelReason} in (${words(CANCEL_REASONS)})) and (${t.cancelNote} is null or (${t.cancelReason} is not null and char_length(${t.cancelNote}) between 1 and 200)) and (${t.cancelReason} is distinct from 'other' or ${t.cancelNote} is not null)`,
    ),
  ],
);

export const documentCounter = pgTable(
  'document_counter',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    kind: text('kind').$type<DocumentKindName>().notNull(),
    year: integer('year').notNull(),
    last: integer('last').notNull(),
  },
  (t) => [
    primaryKey({ name: 'document_counter_pkey', columns: [t.tenantId, t.id] }),
    unique('document_counter_tenant_id_kind_year_key').on(t.tenantId, t.kind, t.year),
    check(
      'document_counter_check',
      sql`${t.kind} in (${words(DOCUMENT_KINDS)}) and ${t.year} between 2000 and 2999 and ${t.last} between 1 and 999999`,
    ),
  ],
);
