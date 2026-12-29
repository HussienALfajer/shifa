// What a chart merge does with the clinical record (spec A-07 criterion 46, gap 17; slices A-07-02,
// A-07-04, A-07-05, A-07-09, A-08-03): visits, problems, the history, attachments and issued documents move to the kept chart,
// and what both charts say alike is combined once: one row stays, the other points at it and is kept as its source.
// Only active rows saying the same are combined; two that differ (another severity or dose) both
// stay for the doctor to settle, and an ended one stays as the history it is. Nothing is deleted.
// Each changed row leaves an audit row of ids; every version moves, so a screen opened before the
// merge answers 409 `stale`.
import { randomUUID } from 'node:crypto';
import { PUBLISHED_ALLERGENS } from '@shifa/clinical-templates';
import { DEFAULT_TIME_ZONE, foldArabic, type MergeClinicalCounts } from '@shifa/contracts';
import {
  type AuditEventName,
  attachment,
  auditEvent,
  chartProblem,
  clinicalDocument,
  historyItem,
  historyItemRevision,
  patientRelease,
  patientReleaseVersion,
  reportDraft,
  type Tx,
  toothEvent,
  toothMerge,
  visit,
} from '@shifa/db';
import { and, asc, count, eq, inArray, isNull, max, ne, sql } from 'drizzle-orm';
import { attachmentSignal, visitSignal } from '../realtime/index.ts';
import { holdMouth } from './clinical-head.ts';
import type { MergeContext } from './merge-steps.ts';

type ItemRow = typeof historyItem.$inferSelect;
type ProblemRow = typeof chartProblem.$inferSelect;

interface Row {
  readonly id: string;
}

async function auditRows(
  tx: Tx,
  { tenantId, keepId, actorId, requestId }: MergeContext,
  event: Extract<AuditEventName, `clinical.${string}`>,
  rows: readonly { id: string; data: Record<string, string | number | readonly string[]> }[],
): Promise<void> {
  if (rows.length === 0) return;
  await tx.insert(auditEvent).values(
    rows.map(({ id, data }) => ({
      tenantId,
      actorId,
      targetId: id,
      event,
      requestId,
      data: { patientId: keepId, ...data },
    })),
  );
}

/**
 * A row for each that moved, with the chart it left, and for each combined, with what it was
 * combined into (`into`, by row): one of the kept chart left none.
 */
function auditMoves(
  tx: Tx,
  merge: MergeContext,
  event: Extract<AuditEventName, `clinical.${string}_moved`>,
  moved: readonly Row[],
  into: ReadonlyMap<string, string> = new Map(),
): Promise<void> {
  const left = new Set(moved.map((m) => m.id));
  const rows = [...new Set([...left, ...into.keys()])].map((id) => {
    const combinedIntoId = into.get(id);
    return {
      id,
      data: {
        ...(left.has(id) ? { fromPatientId: merge.otherId } : {}),
        ...(combinedIntoId === undefined ? {} : { combinedIntoId }),
      },
    };
  });
  return auditRows(tx, merge, event, rows);
}

/**
 * Visits (A-07-02): the other chart's visits, drafts and signed, belong to the kept chart; their
 * notes stay as written, and each keeps the chart it was first written on (its file number is
 * shown beside it). Its open screens are told.
 */
export async function moveVisits(tx: Tx, merge: MergeContext): Promise<void> {
  const { tenantId, keepId, otherId, actorId } = merge;
  const moved = await tx
    .update(visit)
    .set({
      patientId: keepId,
      fromPatientId: sql`coalesce(${visit.fromPatientId}, ${otherId}::uuid)`,
      version: sql`${visit.version} + 1`,
      updatedAt: sql`greatest(now(), ${visit.updatedAt} + interval '1 millisecond')`,
      updatedBy: actorId,
    })
    .where(and(eq(visit.tenantId, tenantId), eq(visit.patientId, otherId)))
    .returning({ id: visit.id, version: visit.version });
  await auditMoves(tx, merge, 'clinical.visit_moved', moved);
  await markTeeth(tx, merge, new Set(moved.map((v) => v.id)));
  for (const v of moved) await visitSignal(tx, tenantId, v.id, v.version);
}

