// What the clinic lets the patient see in the Shifa app (spec A-11b criteria 21 to 24, 53 to 56, 70;
// OD-276; slice A-11b-03). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS
// with the tenant policy (custom migration), an isolation case each.
// * patient_release: one row per issued document, attachment, visit summary, mouth or dental plan, with what holds now.
//   No row: never released. It names its subject and not the chart, so a chart merge moves it with
//   its subject; the mouth (B-01-06) is the chart's, one for each, and the merge moves it itself; a dental
//   plan's (B-02-04) goes with the plan. A guard lets it move one version at a time and shows neither a document cancelled
//   as another patient's, nor a file hidden in the chart, nor a summary of an unsigned visit.
// * patient_release_version: each version as it was, the current one too; append-only. A summary's
//   three texts and a sent mouth are here and nowhere else: the patient's record, never in audit data, logs or signals.
//   Of a plan it names the offer that was sent, whose terms are frozen already.
// * patient_app_setup: the owner's settings; no row: every kind on, 3 turns ahead, no self check-in.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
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
import { attachment } from './clinical-attachments.ts';
import { clinicalDocument } from './clinical-documents.ts';
import { createdAt, updatedAt } from './columns.ts';
import { dentalOffer, dentalPlan } from './dental-plans.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const RELEASE_SUBJECTS = ['document', 'attachment', 'summary', 'teeth', 'plan'] as const;
export type ReleaseSubjectName = (typeof RELEASE_SUBJECTS)[number];
/** `hidden`: never shown; `withdrawn`: shown before. Whether an account exists is not kept here. */
export const RELEASE_STATES = ['hidden', 'shown', 'withdrawn'] as const;
export type ReleaseStateName = (typeof RELEASE_STATES)[number];
export const RELEASE_HOWS = ['by_itself', 'by_doctor'] as const;
export type ReleaseHowName = (typeof RELEASE_HOWS)[number];
export const RELEASE_SUMMARY_MAX = 1000;
export const NEAR_DISTANCES = [2, 3, 5, 10] as const;

const at = (name: string) => timestamp(name, { withTimezone: true });
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);

