// The rows of vitals (spec A-07 criteria 8–10, 43–45; slice A-07-03): read and written in the
// transaction TenantDb opened, by this module only. A set moves with its visit (a chart merge), so
// a chart's sets are found through its visits. Values leave these rows only into the answer of a
// member who may read them or records them: never into audit data, logs, errors or signals.
import {
  BMI_FORMULA_VERSION,
  bmiCategory,
  bmiOf,
  canonicalVital,
  markOf,
  RANGED_VITALS,
  type RangedVital,
  VITALS,
  type VitalBand,
} from '@shifa/clinical-templates';
import type { LastWeight, VitalMarks, VitalsSet, VitalValues } from '@shifa/contracts';
import { membership, type Tx, visit, vitalSet, vitalSetRevision } from '@shifa/db';
import { and, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import type { ClinicalActor } from './visit-store.ts';
import { type RangesInForce, rangeOf } from './vital-ranges.ts';

export type VitalSetRow = typeof vitalSet.$inferSelect;
type Values = Pick<VitalSetRow, (typeof VITALS)[number]>;

const NEWEST_FIRST = [desc(vitalSet.takenAt), desc(vitalSet.createdAt), desc(vitalSet.id)] as const;

/** A row's values with each vital's places, whatever the driver prints. */
export function valuesOf(row: Values): VitalValues {
  const out = {} as VitalValues;
  for (const vital of VITALS) {
    const text = row[vital];
    out[vital] = text === null ? null : canonicalVital(vital, text);
  }
  return out;
}

/** What a set is stored with beside its values: BMI, each value's mark and the ranges used. */
export function derivedOf(values: VitalValues, band: VitalBand, ranges: RangesInForce) {
  const bmi = values.weight && values.height ? bmiOf(values.weight, values.height) : null;
  const marks: VitalSetRow['marks'] = {};
  let clinic = false;
  for (const vital of RANGED_VITALS) {
    const value = vital === 'bmi' ? bmi : values[vital];
    if (value === null) continue;
    const { range, source } = rangeOf(ranges, vital, band);
    marks[vital] = markOf(value, range);
    clinic ||= source === 'clinic';
  }
  return {
    bmi,
    bmiFormulaVersion: bmi === null ? null : BMI_FORMULA_VERSION,
    bmiCategory: bmi === null ? null : bmiCategory(bmi, band),
    ageBand: band,
    marks,
    rangeSource: clinic ? ('clinic' as const) : ('platform' as const),
    rangeVersion: clinic ? String(ranges.version) : ranges.platform.version,
  };
}

export async function findVitals(tx: Tx, id: string): Promise<VitalSetRow | undefined> {
  const [row] = await tx.select().from(vitalSet).where(eq(vitalSet.id, id));
  return row;
}

/** A visit's sets, newest first. */
export function setsOfVisit(tx: Tx, visitId: string): Promise<VitalSetRow[]> {
  return tx
    .select()
    .from(vitalSet)
    .where(eq(vitalSet.visitId, visitId))
    .orderBy(...NEWEST_FIRST);
}

/** The last `limit` sets of a chart over its visits, newest first (criterion 45). */
export async function setsOfChart(
  tx: Tx,
  patientId: string,
  limit: number,
): Promise<VitalSetRow[]> {
  const rows = await tx
    .select({ set: vitalSet })
    .from(vitalSet)
    .innerJoin(visit, eq(visit.id, vitalSet.visitId))
    .where(eq(visit.patientId, patientId))
    .orderBy(...NEWEST_FIRST)
    .limit(limit);
  return rows.map((r) => r.set);
}

/** The chart's last weight in kilograms, whichever set has one (A-08 criterion 13). */
export async function lastWeightOf(tx: Tx, patientId: string): Promise<LastWeight | null> {
  const [row] = await tx
    .select({ value: vitalSet.weight, takenAt: vitalSet.takenAt })
    .from(vitalSet)
    .innerJoin(visit, eq(visit.id, vitalSet.visitId))
    .where(and(eq(visit.patientId, patientId), isNotNull(vitalSet.weight)))
    .orderBy(...NEWEST_FIRST)
    .limit(1);
  const value = row?.value ?? null;
  if (!row || value === null) return null;
  return { value: canonicalVital('weight', value), takenAt: row.takenAt.toISOString() };
}

/** Which of these visits have vitals (the queue card's `hasVitals`). */
export async function visitsWithVitals(tx: Tx, visitIds: readonly string[]): Promise<Set<string>> {
  if (visitIds.length === 0) return new Set();
  const rows = await tx
    .selectDistinct({ visitId: vitalSet.visitId })
    .from(vitalSet)
    .where(inArray(vitalSet.visitId, [...visitIds]));
  return new Set(rows.map((r) => r.visitId));
}

export interface NewVitals {
  visitId: string;
  takenAt: Date;
  values: VitalValues;
  derived: ReturnType<typeof derivedOf>;
  syncedLate: boolean;
}

export async function insertVitals(
  tx: Tx,
  actor: ClinicalActor & { userId: string },
  { visitId, takenAt, values, derived, syncedLate }: NewVitals,
): Promise<VitalSetRow> {
  const [row] = await tx
    .insert(vitalSet)
    .values({
      tenantId: actor.tenantId,
      visitId,
      takenAt,
      ...values,
      ...derived,
      syncedLate,
      recordedBy: actor.userId,
      updatedBy: actor.userId,
      createdAt: actor.at,
      updatedAt: actor.at,
    })
    .returning();
  if (!row) throw new Error('vitals not recorded');
  return row;
}

/** Corrects a set, under its visit's lock; the values it held are kept with their version. */
export async function correctVitals(
  tx: Tx,
  actor: ClinicalActor & { userId: string },
  current: VitalSetRow,
  next: Pick<NewVitals, 'takenAt' | 'values' | 'derived'>,
): Promise<VitalSetRow> {
  await tx.insert(vitalSetRevision).values({
    tenantId: actor.tenantId,
    vitalSetId: current.id,
    version: current.version,
    takenAt: current.takenAt,
    ...valuesOf(current),
    bmi: current.bmi,
    bmiFormulaVersion: current.bmiFormulaVersion,
    bmiCategory: current.bmiCategory,
    ageBand: current.ageBand,
    marks: current.marks,
    rangeSource: current.rangeSource,
    rangeVersion: current.rangeVersion,
    savedBy: current.updatedBy,
    replacedBy: actor.userId,
    replacedAt: actor.at,
  });
  const [row] = await tx
    .update(vitalSet)
    .set({
      takenAt: next.takenAt,
      ...next.values,
      ...next.derived,
      version: sql`${vitalSet.version} + 1`,
      updatedBy: actor.userId,
      updatedAt: actor.at,
    })
    .where(eq(vitalSet.id, current.id))
    .returning();
  if (!row) throw new Error('vitals not corrected');
  return row;
}

const markAt = (row: VitalSetRow, vital: RangedVital) => row.marks[vital] ?? null;

function marksOf(row: VitalSetRow): VitalMarks {
  return {
    systolic: markAt(row, 'systolic'),
    diastolic: markAt(row, 'diastolic'),
    pulse: markAt(row, 'pulse'),
    temperature: markAt(row, 'temperature'),
    spo2: markAt(row, 'spo2'),
    bmi: markAt(row, 'bmi'),
  };
}

/** The sets as answers carry them; each names who recorded it, also after they left. */
export async function vitalsViews(tx: Tx, rows: readonly VitalSetRow[]): Promise<VitalsSet[]> {
  if (rows.length === 0) return [];
  const members = await tx
    .select({ userId: membership.userId, id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.userId, [...new Set(rows.map((r) => r.recordedBy))]));
  return rows.map((row) => {
    const by = members.find((m) => m.userId === row.recordedBy);
    if (!by) throw new Error('vitals without the member who recorded them');
    return {
      id: row.id,
      takenAt: row.takenAt.toISOString(),
      recordedBy: { memberId: by.id, name: by.name },
      values: valuesOf(row),
      bmi:
        row.bmi === null || row.bmiFormulaVersion === null
          ? null
          : {
              value: canonicalVital('bmi', row.bmi),
              formulaVersion: row.bmiFormulaVersion,
              category: row.bmiCategory,
            },
      marks: marksOf(row),
      rangeSet: { source: row.rangeSource, version: row.rangeVersion },
      syncedLate: row.syncedLate,
      version: row.version,
    };
  });
}