/**
 * The teeth (B-01-03): their events moved with the visits. Where both charts have some, which visit
 * was whose is kept, so that a dentist is asked about the teeth the two disagree on. Under the lock
 * of the kept mouth, taken after the visits as a write takes them: what was being written is there.
 */
async function markTeeth(tx: Tx, merge: MergeContext, moved: ReadonlySet<string>): Promise<void> {
  const { tenantId, keepId, otherId, actorId, requestId, at } = merge;
  if (moved.size === 0) return;
  await holdMouth(tx, keepId);
  const visits = await tx
    .select({ id: toothEvent.visitId, last: max(toothEvent.writtenAt) })
    .from(toothEvent)
    .innerJoin(
      visit,
      and(eq(visit.tenantId, toothEvent.tenantId), eq(visit.id, toothEvent.visitId)),
    )
    .where(eq(visit.patientId, keepId))
    .groupBy(toothEvent.visitId);
  const others = visits.filter((v) => moved.has(v.id)).length;
  if (others === 0 || others === visits.length) return;
  const mergeId = randomUUID();
  const ids = visits.map((v) => v.id);
  const [earlier] = await tx
    .select({ last: max(toothMerge.mergedAt) })
    .from(toothMerge)
    .where(inArray(toothMerge.visitId, ids));
  // After every event and every merge before, whatever this server's clock says.
  const past = [...visits, { last: earlier?.last }].map((v) => (v.last?.getTime() ?? 0) + 1);
  const mergedAt = new Date(Math.max(at.getTime(), ...past));
  await tx.insert(toothMerge).values(
    visits.map(({ id }) => ({
      tenantId,
      mergeId,
      visitId: id,
      kept: !moved.has(id),
      mergedBy: actorId,
      mergedAt,
    })),
  );
  await tx.insert(auditEvent).values({
    tenantId,
    actorId,
    targetId: keepId,
    event: 'dental.chart_merged',
    requestId,
    data: {
      patientId: keepId,
      fromPatientId: otherId,
      mergeId,
      visits: visits.length - others,
      otherVisits: others,
    },
  });
}

const folded = (text: string) => foldArabic(text).toLowerCase().trim().replace(/\s+/gu, ' ');

/**
 * Pairs each row of one chart with one of the other saying the same; the first of the two by
 * `order` stays and takes the other. Two alike on one chart are two (operations of one name).
 */
function combining<T extends { id: string; patientId: string }>(
  rows: readonly T[],
  keyOf: (row: T) => string,
  order: (a: T, b: T) => number,
): { into: T; row: T }[] {
  const groups = Map.groupBy(rows, keyOf);
  return [...groups.values()].flatMap((group) => {
    const charts = Map.groupBy([...group].sort(order), (r) => r.patientId);
    const [mine = [], theirs = []] = [...charts.values()];
    return mine.flatMap((a, i) => {
      const b = theirs[i];
      if (!b) return [];
      return [order(a, b) <= 0 ? { into: a, row: b } : { into: b, row: a }];
    });
  });
}

const problemKey = (p: ProblemRow) =>
  JSON.stringify([p.kind, p.code ?? folded(p.text ?? ''), p.laterality]);

/**
 * The problem list (A-07-04, A-07-05): the other chart's problems, active and resolved, join the
 * kept chart's. Two active ones of the same diagnosis and side are one: the confirmed, then the
 * older.
 */
