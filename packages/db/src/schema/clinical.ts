// The visit and its note (spec A-07 criteria 1–5, 28–32; slice A-07-02). Tenant tables: tenant_id
// leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an
// isolation case each.
// * visit: one chart, doctor, branch and type, with at most one per appointment (none for a visit
//   without one). `template_url` and `template_version` fix the note template it is written and
//   rendered under for ever. `version` moves with every write (the realtime signal's).
// * visit_section: the note's text by section, each with its own version; a section never written
//   has no row (version 0). Updated in place while the visit is a draft.
// * visit_section_revision: append-only; the text a save replaced, kept whenever the new text does
//   not simply continue it, so what a draft said before a correction is never lost (audit rows
//   hold ids and versions, never text).
// * visit_follow_up: append-only; each appointment booked from the visit as its follow-up, apart
//   from the visit so booking one never touches what was signed.
// * clinical_command: each `commandId` a clinical write was made with and the versions it answered,
//   so a repeat answers the same and another write's id is refused. Append-only.
// Every text here is the patient's record: never in audit data, logs, errors or signals.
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
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { appointment } from './appointments.ts';
import { createdAt, updatedAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { appointmentType } from './scheduling.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const VISIT_STATES = ['draft', 'signed'] as const;
export type VisitStateName = (typeof VISIT_STATES)[number];
export const CLINICAL_COMMAND_KINDS = [
  'visit_open',
  'note_save',
  'vitals_record',
  'vitals_correct',
  'diagnosis_add',
  'service_add',
  'phrase_used',
  'addendum_add',
  'attachment_add',
  'clinic_drug_add',
  'prescription_add',
  'prescription_save',
  'prescription_issue',
  'document_cancel',
  'document_recover',
  'rx_template_add',
  'report_add',
  'report_issue',
  'bundle_add',
  'bundle_copy',
  'bundle_apply',
  'follow_up_plan',
  'release_document',
  'release_attachment',
  'release_summary',
  'release_withdraw',
  'teeth_write',
  'teeth_issue',
  'release_teeth',
  // Every write on a dental plan, its target the plan (B-02-02)
  'dental_plan',
  // What of a plan the patient's app shows (B-02-04)
  'release_plan',
  // Every write on a consent, its target the consent; and on a text of the clinic's own (B-02-09)
  'dental_consent',
  'consent_text',
] as const;
export type ClinicalCommandKind = (typeof CLINICAL_COMMAND_KINDS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const visit = pgTable(
  'visit',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    patientId: uuid('patient_id').notNull(),
    /** The chart it was first written on, once a merge moved it (A-07-05). */
    fromPatientId: uuid('from_patient_id'),
    doctorMemberId: uuid('doctor_member_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    appointmentId: uuid('appointment_id'),
    typeId: uuid('type_id').notNull(),
    state: text('state').$type<VisitStateName>().notNull().default('draft'),
    templateUrl: text('template_url').notNull(),
    templateVersion: integer('template_version').notNull(),
    version: integer('version').notNull().default(1),
    /** Written by signing (A-07-07), both: from then on only a chart merge moves the visit. */
    signedAt: at('signed_at'),
    signedBy: uuid('signed_by'),
    /**
     * An empty draft its doctor deleted (gap 14), both: no screen shows it, and its appointment
     * may open another. The row stays, with whatever was typed and taken back.
     */
    discardedAt: at('discarded_at'),
    discardedBy: uuid('discarded_by'),
    /** User ids (audit actors; no foreign key); null when the system made the change. */
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'visit_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('visit_tenant_id_appointment_id_key')
      .on(t.tenantId, t.appointmentId)
      .where(sql`${t.appointmentId} is not null and ${t.discardedAt} is null`),
    index('visit_tenant_id_patient_id_created_at_idx').on(t.tenantId, t.patientId, t.createdAt),
    // «بانتظار التوقيع»: a doctor's drafts, and the clinic's by doctor.
    index('visit_tenant_id_doctor_member_id_drafts_idx')
      .on(t.tenantId, t.doctorMemberId, t.createdAt)
      .where(sql`${t.state} = 'draft' and ${t.discardedAt} is null`),
    foreignKey({
      name: 'visit_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'visit_from_patient_fk',
      columns: [t.tenantId, t.fromPatientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'visit_doctor_fk',
      columns: [t.tenantId, t.doctorMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'visit_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'visit_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
    foreignKey({
      name: 'visit_type_fk',
      columns: [t.tenantId, t.typeId],
      foreignColumns: [appointmentType.tenantId, appointmentType.id],
    }),
    check('visit_state_check', sql`${t.state} in (${words(VISIT_STATES)})`),
    check(
      'visit_signed_check',
      sql`(${t.state} = 'signed') = (${t.signedAt} is not null) and (${t.signedAt} is null) = (${t.signedBy} is null)`,
    ),
    check(
      'visit_discarded_check',
      sql`(${t.discardedAt} is null) = (${t.discardedBy} is null) and (${t.discardedAt} is null or ${t.state} = 'draft')`,
    ),
    check(
      'visit_template_check',
      sql`char_length(${t.templateUrl}) between 1 and 200 and ${t.templateVersion} >= 1`,
    ),
    check('visit_version_check', sql`${t.version} >= 1`),
  ],
);

const linkId = () => text('link_id').notNull();

export interface NotedToothRecordRow {
  readonly recordId: string;
  readonly version: number;
}

export const visitSection = pgTable(
  'visit_section',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    linkId: linkId(),
    text: text('text').notNull(),
    version: integer('version').notNull(),
    /** The signed visit «نفس الزيارة السابقة» copied it from, until its first edit (A-07-06). */
    copiedFromVisitId: uuid('copied_from_visit_id'),
    /** The dental chart's records whose words the text has (B-01-06): `[{ recordId, version }]`. */
    dentalRecords: jsonb('dental_records').$type<readonly NotedToothRecordRow[]>(),
    savedAt: at('saved_at').notNull(),
    savedBy: uuid('saved_by').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_section_pkey', columns: [t.tenantId, t.id] }),
    foreignKey({
      name: 'visit_section_copied_from_fk',
      columns: [t.tenantId, t.copiedFromVisitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    unique('visit_section_tenant_id_visit_id_link_id_key').on(t.tenantId, t.visitId, t.linkId),
    foreignKey({
      name: 'visit_section_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check(
      'visit_section_check',
      sql`${t.linkId} ~ '^[a-z][a-z0-9_]{0,63}$' and char_length(${t.text}) <= 20000 and ${t.version} >= 1`,
    ),
    check(
      'visit_section_dental_records_check',
      sql`${t.dentalRecords} is null or (jsonb_typeof(${t.dentalRecords}) = 'array' and octet_length(${t.dentalRecords}::text) <= 131072)`,
    ),
  ],
);

export const visitSectionRevision = pgTable(
  'visit_section_revision',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    linkId: linkId(),
    /** The version whose text this is. */
    version: integer('version').notNull(),
    text: text('text').notNull(),
    savedAt: at('saved_at').notNull(),
    savedBy: uuid('saved_by').notNull(),
    replacedAt: at('replaced_at').notNull(),
    replacedBy: uuid('replaced_by').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_section_revision_pkey', columns: [t.tenantId, t.id] }),
    unique('visit_section_revision_tenant_id_section_version_key').on(
      t.tenantId,
      t.visitId,
      t.linkId,
      t.version,
    ),
    foreignKey({
      name: 'visit_section_revision_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check(
      'visit_section_revision_check',
      sql`${t.linkId} ~ '^[a-z][a-z0-9_]{0,63}$' and char_length(${t.text}) <= 20000 and ${t.version} >= 1`,
    ),
  ],
);

/** The appointments «موعد متابعة» booked from a visit (criterion 18; A-07-06). Append-only. */
export const visitFollowUp = pgTable(
  'visit_follow_up',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    appointmentId: uuid('appointment_id').notNull(),
    bookedBy: uuid('booked_by').notNull(),
    bookedAt: at('booked_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_follow_up_pkey', columns: [t.tenantId, t.id] }),
    unique('visit_follow_up_tenant_id_appointment_id_key').on(t.tenantId, t.appointmentId),
    index('visit_follow_up_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    foreignKey({
      name: 'visit_follow_up_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'visit_follow_up_appointment_fk',
      columns: [t.tenantId, t.appointmentId],
      foreignColumns: [appointment.tenantId, appointment.id],
    }),
  ],
);

/** What a clinical write answered: ids, versions and a keyed hash, never text. */
export interface ClinicalCommandResult {
  /** Keyed hash of what was sent (a save's sections, an opening's ids): the id answers that only. */
  readonly body?: string;
  /** A note save: each section sent and its version after the save. */
  readonly sections?: Readonly<Record<string, number>>;
  /** The sections refused as stale (linkIds). */
  readonly stale?: readonly string[];
  /** A command on the dental chart (B-01-02): the teeth it wrote on, or why it was refused. */
  readonly teeth?: readonly number[];
  /** Of a refused one, the teeth it was about (B-01-03): what came after it there follows it. */
  readonly about?: readonly number[];
  readonly refused?: {
    readonly code: string;
    readonly reason?: string;
    readonly tooth?: number;
    readonly teeth?: readonly number[];
    readonly recordIds?: readonly string[];
  };
  /** What its work was charged as (B-02-07); the first ones, where they would not fit. */
  readonly charges?: readonly KeptToothCharge[];
  /** Of work whose consent was not in order, how it was not (B-02-09). */
  readonly consent?: 'none' | 'refused' | 'withdrawn' | 'old';
}
/** As the contract's `AppliedToothCharge`, without its amount: that is read again. */
export interface KeptToothCharge {
  readonly how:
    | 'added'
    | 'in_agreement'
    | 'free'
    | 'waits_for_price'
    | 'waits_for_review'
    | 'line_removed';
  readonly planItemId: string | null;
  readonly invoiceId: string | null;
  readonly lineId: string | null;
}

export const clinicalCommand = pgTable(
  'clinical_command',
  {
    tenantId: tenantId(),
    /** The client's `commandId`. */
    id: uuid('id').notNull(),
    kind: text('kind').$type<ClinicalCommandKind>().notNull(),
    /** The visit, set of vitals, diagnosis, invoice line, phrase or addendum acted on. */
    targetId: uuid('target_id').notNull(),
    result: jsonb('result').$type<ClinicalCommandResult>().notNull().default({}),
    userId: uuid('user_id').notNull(),
    /** The device's own clock when typed; null for an online write that carries none. */
    deviceTime: at('device_time'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'clinical_command_pkey', columns: [t.tenantId, t.id] }),
    index('clinical_command_tenant_id_created_at_idx').on(t.tenantId, t.createdAt),
    check('clinical_command_kind_check', sql`${t.kind} in (${words(CLINICAL_COMMAND_KINDS)})`),
    check(
      'clinical_command_result_check',
      sql`jsonb_typeof(${t.result}) = 'object' and octet_length(${t.result}::text) <= 4096`,
    ),
  ],
);
