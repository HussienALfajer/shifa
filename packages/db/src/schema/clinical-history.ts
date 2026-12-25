// The chart's history (spec A-07 criteria 14, 15, 46, 49–51; slice A-07-05). Tenant tables:
// tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case each.
// * history_item: an allergy, chronic disease, medication, surgery, family or social note,
//   pregnancy, or the statement «لا حساسية معروفة» (its own type, at most one active on a chart).
//   Changed in place, ended with a reason, never deleted. `fields` holds what its type has, so a
//   medication can gain a catalogue id (A-08) without a new column.
// * history_item_revision: append-only; what a change replaced.
// * history_review: append-only; each «راجعتُه اليوم».
// A merge combines an item both charts hold alike: one stays, the other points at it
// (`combined_into_id`) and is shown as its second source.
// Every one is the patient's record: never in audit data, logs, errors or signals.
import { sql } from 'drizzle-orm';
import {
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
import { patient } from './patients.ts';
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const HISTORY_ITEM_TYPES = [
  'allergy',
  'chronic',
  'medication',
  'surgery',
  'family',
  'social',
  'pregnancy',
  'no_known_allergy',
  // A-11b-04: told by the patient in the app, or written at the clinic
  'blood_group',
] as const;
export type HistoryItemTypeName = (typeof HISTORY_ITEM_TYPES)[number];
export const HISTORY_SOURCES = ['clinic', 'self_reported'] as const;
export type HistorySourceName = (typeof HISTORY_SOURCES)[number];

/** What an item says; its type decides which are there (@shifa/contracts checks them). */
export interface HistoryItemFields {
  agent?: string;
  reaction?: string;
  severity?: 'mild' | 'moderate' | 'severe';
  /** A chronic disease of the diagnosis list: its code and the version it was chosen from. */
  code?: string;
  listVersion?: string;
  text?: string;
  sinceYear?: number;
  name?: string;
  dose?: string;
  anticoagulant?: boolean;
  year?: number;
  expectedDate?: string;
  /**
   * A medication added by issuing a prescription (A-08-03): its drug, of the platform's list by id
   * or of the clinic's by its row, and the issued document. Set by the API, never typed.
   */
  drugId?: string;
  clinicDrugId?: string;
  documentId?: string;
}

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });
const fields = () => jsonb('fields').$type<HistoryItemFields>().notNull();
const fieldsRule = (column: unknown) =>
  sql`jsonb_typeof(${column}) = 'object' and char_length(${column}::text) <= 4000`;

export const historyItem = pgTable(
  'history_item',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    patientId: uuid('patient_id').notNull(),
    /** The chart it was first recorded on, once a merge moved it. */
    fromPatientId: uuid('from_patient_id'),
    /** When a merge last moved it: a review of the kept chart before then did not see it. */
    joinedAt: at('joined_at'),
    type: text('type').$type<HistoryItemTypeName>().notNull(),
    fields: fields(),
    /** «تنبيه». */
    flagged: boolean('flagged').notNull().default(false),
    source: text('source').$type<HistorySourceName>().notNull().default('clinic'),
    /** User ids (audit actors; no foreign key). */
    recordedBy: uuid('recorded_by').notNull(),
    recordedAt: at('recorded_at').notNull(),
    savedBy: uuid('saved_by').notNull(),
    savedAt: at('saved_at').notNull(),
    /** «أكّده»: the doctor who confirmed what the patient said. */
    confirmedBy: uuid('confirmed_by'),
    confirmedAt: at('confirmed_at'),
    /** «لم يعد قائماً»: the day, who and when; the reason, but for the allergy statement. */
    endedOn: date('ended_on'),
    endedBy: uuid('ended_by'),
    endedAt: at('ended_at'),
    endedReason: text('ended_reason'),
    /** The same item of the kept chart, after a merge. */
    combinedIntoId: uuid('combined_into_id'),
    /** How often its fields or flag were changed. */
    revisions: integer('revisions').notNull().default(0),
    version: integer('version').notNull().default(1),
  },
  (t) => [
    primaryKey({ name: 'history_item_pkey', columns: [t.tenantId, t.id] }),
    index('history_item_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    uniqueIndex('history_item_tenant_id_patient_id_no_known_allergy_key')
      .on(t.tenantId, t.patientId)
      .where(
        sql`${t.type} = 'no_known_allergy' and ${t.endedOn} is null and ${t.combinedIntoId} is null`,
      ),
    foreignKey({
      name: 'history_item_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'history_item_from_patient_fk',
      columns: [t.tenantId, t.fromPatientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'history_item_combined_into_fk',
      columns: [t.tenantId, t.combinedIntoId],
      foreignColumns: [t.tenantId, t.id],
    }),
    check(
      'history_item_check',
      sql`${t.type} in (${words(HISTORY_ITEM_TYPES)}) and ${t.source} in (${words(HISTORY_SOURCES)}) and ${t.version} >= 1 and ${t.revisions} >= 0 and ${t.combinedIntoId} is distinct from ${t.id}`,
    ),
    check('history_item_fields_check', fieldsRule(t.fields)),
    check(
      'history_item_confirmed_check',
      sql`num_nulls(${t.confirmedBy}, ${t.confirmedAt}) in (0, 2)`,
    ),
    check(
      'history_item_ended_check',
      sql`num_nulls(${t.endedOn}, ${t.endedBy}, ${t.endedAt}) in (0, 3) and case when ${t.endedOn} is null then ${t.endedReason} is null when ${t.type} = 'no_known_allergy' then char_length(coalesce(${t.endedReason}, '')) <= 200 else char_length(coalesce(${t.endedReason}, '')) between 1 and 200 end`,
    ),
  ],
);

export const historyItemRevision = pgTable(
  'history_item_revision',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    itemId: uuid('item_id').notNull(),
    version: integer('version').notNull(),
    fields: fields(),
    flagged: boolean('flagged').notNull(),
    savedBy: uuid('saved_by').notNull(),
    savedAt: at('saved_at').notNull(),
    replacedBy: uuid('replaced_by').notNull(),
    replacedAt: at('replaced_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'history_item_revision_pkey', columns: [t.tenantId, t.id] }),
    unique('history_item_revision_tenant_id_item_id_version_key').on(
      t.tenantId,
      t.itemId,
      t.version,
    ),
    foreignKey({
      name: 'history_item_revision_item_fk',
      columns: [t.tenantId, t.itemId],
      foreignColumns: [historyItem.tenantId, historyItem.id],
    }),
    check('history_item_revision_check', sql`${t.version} >= 1 and ${fieldsRule(t.fields)}`),
  ],
);

export const historyReview = pgTable(
  'history_review',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** The chart as reviewed: a merge leaves it there, since the kept history gains items. */
    patientId: uuid('patient_id').notNull(),
    reviewedOn: date('reviewed_on').notNull(),
    reviewedBy: uuid('reviewed_by').notNull(),
    reviewedAt: at('reviewed_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'history_review_pkey', columns: [t.tenantId, t.id] }),
    index('history_review_tenant_id_patient_id_reviewed_at_idx').on(
      t.tenantId,
      t.patientId,
      t.reviewedAt,
    ),
    foreignKey({
      name: 'history_review_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
  ],
);