export async function moveProblems(tx: Tx, merge: MergeContext): Promise<void> {
  const { tenantId, keepId, otherId } = merge;
  const active = await tx
    .select()
    .from(chartProblem)
    .where(
      and(
        inArray(chartProblem.patientId, [keepId, otherId]),
        isNull(chartProblem.resolvedOn),
        isNull(chartProblem.combinedIntoId),
      ),
    )
    .orderBy(asc(chartProblem.id));
  const certain = (p: ProblemRow) => (p.certainty === 'confirmed' ? 0 : 1);
  const pairs = combining(
    active,
    problemKey,
    (a, b) => certain(a) - certain(b) || (a.since < b.since ? -1 : a.since > b.since ? 1 : 0),
  );
  const next = { version: sql`${chartProblem.version} + 1` };
  const combined = new Map<string, string>();
  for (const { into, row } of pairs) {
    // What an earlier merge combined into this one follows it.
    const rows = await tx
      .update(chartProblem)
      .set({ ...next, combinedIntoId: into.id })
      .where(
        and(
          eq(chartProblem.tenantId, tenantId),
          sql`${chartProblem.id} = ${row.id} or ${chartProblem.combinedIntoId} = ${row.id}`,
        ),
      )
      .returning({ id: chartProblem.id });
    for (const { id } of rows) combined.set(id, into.id);
  }
  const moved = await tx
    .update(chartProblem)
    .set({ ...next, patientId: keepId })
    .where(and(eq(chartProblem.tenantId, tenantId), eq(chartProblem.patientId, otherId)))
    .returning({ id: chartProblem.id });
  await auditMoves(tx, merge, 'clinical.problem_moved', moved, combined);
}

/** An agent by one name: a listed one by its id, whichever of its names was written. */
function agentKey(agent: string): string {
  const typed = folded(agent);
  const listed = PUBLISHED_ALLERGENS.flatMap((l) => l.items).find((i) =>
    [i.nameAr, i.nameEn].some((name) => folded(name) === typed),
  );
  return listed ? `id:${listed.id}` : typed;
}

/**
 * What an item says, whatever the spelling and the order of its keys: a code is one disease in
 * every list version, and a medicine not said to be a blood thinner is none.
 */
function itemKey({ type, fields }: ItemRow): string {
  const said = Object.entries({
    ...fields,
    ...(fields.agent === undefined ? {} : { agent: agentKey(fields.agent) }),
    ...(fields.anticoagulant === true ? {} : { anticoagulant: undefined }),
    listVersion: undefined,
    // What a prescription added it as (A-08-03): the same medicine and dose are one.
    drugId: undefined,
    clinicDrugId: undefined,
    documentId: undefined,
  });
  return JSON.stringify([
    type,
    ...said
      .filter(([, value]) => value !== undefined)
      .map(([field, value]) => [field, typeof value === 'string' ? folded(value) : value])
      .sort(([a], [b]) => (String(a) < String(b) ? -1 : 1)),
  ]);
}

/** An allergy active on either chart ends «لا حساسية معروفة» of both, the day of the merge. */
async function endStatements(
  tx: Tx,
  merge: MergeContext,
  statements: readonly ItemRow[],
): Promise<void> {
  if (statements.length === 0) return;
  const { actorId, at } = merge;
  await tx
    .update(historyItem)
    .set({
      endedOn: sql`(${at.toISOString()}::timestamptz at time zone ${DEFAULT_TIME_ZONE})::date`,
      endedBy: actorId,
      endedAt: at,
      version: sql`${historyItem.version} + 1`,
    })
    .where(
      inArray(
        historyItem.id,
        statements.map((s) => s.id),
      ),
    );
  await auditRows(
    tx,
    merge,
    'clinical.history_ended',
    statements.map((s) => ({ id: s.id, data: { version: s.version + 1 } })),
  );
}

/** «تنبيه» on either stays on the one kept, its change kept as any change is. */
async function keepFlag(tx: Tx, merge: MergeContext, row: ItemRow) {
  const { tenantId, actorId, at } = merge;
  await tx.insert(historyItemRevision).values({
    tenantId,
    itemId: row.id,
    version: row.version,
    fields: row.fields,
    flagged: row.flagged,
    savedBy: row.savedBy,
    savedAt: row.savedAt,
    replacedBy: actorId,
    replacedAt: at,
  });
  await tx
    .update(historyItem)
    .set({
      flagged: true,
      revisions: row.revisions + 1,
      savedBy: actorId,
      savedAt: at,
      version: row.version + 1,
    })
    .where(eq(historyItem.id, row.id));
  const change = { id: row.id, data: { version: row.version + 1, fields: ['flagged'] } };
  await auditRows(tx, merge, 'clinical.history_changed', [change]);
}

