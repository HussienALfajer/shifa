// The chart as every clinical answer names it (spec A-07, the screen contract's `PatientHead`; slice
// A-07-02), for the clinical module: "my patients only" applies (A-03-07: a hidden chart is not
// found), any state (an archived chart's visits stay readable). The read's audit row is the
// clinical module's (`clinical.visit_viewed`), so this writes none. In the caller's transaction.
import { patientDisplayName } from '@shifa/contracts';
import { patient, type Tx } from '@shifa/db';
import { eq, inArray, sql } from 'drizzle-orm';
import { findChart } from './charts.ts';
import { SEES_ALL, type Viewer, viewerOf } from './visibility.ts';

export interface ClinicalChart {
  id: string;
  displayName: string;
  fileNumber: number;
  sex: 'male' | 'female';
  birthDate: string;
  birthDateEstimated: boolean;
  state: 'active' | 'archived' | 'merged';
  /** The chart a merged one leads to; null otherwise. */
  mergedInto: { id: string; fileNumber: number } | null;
}

/**
 * Holds the chart until the transaction ends, before its clinical rows are locked: a merge locks
 * the charts first and their rows after, so the two wait for each other and never deadlock.
 */
export async function holdChart(tx: Tx, id: string): Promise<void> {
  await tx.select({ id: patient.id }).from(patient).where(eq(patient.id, id)).for('share');
}

/** A merge chain is followed at most this far, as the chart's summary does (charts.ts). */
const MERGE_HOPS = 5;

/**
 * Whether `id` names the chart `keptId`, or one merged into it since, over a chain of merges (no
 * read of a chart: an id leads to an id).
 */
export async function leadsToChart(tx: Tx, id: string, keptId: string): Promise<boolean> {
  let current: string | null = id;
  for (let hop = 0; current !== null && hop <= MERGE_HOPS; hop += 1) {
    if (current === keptId) return true;
    const [row]: { next: string | null }[] = await tx
      .select({ next: patient.mergedIntoId })
      .from(patient)
      .where(eq(patient.id, current));
    current = row?.next ?? null;
  }
  return false;
}

/**
 * The chart a write that waited goes to (audit PAT-08): the one it names, or the one kept by the
 * merges since; every chart passed is held, the named one first. A chart merged away is never
 * merged again, so a merge that holds the kept one waits for nothing held here. Only the last is
 * read, so "my patients only" asks of the kept chart: a merged one has nobody's visits any more.
 */
export async function holdKeptChart(
  tx: Tx,
  scope: { tenantId: string; userId: string },
  roles: readonly string[],
  id: string,
): Promise<ClinicalChart | null> {
  let kept = id;
  let next: string | null = id;
  for (let hop = 0; next !== null && hop <= MERGE_HOPS; hop += 1) {
    kept = next;
    const [row]: { next: string | null }[] = await tx
      .select({ next: patient.mergedIntoId })
      .from(patient)
      .where(eq(patient.id, kept))
      .for('share');
    next = row?.next ?? null;
  }
  return clinicalChart(tx, scope, roles, kept);
}

/** One writer of a chart's teeth at a time, whichever visits they write in (B-01-02). */
export async function holdMouth(tx: Tx, chartId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('tooth_event'), hashtext(${chartId}))`,
  );
}

/** The file numbers of these charts, to name where a merge brought something from (gap 17). */
export async function fileNumbersOf(
  tx: Tx,
  ids: readonly (string | null)[],
): Promise<Map<string, number>> {
  const named = [...new Set(ids.filter((id): id is string => id !== null))];
  if (named.length === 0) return new Map();
  const rows = await tx
    .select({ id: patient.id, fileNumber: patient.fileNumber })
    .from(patient)
    .where(inArray(patient.id, named));
  return new Map(rows.map((r) => [r.id, r.fileNumber]));
}

export async function clinicalChart(
  tx: Tx,
  scope: { tenantId: string; userId: string },
  roles: readonly string[],
  id: string,
): Promise<ClinicalChart | null> {
  return headOf(tx, id, await viewerOf(tx, scope.tenantId, scope.userId, roles));
}
/** The chart whoever asks: for what is made for its own patient, after their link was asked. */
export const chartOfPatient = (tx: Tx, id: string): Promise<ClinicalChart | null> =>
  headOf(tx, id, SEES_ALL);

async function headOf(tx: Tx, id: string, viewer: Viewer): Promise<ClinicalChart | null> {
  const row = await findChart(tx, id, viewer);
  if (!row) return null;
  const [kept] = row.mergedIntoId
    ? await tx
        .select({ id: patient.id, fileNumber: patient.fileNumber })
        .from(patient)
        .where(eq(patient.id, row.mergedIntoId))
    : [];
  return {
    id: row.id,
    displayName: patientDisplayName(row),
    fileNumber: row.fileNumber,
    sex: row.sex,
    birthDate: row.birthDate,
    birthDateEstimated: row.birthDateEstimated,
    state: row.state,
    mergedInto: kept ?? null,
  };
}
