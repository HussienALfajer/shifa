// Diagnoses and the chart's problem list (spec A-07 criteria 11–13, 39, 60; slice A-07-04). Tenant
// tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom
// migration), an isolation case each. A diagnosis is either an item of the platform's curated list
// (its code and the list version it was chosen from, whose names are read from
// @shifa/clinical-templates, where a published version never changes) or free text.
// * visit_diagnosis: a visit's diagnoses, changed and removed while it is a draft.
// * visit_diagnosis_revision: append-only; what a change or a removal replaced.
// * chart_problem: the chart's problem list; signing adds to it (A-07-07), a doctor resolves a
//   problem with a date. Never deleted.
// * doctor_diagnosis_favourite: a doctor's own favourites in this clinic («مفضلتي»).
// Every one is the patient's record (a favourite is the doctor's): never in audit data, logs,
// errors or signals.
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
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { createdAt } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const DIAGNOSIS_KINDS = ['list', 'free_text'] as const;
export type DiagnosisKindName = (typeof DIAGNOSIS_KINDS)[number];
export const LATERALITIES = ['right', 'left', 'both'] as const;
export type LateralityName = (typeof LATERALITIES)[number];
export const CERTAINTIES = ['confirmed', 'provisional'] as const;
export type CertaintyName = (typeof CERTAINTIES)[number];
export const DIAGNOSIS_STATUSES = ['active', 'resolved'] as const;
export type DiagnosisStatusName = (typeof DIAGNOSIS_STATUSES)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

/** What is diagnosed: a code of a list version, or free text. */
export const named = () => ({
  kind: text('kind').$type<DiagnosisKindName>().notNull(),
  code: text('code'),
  listVersion: text('list_version'),
  text: text('text'),
});
/** How: the side and how sure. */
export const qualified = () => ({
  laterality: text('laterality').$type<LateralityName>(),
  certainty: text('certainty').$type<CertaintyName>().notNull(),
});

interface Named {
  kind: ReturnType<typeof text>;
  code: ReturnType<typeof text>;
  listVersion: ReturnType<typeof text>;
  text: ReturnType<typeof text>;
}
export const namedRule = (t: { [K in keyof Named]: unknown }) =>
  sql`case ${t.kind} when 'list' then ${t.code} ~ '^[A-Z][0-9]{2}(\\.[0-9])?$' and char_length(${t.listVersion}) between 1 and 20 and ${t.text} is null when 'free_text' then ${t.code} is null and ${t.listVersion} is null and char_length(${t.text}) between 1 and 200 else false end is true`;
export const qualifiedRule = (t: { laterality: unknown; certainty: unknown }) =>
  sql`(${t.laterality} is null or ${t.laterality} in (${words(LATERALITIES)})) and ${t.certainty} in (${words(CERTAINTIES)})`;

export const visitDiagnosis = pgTable(
  'visit_diagnosis',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    ...named(),
    ...qualified(),
    status: text('status').$type<DiagnosisStatusName>().notNull().default('active'),
    version: integer('version').notNull().default(1),
    /** User ids (audit actors; no foreign key). */
    addedBy: uuid('added_by').notNull(),
    addedAt: at('added_at').notNull(),
    savedBy: uuid('saved_by').notNull(),
    savedAt: at('saved_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_diagnosis_pkey', columns: [t.tenantId, t.id] }),
    index('visit_diagnosis_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    uniqueIndex('visit_diagnosis_tenant_id_visit_id_code_key')
      .on(t.tenantId, t.visitId, t.code)
      .where(sql`${t.code} is not null`),
    // «آخر ما استعملت»: what a doctor added lately.
    index('visit_diagnosis_tenant_id_added_by_added_at_idx').on(t.tenantId, t.addedBy, t.addedAt),
    foreignKey({
      name: 'visit_diagnosis_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check('visit_diagnosis_named_check', namedRule(t)),
    check('visit_diagnosis_qualified_check', qualifiedRule(t)),
    check(
      'visit_diagnosis_check',
      sql`${t.status} in (${words(DIAGNOSIS_STATUSES)}) and ${t.version} >= 1`,
    ),
  ],
);

export const visitDiagnosisRevision = pgTable(
  'visit_diagnosis_revision',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    /** No foreign key: the row it was may be removed. */
    diagnosisId: uuid('diagnosis_id').notNull(),
    version: integer('version').notNull(),
    ...named(),
    ...qualified(),
    status: text('status').$type<DiagnosisStatusName>().notNull(),
    savedBy: uuid('saved_by').notNull(),
    savedAt: at('saved_at').notNull(),
    /** Removed from the visit rather than changed. */
    removed: boolean('removed').notNull(),
    replacedBy: uuid('replaced_by').notNull(),
    replacedAt: at('replaced_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'visit_diagnosis_revision_pkey', columns: [t.tenantId, t.id] }),
    unique('visit_diagnosis_revision_tenant_id_diagnosis_version_key').on(
      t.tenantId,
      t.diagnosisId,
      t.version,
    ),
    index('visit_diagnosis_revision_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    foreignKey({
      name: 'visit_diagnosis_revision_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check('visit_diagnosis_revision_check', sql`${t.version} >= 1`),
  ],
);

export const chartProblem = pgTable(
  'chart_problem',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    patientId: uuid('patient_id').notNull(),
    ...named(),
    ...qualified(),
    /** The signed visit that put it on the chart, and that visit's date in its branch. */
    fromVisitId: uuid('from_visit_id').notNull(),
    since: date('since').notNull(),
    /** Resolved: all three, or none while the problem is active. */
    resolvedOn: date('resolved_on'),
    resolvedBy: uuid('resolved_by'),
    resolvedAt: at('resolved_at'),
    resolvedNote: text('resolved_note'),
    /** The same problem of the kept chart, after a merge: only that one is shown (A-07-05). */
    combinedIntoId: uuid('combined_into_id'),
    version: integer('version').notNull().default(1),
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'chart_problem_pkey', columns: [t.tenantId, t.id] }),
    index('chart_problem_tenant_id_patient_id_idx').on(t.tenantId, t.patientId),
    foreignKey({
      name: 'chart_problem_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    foreignKey({
      name: 'chart_problem_visit_fk',
      columns: [t.tenantId, t.fromVisitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'chart_problem_combined_into_fk',
      columns: [t.tenantId, t.combinedIntoId],
      foreignColumns: [t.tenantId, t.id],
    }),
    check('chart_problem_named_check', namedRule(t)),
    check('chart_problem_qualified_check', qualifiedRule(t)),
    check(
      'chart_problem_resolved_check',
      sql`num_nulls(${t.resolvedOn}, ${t.resolvedBy}, ${t.resolvedAt}) in (0, 3) and (${t.resolvedNote} is null or ${t.resolvedOn} is not null) and char_length(${t.resolvedNote}) <= 200 and ${t.version} >= 1`,
    ),
  ],
);

export const doctorDiagnosisFavourite = pgTable(
  'doctor_diagnosis_favourite',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    memberId: uuid('member_id').notNull(),
    ...named(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'doctor_diagnosis_favourite_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('doctor_diagnosis_favourite_tenant_id_member_id_code_key')
      .on(t.tenantId, t.memberId, t.code)
      .where(sql`${t.code} is not null`),
    index('doctor_diagnosis_favourite_tenant_id_member_id_idx').on(t.tenantId, t.memberId),
    foreignKey({
      name: 'doctor_diagnosis_favourite_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check('doctor_diagnosis_favourite_named_check', namedRule(t)),
  ],
);