/**
 * The history (A-07-05): the other chart's items, active and ended, join the kept chart's. Two
 * active items saying the same are one: the clinic's over the patient's own word, then the kept
 * chart's.
 */
export async function moveHistory(tx: Tx, merge: MergeContext): Promise<void> {
  const { tenantId, keepId, otherId } = merge;
  const active = await tx
    .select()
    .from(historyItem)
    .where(
      and(
        inArray(historyItem.patientId, [keepId, otherId]),
        isNull(historyItem.endedOn),
        isNull(historyItem.combinedIntoId),
      ),
    )
    .orderBy(asc(historyItem.recordedAt), asc(historyItem.id));
  const statements = active.filter((r) => r.type === 'no_known_allergy');
  // What the patient alone says of an allergy does not end what the clinic stated (A-11b-04).
  const allergic = active.some((r) => r.type === 'allergy' && r.source === 'clinic');
  if (allergic) await endStatements(tx, merge, statements);
  const said = (r: ItemRow) => (r.source === 'clinic' ? 0 : 1);
  const kept = (r: ItemRow) => (r.patientId === keepId ? 0 : 1);
  const pairs = combining(
    allergic ? active.filter((r) => r.type !== 'no_known_allergy') : active,
    itemKey,
    (a, b) => said(a) - said(b) || kept(a) - kept(b),
  );
  const flagged = new Map(
    pairs.filter((p) => p.row.flagged && !p.into.flagged).map((p) => [p.into.id, p.into]),
  );
  for (const row of flagged.values()) await keepFlag(tx, merge, row);
  const combined = new Map<string, string>();
  for (const { into, row } of pairs) {
    const rows = await tx
      .update(historyItem)
      .set({ combinedIntoId: into.id, version: sql`${historyItem.version} + 1` })
      .where(
        and(
          eq(historyItem.tenantId, tenantId),
          sql`${historyItem.id} = ${row.id} or ${historyItem.combinedIntoId} = ${row.id}`,
        ),
      )
      .returning({ id: historyItem.id });
    for (const { id } of rows) combined.set(id, into.id);
  }
  const moved = await tx
    .update(historyItem)
    .set({
      patientId: keepId,
      fromPatientId: sql`coalesce(${historyItem.fromPatientId}, ${otherId}::uuid)`,
      joinedAt: merge.at,
      version: sql`${historyItem.version} + 1`,
    })
    .where(and(eq(historyItem.tenantId, tenantId), eq(historyItem.patientId, otherId)))
    .returning({ id: historyItem.id });
  await auditMoves(tx, merge, 'clinical.history_moved', moved, combined);
}

/**
 * Attachments (A-07-09): the other chart's files, hidden ones too, belong to the kept chart; each
 * keeps the chart it was first attached to.
 */
export async function moveAttachments(tx: Tx, merge: MergeContext): Promise<void> {
  const { tenantId, keepId, otherId, actorId, at } = merge;
  const moved = await tx
    .update(attachment)
    .set({
      patientId: keepId,
      fromPatientId: sql`coalesce(${attachment.fromPatientId}, ${otherId}::uuid)`,
      version: sql`${attachment.version} + 1`,
      updatedAt: at,
      updatedBy: actorId,
    })
    .where(and(eq(attachment.tenantId, tenantId), eq(attachment.patientId, otherId)))
    .returning({ id: attachment.id });
  await auditMoves(tx, merge, 'clinical.attachment_moved', moved);
  if (moved.length === 0) return;
  // A screen open on the other chart is told too: its next read leads to the kept one.
  for (const id of [keepId, otherId]) await attachmentSignal(tx, tenantId, id);
}

/**
 * Issued documents (A-08-03): the other chart's papers, cancelled ones too, are read from the kept
 * chart. Their content is not touched: each still prints the name and the file number it was issued
 * with. Drafts follow their visit.
 */
