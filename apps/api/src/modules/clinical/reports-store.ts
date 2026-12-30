// The rows of reports while they are written (spec A-08 criteria 19, 47, 50; slice A-08-05), read and
// written in the transaction TenantDb opened. A draft is its doctor's alone. What it says leaves
// these rows only into that doctor's answers: never into audit data, logs, errors or signals.
import { reportProblem, reportTemplate } from '@shifa/clinical-templates/report';
import { Frozen, REPORT_RULES, type ReportAnswer, type ReportKind } from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  clinicalDocument,
  type ReportStateName,
  reportDraft,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { DocumentRow } from './documents-store.ts';

export type ReportRow = typeof reportDraft.$inferSelect;

export interface ReportActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly requestId: string;
  readonly at: Date;
}

export async function findReport(tx: Tx, id: string): Promise<ReportRow | undefined> {
  const [row] = await tx.select().from(reportDraft).where(eq(reportDraft.id, id));
  return row;
}

/** The row held for a write; the caller holds its chart. */
export async function lockReport(tx: Tx, id: string): Promise<ReportRow | undefined> {
  const [row] = await tx.select().from(reportDraft).where(eq(reportDraft.id, id)).for('update');
  return row;
}

/** One start at a time of a doctor's reports on a chart, so two tabs begin one draft. */
export async function lockStart(tx: Tx, memberId: string, patientId: string): Promise<void> {
  const key = `${memberId}:${patientId}`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('report'), hashtext(${key}))`);
}

/**
 * The doctor's open draft of this kind from this visit, or from the chart in this branch, whose
 * paper it is; the newest one.
 */
export async function openDraft(
  tx: Tx,
  of: Pick<ReportRow, 'memberId' | 'patientId' | 'visitId' | 'branchId'> & { kind: ReportKind },
): Promise<ReportRow | undefined> {
  const [row] = await tx
    .select()
    .from(reportDraft)
    .where(
      and(
        eq(reportDraft.memberId, of.memberId),
        eq(reportDraft.patientId, of.patientId),
        eq(reportDraft.kind, of.kind),
        eq(reportDraft.branchId, of.branchId),
        eq(reportDraft.state, 'draft'),
        of.visitId === null ? isNull(reportDraft.visitId) : eq(reportDraft.visitId, of.visitId),
        isNull(reportDraft.replacesDocumentId),
      ),
    )
    .orderBy(desc(reportDraft.updatedAt), desc(reportDraft.id))
    .limit(1);
  return row;
}

/** Whether a report was begun from the visit, by whoever: the visit is not empty then. */
export async function hasReport(tx: Tx, visitId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: reportDraft.id })
    .from(reportDraft)
    .where(eq(reportDraft.visitId, visitId))
    .limit(1);
  return row !== undefined;
}

/** The report written, or being written, instead of a cancelled document. */
export async function replacementReport(
  tx: Tx,
  documentId: string,
): Promise<ReportRow | undefined> {
  const [row] = await tx
    .select()
    .from(reportDraft)
    .where(eq(reportDraft.replacesDocumentId, documentId));
  return row;
}

export async function insertReport(
  tx: Tx,
  { tenantId, userId, at }: ReportActor,
  values: Pick<ReportRow, 'memberId' | 'patientId' | 'visitId' | 'branchId' | 'kind' | 'answers'> &
    Partial<Pick<ReportRow, 'replacesDocumentId'>>,
): Promise<ReportRow> {
  const { url, version } = reportTemplate(values.kind);
  const [row] = await tx
    .insert(reportDraft)
    .values({
      tenantId,
      ...values,
      templateUrl: url,
      templateVersion: version,
      createdAt: at,
      createdBy: userId,
      updatedAt: at,
      updatedBy: userId,
    })
    .returning();
  if (!row) throw new Error('report not written');
  return row;
}

/** The draft's next version; `set` the columns that change. */
export async function touchReport(
  tx: Tx,
  { userId, at }: ReportActor,
  id: string,
  set: { answers?: ReportAnswer[]; state?: ReportStateName; documentId?: string },
): Promise<ReportRow> {
  const [row] = await tx
    .update(reportDraft)
    .set({ ...set, version: sql`${reportDraft.version} + 1`, updatedAt: at, updatedBy: userId })
    .where(eq(reportDraft.id, id))
    .returning();
  if (!row) throw new Error('report not changed');
  return row;
}

export async function deleteReport(tx: Tx, id: string): Promise<void> {
  await tx.delete(reportDraft).where(eq(reportDraft.id, id));
}

/** One audit row of a report: ids, keys and versions only (criterion 35). */
export async function auditReport(
  tx: Tx,
  { tenantId, userId, requestId }: ReportActor,
  event: AuditEventName,
  targetId: string,
  data: Record<string, string | number | boolean | null>,
): Promise<void> {
  await tx
    .insert(auditEvent)
    .values({ tenantId, actorId: userId, targetId, event, requestId, data });
}

/**
 * «إصدار بديل»: a draft with the fields of the cancelled report `document` that names it. A field
 * the newest template no longer has, or takes shorter, is left for the doctor to write.
 */
export async function beginReplacement(
  tx: Tx,
  actor: ReportActor,
  document: DocumentRow,
): Promise<ReportRow> {
  const { report } = Frozen.parse(document.content);
  const { id, kind, patientId, visitId, branchId, doctorMemberId } = document;
  if (
    kind === 'prescription' ||
    kind === 'dental_chart' ||
    kind === 'dental_offer' ||
    kind === 'dental_consent' ||
    report === null
  )
    throw new Error('not a report');
  const template = reportTemplate(kind);
  const row = await insertReport(tx, actor, {
    memberId: doctorMemberId,
    patientId,
    visitId,
    branchId,
    kind,
    answers: report.answers.filter((a) => reportProblem(template, a) === null),
    replacesDocumentId: id,
  });
  await auditReport(tx, actor, 'clinical.report_added', row.id, {
    patientId,
    visitId,
    kind,
    replacesDocumentId: id,
  });
  return row;
}

/** Enough of a doctor's papers to find ten readers among. */
const PAPERS_READ = 200;

/** To whom the doctor addressed papers of `kind`, the last first, each once. */
export async function addresseesOf(tx: Tx, memberId: string, kind: ReportKind): Promise<string[]> {
  const linkId = kind === 'sick_leave' ? 'employer' : 'addressee';
  const { content, doctorMemberId, state, issuedAt, id } = clinicalDocument;
  const rows = await tx
    .select({
      answers: sql<ReportAnswer[] | null>`${content} -> 'report' -> 'answers'`,
    })
    .from(clinicalDocument)
    .where(and(eq(doctorMemberId, memberId), eq(clinicalDocument.kind, kind), eq(state, 'issued')))
    .orderBy(desc(issuedAt), desc(id))
    .limit(PAPERS_READ);
  const said = rows.flatMap(({ answers }) => answers?.find((a) => a.linkId === linkId)?.text ?? []);
  return [...new Set(said)].slice(0, REPORT_RULES.addresseesMax);
}
