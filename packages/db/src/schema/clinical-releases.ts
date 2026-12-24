// What the clinic lets the patient see in the Shifa app (spec A-11b criteria 21 to 24, 53 to 56, 70;
// OD-276; slice A-11b-03). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS
// with the tenant policy (custom migration), an isolation case each.
// * patient_release: one row per issued document, attachment or visit summary, with what holds now.
//   No row: never released. It names its subject and not the chart, so a chart merge moves it with
//   its subject. A guard lets it move one version at a time and shows neither a document cancelled
//   as another patient's, nor a file hidden in the chart, nor a summary of an unsigned visit.
// * patient_release_version: each version as it was, the current one too; append-only. A summary's
//   three texts are here and nowhere else: the patient's record, never in audit data, logs or signals.
// * patient_app_setup: the owner's settings; no row: every kind on, 3 turns ahead, no self check-in.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  integer,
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
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const RELEASE_SUBJECTS = ['document', 'attachment', 'summary'] as const;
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
    check(
      'patient_release_check',
      sql`${t.state} in (${words(RELEASE_STATES)}) and ${t.how} in (${words(RELEASE_HOWS)}) and ${t.version} >= 1 and (${t.subject} = 'document' or ${t.how} = 'by_doctor') and (${t.checkedAt} is null or (${t.subject} = 'summary' and ${t.state} = 'shown'))`,
    ),
    check(
      'patient_release_subject_check',
      sql`${t.subject} in (${words(RELEASE_SUBJECTS)}) and (${t.subject} = 'document') = (${t.documentId} is not null) and (${t.subject} = 'attachment') = (${t.attachmentId} is not null) and (${t.subject} = 'summary') = (${t.visitId} is not null)`,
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
    check(
      'patient_release_version_check',
      sql`${t.state} in (${words(RELEASE_STATES)}) and ${t.how} in (${words(RELEASE_HOWS)}) and ${t.version} >= 1`,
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
