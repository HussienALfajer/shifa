// The rows of diagnoses, the problem list and favourites (spec A-07 criteria 11–13, 39, 40; slice
// A-07-04), read and written in the transaction TenantDb opened. What a change or a removal
// replaces is kept in `visit_diagnosis_revision`. Diagnoses leave these rows only into the answer of
// a member who may read them: never into audit data, logs or signals.
import { DIAGNOSIS_RULES, type Diagnosis, type Problem } from '@shifa/contracts';
import {
  chartProblem,
  doctorDiagnosisFavourite,
  type Tx,
  visitDiagnosis,
  visitDiagnosisRevision,
} from '@shifa/db';
import { and, asc, desc, eq, gte, inArray, isNull, max, sql } from 'drizzle-orm';
import { namesByUser } from '../appointments/index.ts';
import { type DiagnosisLists, type NamedRow, namedOf } from './diagnosis-list.ts';

export type DiagnosisRow = typeof visitDiagnosis.$inferSelect;
export type ProblemRow = typeof chartProblem.$inferSelect;
export type FavouriteRow = typeof doctorDiagnosisFavourite.$inferSelect;

interface Writer {
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
}
type Qualifiers = Pick<DiagnosisRow, 'laterality' | 'certainty' | 'status'>;

/** A visit's diagnoses in the order they were added. */
export function diagnosesOf(tx: Tx, visitId: string): Promise<DiagnosisRow[]> {
  return tx
    .select()
    .from(visitDiagnosis)
    .where(eq(visitDiagnosis.visitId, visitId))
    .orderBy(asc(visitDiagnosis.addedAt), asc(visitDiagnosis.id));
}

/** Those a paper or a summary gives as the patient's: never one that ended in the visit (OD-320). */
export const currentDiagnosesOf = async (tx: Tx, visitId: string): Promise<DiagnosisRow[]> =>
  (await diagnosesOf(tx, visitId)).filter((d) => d.status === 'active');

export async function findDiagnosis(tx: Tx, id: string): Promise<DiagnosisRow | undefined> {
  const [row] = await tx.select().from(visitDiagnosis).where(eq(visitDiagnosis.id, id));
  return row;
}

/** The diagnosis as it was when removed, for the repeat of the command that added it. */
export async function removedDiagnosis(tx: Tx, id: string): Promise<DiagnosisRow | undefined> {
  const [row] = await tx
    .select()
    .from(visitDiagnosisRevision)
    .where(and(eq(visitDiagnosisRevision.diagnosisId, id), visitDiagnosisRevision.removed));
  return row && { ...row, id, addedBy: row.savedBy, addedAt: row.savedAt };
}

export async function insertDiagnosis(
  tx: Tx,
  { tenantId, userId, at }: Writer,
  visitId: string,
  values: NamedRow & Pick<Qualifiers, 'laterality' | 'certainty'>,
): Promise<DiagnosisRow> {
  const { kind, code, listVersion, text, laterality, certainty } = values;
  const [row] = await tx
    .insert(visitDiagnosis)
    .values({
      tenantId,
      visitId,
      kind,
      code,
      listVersion,
      text,
      laterality,
      certainty,
      addedBy: userId,
      addedAt: at,
      savedBy: userId,
      savedAt: at,
    })
    .returning();
  if (!row) throw new Error('diagnosis not written');
  return row;
}

async function keepRevision(
  tx: Tx,
  { tenantId, userId, at }: Writer,
  row: DiagnosisRow,
  removed: boolean,
): Promise<void> {
  await tx.insert(visitDiagnosisRevision).values({
    tenantId,
    visitId: row.visitId,
    diagnosisId: row.id,
    version: row.version,
    kind: row.kind,
    code: row.code,
    listVersion: row.listVersion,
    text: row.text,
    laterality: row.laterality,
    certainty: row.certainty,
    status: row.status,
    savedBy: row.savedBy,
    savedAt: row.savedAt,
    removed,
    replacedBy: userId,
    replacedAt: at,
  });
}