export async function moveDocuments(tx: Tx, merge: MergeContext): Promise<void> {
  const { tenantId, keepId, otherId } = merge;
  const moved = await tx
    .update(clinicalDocument)
    .set({
      patientId: keepId,
      fromPatientId: sql`coalesce(${clinicalDocument.fromPatientId}, ${otherId}::uuid)`,
      version: sql`${clinicalDocument.version} + 1`,
    })
    .where(and(eq(clinicalDocument.tenantId, tenantId), eq(clinicalDocument.patientId, otherId)))
    .returning({ id: clinicalDocument.id });
  await auditMoves(tx, merge, 'clinical.document_moved', moved);
}

/**
 * Reports being written (A-08-05) follow their chart, so their doctor goes on with them; an issued
 * one's row follows too, and what it was issued as is a document. Two open drafts of one kind may
 * meet: both stay.
 */
export async function moveReports(tx: Tx, merge: MergeContext): Promise<void> {
  const { tenantId, keepId, otherId } = merge;
  const moved = await tx
    .update(reportDraft)
    .set({ patientId: keepId, version: sql`${reportDraft.version} + 1` })
    .where(and(eq(reportDraft.tenantId, tenantId), eq(reportDraft.patientId, otherId)))
    .returning({ id: reportDraft.id });
  await auditMoves(tx, merge, 'clinical.report_moved', moved);
}

/** The preview's counts: numbers alone, for an owner who may not read the record. */
export async function clinicalCountsOf(tx: Tx, chartId: string): Promise<MergeClinicalCounts> {
  const n = { n: count() };
  // Not the empty drafts their doctor deleted (A-07-07).
  const [visits] = await tx
    .select(n)
    .from(visit)
    .where(and(eq(visit.patientId, chartId), isNull(visit.discardedAt)));
  const [problems] = await tx
    .select(n)
    .from(chartProblem)
    .where(and(eq(chartProblem.patientId, chartId), isNull(chartProblem.combinedIntoId)));
  const [history] = await tx
    .select(n)
    .from(historyItem)
    .where(
      and(
        eq(historyItem.patientId, chartId),
        isNull(historyItem.combinedIntoId),
        ne(historyItem.type, 'no_known_allergy'),
      ),
    );
  return {
    visits: visits?.n ?? 0,
    problems: problems?.n ?? 0,
    history: history?.n ?? 0,
    attachments: await tx.$count(attachment, eq(attachment.patientId, chartId)),
    documents: await tx.$count(clinicalDocument, eq(clinicalDocument.patientId, chartId)),
  };
}

/**
 * The mouth the patient was sent (B-01-06), one for a chart: the other's goes on with the kept chart
 * where that has none. Where it has its own, the other's is taken back, since the patient would hold
 * two that disagree, and stays with the merged chart as what was once sent.
 */
export async function moveMouthRelease(
  tx: Tx,
  { tenantId, keepId, otherId, actorId, requestId, at }: MergeContext,
): Promise<void> {
  const rows = await tx
    .select()
    .from(patientRelease)
    .where(inArray(patientRelease.patientId, [keepId, otherId]))
    .for('update');
  const other = rows.find((r) => r.patientId === otherId);
  if (!other) return;
  const record = (patientId: string, state: string, how: string, version: number) =>
    tx.insert(auditEvent).values({
      tenantId,
      actorId,
      targetId: other.id,
      event: 'clinical.release_changed',
      requestId,
      data: {
        ...{ patientId, fromPatientId: otherId, subject: 'teeth', subjectId: patientId },
        ...{ state, how, version, because: 'charts_merged' },
      },
    });
  if (rows.length === 1) {
    await tx
      .update(patientRelease)
      .set({ patientId: keepId })
      .where(eq(patientRelease.id, other.id));
    // Whoever follows the kept chart may read it from now on.
    await record(keepId, other.state, other.how, other.version);
    return;
  }
  if (other.state !== 'shown') return;
  const now = { state: 'withdrawn', how: 'by_doctor', at, by: actorId } as const;
  const version = other.version + 1;
  await tx
    .update(patientRelease)
    .set({ ...now, version })
    .where(eq(patientRelease.id, other.id));
  await tx.insert(patientReleaseVersion).values({ tenantId, releaseId: other.id, version, ...now });
  await record(otherId, now.state, now.how, version);
}
