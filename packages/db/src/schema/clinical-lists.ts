// The platform's clinical lists (spec A-07 criteria 12, 60; slice A-07-04): diagnoses, common
// allergens, platform phrases and vital ranges, and since A-08-02 the drugs, Shifa's prescription
// templates and the reports' wording, since B-01-03 the diagnoses of the tooth card, since B-02-09 the
// texts of consents. Their versions and content live in code
// (@shifa/clinical-templates); these global tables hold what the super admin decided about them.
// * clinical_list_review: the clinical review of one version, recorded once and never changed; of the
//   consents' texts two, a dentist's and a lawyer's.
// * clinical_list_change: append-only; every enabling and hiding with its reason. A list's newest
//   row is its state for every clinic: `enable` makes `version` live, `hide` takes it from them.
// No clinic data. shifa_platform writes both, only in their own actions; shifa_app reads which
// version is live and who reviewed it, never who recorded it or why (custom migration).
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

/** Lists of medicines and reports (A-08-02): their review names a pharmacist or a doctor. */
const ROLE_LISTS = ['drugs', 'rx_templates', 'report_wording'] as const;
export const CLINICAL_LISTS = [
  'diagnoses',
  'allergens',
  'phrases',
  'vital_ranges',
  ...ROLE_LISTS,
  'dental_diagnoses',
  'consent_texts',
] as const;
export type ClinicalListName = (typeof CLINICAL_LISTS)[number];
const SINGLE_REVIEWERS = ['pharmacist', 'doctor'] as const;
/** The two who review the consents' texts (B-02-09): one of each, for every version. */
export const CONSENT_REVIEWERS = ['dentist', 'lawyer'] as const;
export const REVIEWER_ROLES = [...SINGLE_REVIEWERS, ...CONSENT_REVIEWERS] as const;
export type ReviewerRoleName = (typeof REVIEWER_ROLES)[number];
export const CLINICAL_LIST_ACTIONS = ['enable', 'hide'] as const;
export type ClinicalListActionName = (typeof CLINICAL_LIST_ACTIONS)[number];

const at = (name: string) => timestamp(name, { withTimezone: true });

export const clinicalListReview = pgTable(
  'clinical_list_review',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    listKey: text('list_key').$type<ClinicalListName>().notNull(),
    version: text('version').notNull(),
    /** The clinical reviewer, as clinics see it. */
    reviewerName: text('reviewer_name').notNull(),
    /** Their profession, asked since A-08-02 (spec A-08 criterion 57). */
    reviewerRole: text('reviewer_role').$type<ReviewerRoleName>(),
    reviewedOn: date('reviewed_on').notNull(),
    note: text('note'),
    /** The super admin who recorded it (no foreign key), and their name then. */
    recordedBy: uuid('recorded_by').notNull(),
    recordedByName: text('recorded_by_name').notNull(),
    recordedAt: at('recorded_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'clinical_list_review_pkey', columns: [t.id] }),
    uniqueIndex('clinical_list_review_list_key_version_key')
      .on(t.listKey, t.version)
      .where(sql`${t.listKey} <> 'consent_texts'`),
    uniqueIndex('clinical_list_review_list_key_version_reviewer_role_key')
      .on(t.listKey, t.version, t.reviewerRole)
      .where(sql`${t.listKey} = 'consent_texts'`),
    check('clinical_list_review_list_key_check', sql`${t.listKey} in (${words(CLINICAL_LISTS)})`),
    check(
      'clinical_list_review_check',
      sql`char_length(${t.version}) between 1 and 20 and char_length(${t.reviewerName}) between 1 and 120 and char_length(${t.note}) <= 500`,
    ),
    check(
      'clinical_list_review_reviewer_role_check',
      sql`case when ${t.listKey} = 'consent_texts' then ${t.reviewerRole} is not null and ${t.reviewerRole} in (${words(CONSENT_REVIEWERS)}) when ${t.reviewerRole} is null then ${t.listKey} not in (${words(ROLE_LISTS)}) else ${t.reviewerRole} in (${words(SINGLE_REVIEWERS)}) end`,
    ),
  ],
);

export const clinicalListChange = pgTable(
  'clinical_list_change',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    listKey: text('list_key').$type<ClinicalListName>().notNull(),
    /** 1, 2, 3 … within the list: its order, and what makes two changes at once refuse one. */
    seq: integer('seq').notNull(),
    action: text('action').$type<ClinicalListActionName>().notNull(),
    /** The version enabled, or the one hidden. */
    version: text('version').notNull(),
    reason: text('reason').notNull(),
    changedBy: uuid('changed_by').notNull(),
    changedByName: text('changed_by_name').notNull(),
    at: at('at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'clinical_list_change_pkey', columns: [t.id] }),
    unique('clinical_list_change_list_key_seq_key').on(t.listKey, t.seq),
    check('clinical_list_change_list_key_check', sql`${t.listKey} in (${words(CLINICAL_LISTS)})`),
    check(
      'clinical_list_change_action_check',
      sql`${t.action} in (${words(CLINICAL_LIST_ACTIONS)})`,
    ),
    check(
      'clinical_list_change_check',
      sql`${t.seq} >= 1 and char_length(${t.version}) between 1 and 20 and char_length(${t.reason}) between 10 and 500`,
    ),
  ],
);
