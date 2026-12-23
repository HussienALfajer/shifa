// Vitals and the clinic's clinical settings (spec A-07 criteria 8–10, 43, 44, 56; slice A-07-03).
// Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant policy
// (custom migration), an isolation case each.
// * vital_set: one set of a visit, exact decimals, with what was derived when it was recorded (BMI
//   with its formula version, each value's mark, the ranges that marked it), so a later change of
//   ranges or formula never changes a past reading. Corrected in place while the visit is a draft.
// * vital_set_revision: append-only; the values a correction replaced, with their marks.
// * vital_range: the clinic's own range of a vital in an age band over the platform's (versions in
//   @shifa/clinical-templates); both bounds null once restored to the default. Never deleted.
// * clinical_setup: one row per clinic: the settings' version (409 `stale`), who saved last, and the
//   platform ranges' version the clinic follows until its owner accepts a newer one.
// Values are the patient's record: never in audit data, logs, errors or signals.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const VITAL_AGE_BANDS = ['infant', 'child', 'adult'] as const;
export type VitalAgeBand = (typeof VITAL_AGE_BANDS)[number];
export const RANGE_VITALS = [
  'systolic',
  'diastolic',
  'pulse',
  'temperature',
  'spo2',
  'bmi',
] as const;
export type RangeVital = (typeof RANGE_VITALS)[number];
export const BMI_CATEGORIES = ['underweight', 'normal', 'overweight', 'obese'] as const;
export type BmiCategoryName = (typeof BMI_CATEGORIES)[number];
export type VitalMarkName = 'normal' | 'high' | 'low' | 'unclassified';

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

/** The measured values, NUMERIC with each vital's places; at least one is present. */
const values = () => ({
  systolic: numeric('systolic', { precision: 3, scale: 0 }),
  diastolic: numeric('diastolic', { precision: 3, scale: 0 }),
  pulse: numeric('pulse', { precision: 3, scale: 0 }),
  temperature: numeric('temperature', { precision: 3, scale: 1 }),
  weight: numeric('weight', { precision: 4, scale: 1 }),
  height: numeric('height', { precision: 3, scale: 0 }),
  spo2: numeric('spo2', { precision: 3, scale: 0 }),
});

/** What the values gave when they were saved. */
const derived = () => ({
  /** From this set's weight and height, by `bmi_formula_version`. */
  bmi: numeric('bmi', { precision: 6, scale: 1 }),
  bmiFormulaVersion: integer('bmi_formula_version'),
  bmiCategory: text('bmi_category').$type<BmiCategoryName>(),
  /** The patient's band when measured. */
  ageBand: text('age_band').$type<VitalAgeBand>().notNull(),
  /** The mark of each value present and of the BMI. */
  marks: jsonb('marks').$type<Partial<Record<RangeVital, VitalMarkName>>>().notNull(),
  /** Which ranges gave the marks: the platform's version, or the settings' version. */
  rangeSource: text('range_source').$type<'platform' | 'clinic'>().notNull(),
  rangeVersion: text('range_version').notNull(),
});