export const patientRelease = pgTable(
  'patient_release',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    subject: text('subject').$type<ReleaseSubjectName>().notNull(),
    documentId: uuid('document_id'),
    attachmentId: uuid('attachment_id'),
    /** The visit a summary is of; null for the other subjects. */
    visitId: uuid('visit_id'),
    /** The chart whose mouth it is (B-01-06): one for each chart. Null for the other subjects. */
    patientId: uuid('patient_id'),
    /** The dental plan it shows (B-02-04). Null for the other subjects. */
    planId: uuid('plan_id'),
    state: text('state').$type<ReleaseStateName>().notNull(),
    how: text('how').$type<ReleaseHowName>().notNull(),
    version: integer('version').notNull().default(1),
    at: at('at').notNull(),
    /** The user who changed it last (no foreign key). */
    by: uuid('by').notNull(),
    /** When a doctor last read a shown summary and left its words as they were (criterion 55). */
    checkedAt: at('checked_at'),
  },
  (t) => [
    primaryKey({ name: 'patient_release_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('patient_release_tenant_id_document_id_key')
      .on(t.tenantId, t.documentId)
      .where(sql`${t.documentId} is not null`),
    uniqueIndex('patient_release_tenant_id_attachment_id_key')
      .on(t.tenantId, t.attachmentId)
      .where(sql`${t.attachmentId} is not null`),
    uniqueIndex('patient_release_tenant_id_visit_id_key')
      .on(t.tenantId, t.visitId)
      .where(sql`${t.visitId} is not null`),
    uniqueIndex('patient_release_tenant_id_patient_id_key')
      .on(t.tenantId, t.patientId)
      .where(sql`${t.patientId} is not null`),
    uniqueIndex('patient_release_tenant_id_plan_id_key')
      .on(t.tenantId, t.planId)
      .where(sql`${t.planId} is not null`),
    foreignKey({
      name: 'patient_release_document_fk',
      columns: [t.tenantId, t.documentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    foreignKey({
      name: 'patient_release_attachment_fk',
      columns: [t.tenantId, t.attachmentId],
      foreignColumns: [attachment.tenantId, attachment.id],
    }),
    foreignKey({
      name: 'patient_release_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'patient_release_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'patient_release_plan_fk',
      columns: [t.tenantId, t.planId],
      foreignColumns: [dentalPlan.tenantId, dentalPlan.id],
    }),
    check(
      'patient_release_check',
      sql`${t.state} in (${words(RELEASE_STATES)}) and ${t.how} in (${words(RELEASE_HOWS)}) and ${t.version} >= 1 and (${t.subject} = 'document' or ${t.how} = 'by_doctor') and (${t.checkedAt} is null or (${t.subject} = 'summary' and ${t.state} = 'shown'))`,
    ),
    check(
      'patient_release_subject_check',
      sql`${t.subject} in (${words(RELEASE_SUBJECTS)}) and (${t.subject} = 'document') = (${t.documentId} is not null) and (${t.subject} = 'attachment') = (${t.attachmentId} is not null) and (${t.subject} = 'summary') = (${t.visitId} is not null) and (${t.subject} = 'teeth') = (${t.patientId} is not null) and (${t.subject} = 'plan') = (${t.planId} is not null)`,
    ),
  ],
);

export const patientReleaseVersion = pgTable(
  'patient_release_version',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    releaseId: uuid('release_id').notNull(),
    version: integer('version').notNull(),
    state: text('state').$type<ReleaseStateName>().notNull(),
    how: text('how').$type<ReleaseHowName>().notNull(),
    at: at('at').notNull(),
    by: uuid('by').notNull(),
    /** A summary's three parts, all or none; one may be empty. */
    found: text('found'),
    todo: text('todo'),
    followUp: text('follow_up'),
    /** Of a mouth that was sent (B-01-06): the visit it was sent from, the contract's `MouthCopy`, and
     * the records it was made of, against which later ones are told. All or none. */
    visitId: uuid('visit_id'),
    mouth: jsonb('mouth').$type<Record<string, unknown>>(),
    sent: jsonb('sent').$type<readonly unknown[]>(),
    /** Of a dental plan that was sent (B-02-04): the offer the patient reads. */
    offerId: uuid('offer_id'),
  },
  (t) => [
    primaryKey({ name: 'patient_release_version_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('patient_release_version_tenant_id_release_id_version_key').on(
      t.tenantId,
      t.releaseId,
      t.version,
    ),
    foreignKey({
      name: 'patient_release_version_release_fk',
      columns: [t.tenantId, t.releaseId],
      foreignColumns: [patientRelease.tenantId, patientRelease.id],
    }),
    foreignKey({
      name: 'patient_release_version_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'patient_release_version_offer_fk',
      columns: [t.tenantId, t.offerId],
      foreignColumns: [dentalOffer.tenantId, dentalOffer.id],
    }),
    check(
      'patient_release_version_offer_check',
      sql`${t.offerId} is null or (${t.state} = 'shown' and ${t.mouth} is null and ${t.found} is null)`,
    ),
    check(
      'patient_release_version_check',
      sql`${t.state} in (${words(RELEASE_STATES)}) and ${t.how} in (${words(RELEASE_HOWS)}) and ${t.version} >= 1`,
    ),
    check(
      'patient_release_version_mouth_check',
      sql`num_nulls(${t.visitId}, ${t.mouth}, ${t.sent}) in (0, 3) and (${t.mouth} is null or (${t.found} is null and ${t.state} = 'shown' and jsonb_typeof(${t.mouth}) = 'object' and jsonb_typeof(${t.sent}) = 'array' and octet_length(${t.mouth}::text) <= 262144 and octet_length(${t.sent}::text) <= 262144))`,
    ),
    check(
      'patient_release_version_text_check',
      sql`num_nulls(${t.found}, ${t.todo}, ${t.followUp}) in (0, 3) and (${t.found} is null or char_length(${t.found}) + char_length(${t.todo}) + char_length(${t.followUp}) between 1 and ${sql.raw(String(RELEASE_SUMMARY_MAX))})`,
    ),
  ],
);

export const patientAppSetup = pgTable(
  'patient_app_setup',
  {
    tenantId: tenantId().primaryKey(),
    /** Whether a paper of each kind appears by itself when it is issued. */
    prescription: boolean('prescription').notNull(),
    sickLeave: boolean('sick_leave').notNull(),
    medicalReport: boolean('medical_report').notNull(),
    referral: boolean('referral').notNull(),
    /** «اقترب دورك»: how many turns ahead, until the patient chooses. */
    nearDefault: integer('near_default').notNull(),
    selfCheckIn: boolean('self_check_in').notNull(),
    version: integer('version').notNull().default(1),
    lastCommandId: uuid('last_command_id'),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      'patient_app_setup_check',
      sql`${t.nearDefault} in (${sql.raw(NEAR_DISTANCES.join(', '))}) and ${t.version} >= 1`,
    ),
  ],
);
