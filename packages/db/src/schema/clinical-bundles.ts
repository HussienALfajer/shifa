// «باقات الخطة» (spec A-08 criteria 17, 18, 45, 46; slice A-08-05). Tenant tables: tenant_id leads
// every key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation
// case each.
// * plan_bundle: a doctor's own set of diagnoses, prescription lines, advice and a follow-up under a
//   name, never of a patient. `shared` lets the clinic's other doctors use and copy it; only its
//   owner changes or deletes it.
// * plan_bundle_application: what one application of a bundle added to a visit, so it can be undone
//   whole and never by guessing. The bundle and the prescription are named without a key: either
//   may be deleted while the visit keeps what was added. Only its undoing is written later.
// `advice` and what was added are the patient's record: never in audit data, logs, errors or signals.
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
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const BUNDLE_FOLLOW_UPS = ['1w', '2w', '1m', '3m'] as const;
export type BundleFollowUpName = (typeof BUNDLE_FOLLOW_UPS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const planBundle = pgTable(
  'plan_bundle',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    memberId: uuid('member_id').notNull(),
    name: text('name').notNull(),
    /** The name folded (Arabic spelling, case, spaces) by the API: once per doctor. */
    matchKey: text('match_key').notNull(),
    shared: boolean('shared').notNull(),
    /** The contract's `BundleDiagnosisInput`, each with an id of its own. */
    diagnoses: jsonb('diagnoses').$type<Record<string, unknown>[]>().notNull(),
    /** As a template's lines, each with an id of its own. */
    lines: jsonb('lines').$type<Record<string, unknown>[]>().notNull(),
    advice: text('advice'),
    followUp: text('follow_up').$type<BundleFollowUpName>(),
    useCount: integer('use_count').notNull().default(0),
    lastUsedAt: at('last_used_at'),
    version: integer('version').notNull().default(1),
    createdAt: at('created_at').notNull(),
    updatedAt: at('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'plan_bundle_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('plan_bundle_tenant_id_member_id_match_key_key').on(
      t.tenantId,
      t.memberId,
      t.matchKey,
    ),
    index('plan_bundle_tenant_id_shared_idx').on(t.tenantId).where(sql`${t.shared}`),
    foreignKey({
      name: 'plan_bundle_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'plan_bundle_check',
      sql`char_length(${t.name}) between 1 and 80 and char_length(${t.matchKey}) between 1 and 200 and ${t.version} >= 1 and ${t.useCount} >= 0 and (${t.useCount} = 0) = (${t.lastUsedAt} is null)`,
    ),
    check(
      'plan_bundle_parts_check',
      sql`jsonb_typeof(${t.diagnoses}) = 'array' and jsonb_array_length(${t.diagnoses}) <= 10 and octet_length(${t.diagnoses}::text) <= 32768 and jsonb_typeof(${t.lines}) = 'array' and jsonb_array_length(${t.lines}) <= 15 and octet_length(${t.lines}::text) <= 65536 and (${t.advice} is null or char_length(${t.advice}) between 1 and 2000) and (${t.followUp} is null or ${t.followUp} in (${words(BUNDLE_FOLLOW_UPS)}))`,
    ),
    // Never an empty one.
    check(
      'plan_bundle_any_check',
      sql`jsonb_array_length(${t.diagnoses}) + jsonb_array_length(${t.lines}) + num_nonnulls(${t.advice}, ${t.followUp}) > 0`,
    ),
  ],
);

export const planBundleApplication = pgTable(
  'plan_bundle_application',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    bundleId: uuid('bundle_id').notNull(),
    /** The bundle's name then. */
    bundleName: text('bundle_name').notNull(),
    /** The visit's diagnoses it added; one there already is not named. */
    diagnosisIds: uuid('diagnosis_ids').array().notNull(),
    /** What was put after the plan's words, its line break included. */
    planAdded: text('plan_added'),
    /** The draft its lines joined, and whether it began that draft. */
    prescriptionId: uuid('prescription_id'),
    prescriptionBegun: boolean('prescription_begun').notNull().default(false),
    /** `[{ id, hash }]`: each line it added, and what it said, so a changed one is known. */
    lines: jsonb('lines').$type<{ id: string; hash: string }[]>().notNull(),
    followUp: text('follow_up').$type<BundleFollowUpName>(),
    followUpOn: date('follow_up_on'),
    appliedAt: at('applied_at').notNull(),
    appliedBy: uuid('applied_by').notNull(),
    undoneAt: at('undone_at'),
    undoneBy: uuid('undone_by'),
  },
  (t) => [
    primaryKey({ name: 'plan_bundle_application_pkey', columns: [t.tenantId, t.id] }),
    index('plan_bundle_application_tenant_id_visit_id_applied_at_idx').on(
      t.tenantId,
      t.visitId,
      t.appliedAt,
    ),
    // A-12-02: the follow-ups suggested for a period (nobody booked them)
    index('plan_bundle_application_tenant_id_follow_up_on_idx')
      .on(t.tenantId, t.followUpOn)
      .where(sql`${t.followUpOn} is not null and ${t.undoneAt} is null`),
    foreignKey({
      name: 'plan_bundle_application_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check(
      'plan_bundle_application_check',
      sql`char_length(${t.bundleName}) between 1 and 80 and cardinality(${t.diagnosisIds}) <= 10 and jsonb_typeof(${t.lines}) = 'array' and jsonb_array_length(${t.lines}) <= 15 and (jsonb_array_length(${t.lines}) = 0) = (${t.prescriptionId} is null) and (${t.prescriptionId} is not null or not ${t.prescriptionBegun}) and (${t.planAdded} is null or char_length(${t.planAdded}) between 1 and 2010) and (${t.followUp} is null) = (${t.followUpOn} is null) and (${t.followUp} is null or ${t.followUp} in (${words(BUNDLE_FOLLOW_UPS)})) and (${t.undoneAt} is null) = (${t.undoneBy} is null)`,
    ),
  ],
);