export const vitalSet = pgTable(
  'vital_set',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    visitId: uuid('visit_id').notNull(),
    takenAt: at('taken_at').notNull(),
    ...values(),
    ...derived(),
    syncedLate: boolean('synced_late').notNull().default(false),
    version: integer('version').notNull().default(1),
    /** User ids (audit actors; no foreign key). */
    recordedBy: uuid('recorded_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'vital_set_pkey', columns: [t.tenantId, t.id] }),
    index('vital_set_tenant_id_visit_id_taken_at_idx').on(t.tenantId, t.visitId, t.takenAt),
    foreignKey({
      name: 'vital_set_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    check(
      'vital_set_values_check',
      sql`num_nonnulls(${t.systolic}, ${t.diastolic}, ${t.pulse}, ${t.temperature}, ${t.weight}, ${t.height}, ${t.spo2}) >= 1`,
    ),
    check(
      'vital_set_bmi_check',
      sql`(${t.bmi} is null) = (${t.bmiFormulaVersion} is null) and (${t.bmi} is null or (${t.weight} is not null and ${t.height} is not null)) and (${t.bmiCategory} is null or (${t.bmi} is not null and ${t.ageBand} = 'adult' and ${t.bmiCategory} in (${words(BMI_CATEGORIES)})))`,
    ),
    check('vital_set_age_band_check', sql`${t.ageBand} in (${words(VITAL_AGE_BANDS)})`),
    check(
      'vital_set_marks_check',
      sql`jsonb_typeof(${t.marks}) = 'object' and octet_length(${t.marks}::text) <= 512`,
    ),
    check(
      'vital_set_range_check',
      sql`${t.rangeSource} in ('platform', 'clinic') and char_length(${t.rangeVersion}) between 1 and 20`,
    ),
    check('vital_set_version_check', sql`${t.version} >= 1`),
  ],
);

export const vitalSetRevision = pgTable(
  'vital_set_revision',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    vitalSetId: uuid('vital_set_id').notNull(),
    /** The version whose values these are. */
    version: integer('version').notNull(),
    takenAt: at('taken_at').notNull(),
    ...values(),
    /** The marks the screen showed, with the ranges behind them. */
    ...derived(),
    savedBy: uuid('saved_by').notNull(),
    replacedBy: uuid('replaced_by').notNull(),
    replacedAt: at('replaced_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'vital_set_revision_pkey', columns: [t.tenantId, t.id] }),
    unique('vital_set_revision_tenant_id_vital_set_id_version_key').on(
      t.tenantId,
      t.vitalSetId,
      t.version,
    ),
    foreignKey({
      name: 'vital_set_revision_vital_set_fk',
      columns: [t.tenantId, t.vitalSetId],
      foreignColumns: [vitalSet.tenantId, vitalSet.id],
    }),
    check('vital_set_revision_version_check', sql`${t.version} >= 1`),
  ],
);

export const vitalRange = pgTable(
  'vital_range',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    vital: text('vital').$type<RangeVital>().notNull(),
    ageBand: text('age_band').$type<VitalAgeBand>().notNull(),
    /** Both null: restored to the platform's default. */
    low: numeric('low', { precision: 4, scale: 1 }),
    high: numeric('high', { precision: 4, scale: 1 }),
    setBy: uuid('set_by').notNull(),
    setAt: at('set_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'vital_range_pkey', columns: [t.tenantId, t.id] }),
    unique('vital_range_tenant_id_vital_age_band_key').on(t.tenantId, t.vital, t.ageBand),
    check(
      'vital_range_check',
      sql`${t.vital} in (${words(RANGE_VITALS)}) and ${t.ageBand} in (${words(VITAL_AGE_BANDS)}) and (${t.vital} <> 'bmi' or ${t.ageBand} = 'adult')`,
    ),
    check(
      'vital_range_bounds_check',
      sql`(${t.low} is null) = (${t.high} is null) and (${t.low} is null or ${t.low} <= ${t.high})`,
    ),
  ],
);

export const clinicalSetup = pgTable(
  'clinical_setup',
  {
    tenantId: uuid('tenant_id')
      .primaryKey()
      .references(() => tenant.id),
    /** Raised by every save of the clinical settings (the screen's `expectVersion`). */
    version: integer('version').notNull().default(0),
    /** The platform ranges this clinic follows; fixed at its first vitals or save. */
    rangesVersion: text('ranges_version').notNull(),
    /** The user who saved last (no foreign key); null before the first save. */
    updatedBy: uuid('updated_by'),
    updatedAt: at('updated_at'),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      'clinical_setup_check',
      sql`${t.version} >= 0 and char_length(${t.rangesVersion}) between 1 and 20`,
    ),
  ],
);
