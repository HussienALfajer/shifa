// The chart's attachments (spec A-07 criteria 22, 25, 53, 54; CLN-14, CLN-15; slice A-07-09): a
// stored file with what it is (type, the paper's date, perhaps its visit) and who attached it.
// Tenant table: tenant_id leads every key and index, ENABLE + FORCE RLS, an isolation case.
// Never deleted: one attached by mistake is hidden with a reason, and may be restored. What it is
// may be corrected; its file, its uploader and when it came never change (column grants).
// `hidden_note` is typed text about a patient's paper: never in audit data, logs or signals.
import { sql } from 'drizzle-orm';
import {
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
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { storedFile } from './files.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

/** FDI: permanent teeth 11 to 48, milk teeth 51 to 85. */
const TEETH = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((quadrant) =>
  Array.from({ length: quadrant <= 4 ? 8 : 5 }, (_, i) => quadrant * 10 + i + 1),
);
const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const ATTACHMENT_TYPES = [
  'lab_result',
  'outside_report',
  'film_photo',
  'photo',
  'other',
] as const;
export type AttachmentTypeName = (typeof ATTACHMENT_TYPES)[number];
export const HIDE_REASONS = ['other_patient', 'duplicate', 'unreadable', 'other'] as const;
export type HideReasonName = (typeof HIDE_REASONS)[number];

const at = (name: string) => timestamp(name, { withTimezone: true });

export const attachment = pgTable(
  'attachment',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    patientId: uuid('patient_id').notNull(),
    /** The chart it was first attached to, once a merge moved it. */
    fromPatientId: uuid('from_patient_id'),
    fileId: uuid('file_id').notNull(),
    type: text('type').$type<AttachmentTypeName>().notNull(),
    /** The date on the paper, not of the upload. */
    paperDate: date('paper_date').notNull(),
    visitId: uuid('visit_id'),
    /** «أُضيف بعد التوقيع»: its visit was signed when it joined it (criterion 25). */
    afterSigning: boolean('after_signing').notNull(),
    uploaderMemberId: uuid('uploader_member_id').notNull(),
    uploadedAt: at('uploaded_at').notNull(),
    /** The teeth it shows, by their FDI numbers (B-01-06): clinical, only for who reads the notes. */
    teeth: integer('teeth').array().notNull().default(sql`'{}'::integer[]`),
    hiddenAt: at('hidden_at'),
    hiddenByMemberId: uuid('hidden_by_member_id'),
    hiddenReason: text('hidden_reason').$type<HideReasonName>(),
    hiddenNote: text('hidden_note'),
    version: integer('version').notNull().default(1),
    updatedAt: at('updated_at').notNull(),
    /** The user who changed it last (no foreign key). */
    updatedBy: uuid('updated_by').notNull(),
  },
  (t) => [
    primaryKey({ name: 'attachment_pkey', columns: [t.tenantId, t.id] }),
    unique('attachment_tenant_id_file_id_key').on(t.tenantId, t.fileId),
    index('attachment_tenant_id_patient_id_uploaded_at_idx').on(
      t.tenantId,
      t.patientId,
      t.uploadedAt,
    ),
    index('attachment_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    foreignKey({
      name: 'attachment_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'attachment_from_patient_fk',
      columns: [t.tenantId, t.fromPatientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'attachment_file_fk',
      columns: [t.tenantId, t.fileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    foreignKey({
      name: 'attachment_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'attachment_uploader_fk',
      columns: [t.tenantId, t.uploaderMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'attachment_hidden_by_fk',
      columns: [t.tenantId, t.hiddenByMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'attachment_check',
      sql`${t.type} in (${words(ATTACHMENT_TYPES)}) and ${t.version} >= 1 and (${t.visitId} is not null or not ${t.afterSigning})`,
    ),
    check(
      'attachment_teeth_check',
      sql`cardinality(${t.teeth}) <= 52 and array_position(${t.teeth}, null) is null and ${t.teeth} <@ array[${sql.raw(TEETH.join(', '))}]`,
    ),
    check(
      'attachment_hidden_check',
      sql`(${t.hiddenAt} is null) = (${t.hiddenByMemberId} is null) and (${t.hiddenAt} is null) = (${t.hiddenReason} is null) and (${t.hiddenReason} is null or ${t.hiddenReason} in (${words(HIDE_REASONS)})) and (${t.hiddenNote} is null or (${t.hiddenReason} is not null and char_length(${t.hiddenNote}) between 1 and 200)) and (${t.hiddenReason} is distinct from 'other' or ${t.hiddenNote} is not null)`,
    ),
  ],
);
