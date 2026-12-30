// Consents to treatment (spec B-02c criteria 1–14; slice B-02-09; docs/architecture/dental-plans.md,
// "Consents"). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant
// policy (custom migration), an isolation case each.
// * consent_text: the clinic's own texts, append-only. A row is a version of a kind, or its archiving
//   (no version, no words); the newest row of a kind says whether one is offered.
// * dental_consent: what a patient was asked and what they said. Its words, its line and its treatments
//   are frozen when it is started; a trigger keeps them, lets it go one way (waiting, then signed on a
//   screen or on paper, or refused; a signed one withdrawn; any cancelled once), and keeps every act
//   as it was recorded. It moves with a merge of charts, after its paper.
// * dental_consent_item: a treatment it names, as it was named. Append-only.
// * dental_done_consent: how the consent of a work stood when it was recorded without a valid one, and
//   whether the dentist was told; `signed` when it was done again under one. Append-only: a later
//   signature does not take it away.
// Whether a consent still covers a treatment depends on the day and is computed (@shifa/dental-plans).
// Words, names, teeth and reasons are the patient's record: never in audit data, logs, errors, URLs or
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
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { attachment } from './clinical-attachments.ts';
import { clinicalDocument } from './clinical-documents.ts';
import { TOOTH_AREAS, type ToothAreaName } from './clinical-teeth.ts';
import { createdAt, updatedAt } from './columns.ts';
import { dentalDone } from './dental-charges.ts';
import { storedFile } from './files.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const DENTAL_CONSENT_KINDS = [
  'general',
  'extraction',
  'root_canal',
  'implant',
  'orthodontics',
  'whitening',
] as const;
export type DentalConsentKind = (typeof DENTAL_CONSENT_KINDS)[number];
export const DENTAL_CONSENT_STATES = [
  'draft',
  'with_patient',
  'signed',
  'on_paper',
  'refused',
  'withdrawn',
  'cancelled',
] as const;
export type DentalConsentStateName = (typeof DENTAL_CONSENT_STATES)[number];
export const SIGNER_RELATIONS = [
  'father',
  'mother',
  'guardian',
  'spouse',
  'child',
  'sibling',
  'relative',
] as const;
export type SignerRelationName = (typeof SIGNER_RELATIONS)[number];
export const SIGNER_REASONS = ['cannot_write', 'cannot_see', 'too_ill', 'cannot_decide'] as const;
export type SignerReasonName = (typeof SIGNER_REASONS)[number];
/** Why a work's consent did not cover it. */
export const CONSENT_GAPS = ['none', 'refused', 'withdrawn', 'old'] as const;
export type ConsentGapName = (typeof CONSENT_GAPS)[number];
/** `signed`: done again under one, after a first time without. */
export const CONSENT_KEPT_WORDS = [...CONSENT_GAPS, 'signed'] as const;
export type ConsentKeptWordName = (typeof CONSENT_KEPT_WORDS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const id = () => uuid('id').notNull().default(sql`uuidv7()`);
const at = (name: string) => timestamp(name, { withTimezone: true });
const typed = (column: AnyPgColumn, most: number) =>
  sql`char_length(${column}) between 1 and ${sql.raw(String(most))} and ${column} = btrim(${column})`;

export const consentText = pgTable(
  'consent_text',
  {
    tenantId: tenantId(),
    id: id(),
    kind: text('kind').$type<DentalConsentKind>().notNull(),
    /** 1, 2, 3 … of every row of the kind: the form's `expectVersion`. */
    seq: integer('seq').notNull(),
    /** Of the texts alone; null: the one before was archived, and the row has no words. */
    version: integer('version'),
    title: text('title'),
    /** The contract's `ConsentParts`. */
    parts: jsonb('parts').$type<Record<string, string>>(),
    statement: text('statement'),
    createdBy: uuid('created_by').notNull(),
    createdAt: at('created_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'consent_text_pkey', columns: [t.tenantId, t.id] }),
    unique('consent_text_tenant_id_kind_seq_key').on(t.tenantId, t.kind, t.seq),
    unique('consent_text_tenant_id_kind_version_key').on(t.tenantId, t.kind, t.version),
    check(
      'consent_text_check',
      sql`${t.kind} in (${words(DENTAL_CONSENT_KINDS)}) and ${t.seq} >= 1 and (${t.version} is null or ${t.version} between 1 and ${t.seq}) and num_nulls(${t.version}, ${t.title}, ${t.parts}, ${t.statement}) in (0, 4)`,
    ),
    check(
      'consent_text_words_check',
      sql`(${t.title} is null or (${typed(t.title, 120)})) and (${t.statement} is null or (${typed(t.statement, 1000)})) and (${t.parts} is null or (jsonb_typeof(${t.parts}) = 'object' and octet_length(${t.parts}::text) <= 65536))`,
    ),
  ],
);

export const dentalConsent = pgTable(
  'dental_consent',
  {
    tenantId: tenantId(),
    id: id(),
    patientId: uuid('patient_id').notNull(),
    /** The chart it was made on, once a merge moved it. */
    fromPatientId: uuid('from_patient_id'),
    branchId: uuid('branch_id').notNull(),
    /** Who started it: they alone cancel it. */
    dentistMemberId: uuid('dentist_member_id').notNull(),
    kind: text('kind').$type<DentalConsentKind>().notNull(),
    state: text('state').$type<DentalConsentStateName>().notNull().default('draft'),
    version: integer('version').notNull().default(1),
    /** The contract's `ConsentWords`, frozen; null: on a paper form of the clinic's own. */
    words: jsonb('words').$type<Record<string, unknown>>(),
    /** The clinic's own text the words came from; null: Shifa's, or none. */
    textId: uuid('text_id'),
    line: text('line'),
    /** The hand-over of the device in force: what the locked session holds. */
    handOverId: uuid('hand_over_id'),
    /** «لا أريد التوقيع الآن», in the hand-over in force. */
    leftAt: at('left_at'),
    /** Who handed the device over, or attached the paper. */
    presentMemberId: uuid('present_member_id'),
    signerName: text('signer_name'),
    /** Null: the patient. */
    signerRelation: text('signer_relation').$type<SignerRelationName>(),
    signerReason: text('signer_reason').$type<SignerReasonName>(),
    /** When it was signed on the screen, or the paper recorded. */
    signedAt: at('signed_at'),
    /** The branch's day of it; of a paper, the day written on it. */
    signedOn: date('signed_on'),
    /** Of a consent signed on the screen, or of a refusal the patient signed. */
    signatureFileId: uuid('signature_file_id'),
    /** The signed paper. */
    photoId: uuid('photo_id'),
    documentId: uuid('document_id'),
    /** A refusal, or a withdrawal of what was signed. */
    saidOn: date('said_on'),
    saidAt: at('said_at'),
    saidBy: uuid('said_by'),
    saidReason: text('said_reason'),
    cancelledOn: date('cancelled_on'),
    cancelledAt: at('cancelled_at'),
    cancelledBy: uuid('cancelled_by'),
    cancelReason: text('cancel_reason'),
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'dental_consent_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_consent_tenant_id_document_id_key').on(t.tenantId, t.documentId),
    unique('dental_consent_tenant_id_signature_file_id_key').on(t.tenantId, t.signatureFileId),
    unique('dental_consent_tenant_id_hand_over_id_key').on(t.tenantId, t.handOverId),
    index('dental_consent_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    index('dental_consent_tenant_id_text_id_idx').on(t.tenantId, t.textId),
    /** One sheet of paper is the signature of one consent. */
    uniqueIndex('dental_consent_tenant_id_photo_id_key')
      .on(t.tenantId, t.photoId)
      .where(sql`${t.state} <> 'cancelled'`),
    foreignKey({
      name: 'dental_consent_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'dental_consent_from_patient_fk',
      columns: [t.tenantId, t.fromPatientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'dental_consent_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'dental_consent_dentist_fk',
      columns: [t.tenantId, t.dentistMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'dental_consent_present_fk',
      columns: [t.tenantId, t.presentMemberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'dental_consent_text_fk',
      columns: [t.tenantId, t.textId],
      foreignColumns: [consentText.tenantId, consentText.id],
    }),
    foreignKey({
      name: 'dental_consent_signature_fk',
      columns: [t.tenantId, t.signatureFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    foreignKey({
      name: 'dental_consent_photo_fk',
      columns: [t.tenantId, t.photoId],
      foreignColumns: [attachment.tenantId, attachment.id],
    }),
    foreignKey({
      name: 'dental_consent_document_fk',
      columns: [t.tenantId, t.documentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    check(
      'dental_consent_check',
      sql`${t.kind} in (${words(DENTAL_CONSENT_KINDS)}) and ${t.state} in (${words(DENTAL_CONSENT_STATES)}) and ${t.version} >= 1 and (${t.line} is null or (${typed(t.line, 500)})) and (${t.words} is null or (jsonb_typeof(${t.words}) = 'object' and octet_length(${t.words}::text) <= 65536)) and (${t.textId} is null or ${t.words} is not null)`,
    ),
    check(
      'dental_consent_signer_check',
      sql`(${t.signerName} is null or (${typed(t.signerName, 120)})) and (${t.signerRelation} is null or (${t.signerName} is not null and ${t.signerRelation} in (${words(SIGNER_RELATIONS)}))) and (${t.signerReason} is null or (${t.signerRelation} is not null and ${t.signerReason} in (${words(SIGNER_REASONS)}))) and (${t.signatureFileId} is null or ${t.signerName} is not null)`,
    ),
    check(
      'dental_consent_acts_check',
      sql`num_nulls(${t.signedAt}, ${t.signedOn}, ${t.presentMemberId}) in (0, 2, 3) and (${t.signedAt} is null) = (${t.signedOn} is null) and num_nulls(${t.saidOn}, ${t.saidAt}, ${t.saidBy}) in (0, 3) and (${t.saidReason} is null or (${t.saidAt} is not null and ${typed(t.saidReason, 500)})) and num_nulls(${t.cancelledOn}, ${t.cancelledAt}, ${t.cancelledBy}, ${t.cancelReason}) in (0, 4) and (${t.cancelReason} is null or (${typed(t.cancelReason, 500)}))`,
    ),
    check(
      'dental_consent_state_check',
      sql`(${t.cancelledAt} is not null) = (${t.state} = 'cancelled') and case ${t.state} when 'draft' then num_nonnulls(${t.signedAt}, ${t.saidAt}, ${t.documentId}, ${t.signatureFileId}, ${t.photoId}) = 0 when 'with_patient' then num_nonnulls(${t.signedAt}, ${t.saidAt}, ${t.documentId}, ${t.signatureFileId}, ${t.photoId}) = 0 and num_nulls(${t.handOverId}, ${t.presentMemberId}, ${t.words}) = 0 when 'signed' then num_nulls(${t.signedAt}, ${t.documentId}, ${t.signatureFileId}, ${t.words}) = 0 and num_nonnulls(${t.saidAt}, ${t.photoId}) = 0 when 'on_paper' then num_nulls(${t.signedAt}, ${t.documentId}, ${t.photoId}) = 0 and num_nonnulls(${t.saidAt}, ${t.signatureFileId}) = 0 when 'refused' then ${t.saidAt} is not null and num_nonnulls(${t.signedAt}, ${t.photoId}) = 0 and (${t.documentId} is null) = (${t.signatureFileId} is null) when 'withdrawn' then num_nulls(${t.signedAt}, ${t.saidAt}, ${t.documentId}) = 0 and num_nonnulls(${t.signatureFileId}, ${t.photoId}) = 1 else true end`,
    ),
  ],
);

export const dentalConsentItem = pgTable(
  'dental_consent_item',
  {
    tenantId: tenantId(),
    id: id(),
    consentId: uuid('consent_id').notNull(),
    position: integer('position').notNull(),
    /** Of a plan, offered or in its draft (so no foreign key). */
    planItemId: uuid('plan_item_id'),
    /** `tooth_event.record_id`. */
    recordIds: uuid('record_ids').array().notNull(),
    name: text('name').notNull(),
    teeth: integer('teeth').array().notNull(),
    area: text('area').$type<ToothAreaName>(),
    /** The kind of consent it needed then; null: none. */
    kind: text('kind').$type<DentalConsentKind>(),
  },
  (t) => [
    primaryKey({ name: 'dental_consent_item_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('dental_consent_item_tenant_id_consent_id_position_key').on(
      t.tenantId,
      t.consentId,
      t.position,
    ),
    foreignKey({
      name: 'dental_consent_item_consent_fk',
      columns: [t.tenantId, t.consentId],
      foreignColumns: [dentalConsent.tenantId, dentalConsent.id],
    }),
    check(
      'dental_consent_item_check',
      sql`${t.position} between 0 and 99 and ${typed(t.name, 200)} and cardinality(${t.teeth}) <= 52 and cardinality(${t.recordIds}) <= 52 and (${t.planItemId} is not null or cardinality(${t.recordIds}) > 0) and (${t.area} is null or ${t.area} in (${words(TOOTH_AREAS)})) and (${t.kind} is null or ${t.kind} in (${words(DENTAL_CONSENT_KINDS)}))`,
    ),
  ],
);

export const dentalDoneConsent = pgTable(
  'dental_done_consent',
  {
    tenantId: tenantId(),
    id: id(),
    doneId: uuid('done_id').notNull(),
    /** The command of the chart that recorded it. */
    commandId: uuid('command_id').notNull(),
    kind: text('kind').$type<DentalConsentKind>().notNull(),
    word: text('word').$type<ConsentKeptWordName>().notNull(),
    /** The one the word speaks of, and its day; null with `none`. */
    consentId: uuid('consent_id'),
    consentOn: date('consent_on'),
    /** «متابعة دون موافقة»: told and went on. False: recorded where nobody could be asked. */
    wentOn: boolean('went_on').notNull(),
    createdBy: uuid('created_by').notNull(),
    createdAt: at('created_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'dental_done_consent_pkey', columns: [t.tenantId, t.id] }),
    unique('dental_done_consent_tenant_id_done_id_command_id_key').on(
      t.tenantId,
      t.doneId,
      t.commandId,
    ),
    index('dental_done_consent_tenant_id_consent_id_idx').on(t.tenantId, t.consentId),
    foreignKey({
      name: 'dental_done_consent_done_fk',
      columns: [t.tenantId, t.doneId],
      foreignColumns: [dentalDone.tenantId, dentalDone.id],
    }),
    foreignKey({
      name: 'dental_done_consent_consent_fk',
      columns: [t.tenantId, t.consentId],
      foreignColumns: [dentalConsent.tenantId, dentalConsent.id],
    }),
    check(
      'dental_done_consent_check',
      sql`${t.kind} in (${words(DENTAL_CONSENT_KINDS)}) and ${t.word} in (${words(CONSENT_KEPT_WORDS)}) and (${t.word} = 'none') = (${t.consentId} is null) and (${t.consentId} is null) = (${t.consentOn} is null)`,
    ),
  ],
);