/** `set` over the version read under the visit's lock. */
export async function changeDiagnosis(
  tx: Tx,
  writer: Writer,
  current: DiagnosisRow,
  set: Qualifiers,
): Promise<DiagnosisRow> {
  await keepRevision(tx, writer, current, false);
  const [row] = await tx
    .update(visitDiagnosis)
    .set({ ...set, version: current.version + 1, savedBy: writer.userId, savedAt: writer.at })
    .where(eq(visitDiagnosis.id, current.id))
    .returning();
  if (!row) throw new Error('diagnosis not changed');
  return row;
}

export async function removeDiagnosis(tx: Tx, writer: Writer, row: DiagnosisRow): Promise<void> {
  await keepRevision(tx, writer, row, true);
  await tx.delete(visitDiagnosis).where(eq(visitDiagnosis.id, row.id));
}

export const diagnosisView = (lists: DiagnosisLists, row: DiagnosisRow): Diagnosis => ({
  ...namedOf(lists, row),
  id: row.id,
  laterality: row.laterality,
  certainty: row.certainty,
  status: row.status,
  version: row.version,
});

/** «آخر ما استعملت»: what the doctor added since `since`, each once, newest first. */
export async function recentOf(tx: Tx, userId: string, since: Date): Promise<NamedRow[]> {
  const { kind, code, text, listVersion, addedAt } = visitDiagnosis;
  return tx
    .select({
      kind,
      code,
      text,
      listVersion: sql<string | null>`(array_agg(${listVersion} order by ${addedAt} desc))[1]`,
    })
    .from(visitDiagnosis)
    .where(and(eq(visitDiagnosis.addedBy, userId), gte(addedAt, since)))
    .groupBy(kind, code, text)
    .orderBy(desc(max(addedAt)))
    .limit(DIAGNOSIS_RULES.recentMax);
}

/** A doctor's favourites, newest first. */
export function favouritesOf(tx: Tx, memberId: string): Promise<FavouriteRow[]> {
  return tx
    .select()
    .from(doctorDiagnosisFavourite)
    .where(eq(doctorDiagnosisFavourite.memberId, memberId))
    .orderBy(desc(doctorDiagnosisFavourite.createdAt), desc(doctorDiagnosisFavourite.id));
}

/**
 * A chart's active problems, newest first; one combined into another by a merge is that one.
 * `lock`: held until the transaction ends, for a write that decides on them.
 */
export function activeProblems(
  tx: Tx,
  patientId: string,
  { lock = false }: { lock?: boolean } = {},
): Promise<ProblemRow[]> {
  const rows = tx
    .select()
    .from(chartProblem)
    .where(
      and(
        eq(chartProblem.patientId, patientId),
        isNull(chartProblem.resolvedOn),
        isNull(chartProblem.combinedIntoId),
      ),
    )
    .orderBy(desc(chartProblem.since), desc(chartProblem.id));
  return lock ? rows.for('update') : rows;
}

export async function findProblem(tx: Tx, id: string): Promise<ProblemRow | undefined> {
  const [row] = await tx
    .select()
    .from(chartProblem)
    .where(inArray(chartProblem.id, [id]));
  return row;
}

export async function problemViews(
  tx: Tx,
  lists: DiagnosisLists,
  rows: readonly ProblemRow[],
): Promise<Problem[]> {
  const names = await namesByUser(
    tx,
    rows.map((r) => r.resolvedBy),
  );
  return rows.map((row) => ({
    id: row.id,
    diagnosis: {
      ...namedOf(lists, row),
      laterality: row.laterality,
      certainty: row.certainty,
    },
    since: row.since,
    fromVisitId: row.fromVisitId,
    resolved:
      row.resolvedOn === null
        ? null
        : {
            on: row.resolvedOn,
            note: row.resolvedNote,
            byName: row.resolvedBy ? (names.get(row.resolvedBy) ?? null) : null,
          },
    version: row.version,
  }));
}
