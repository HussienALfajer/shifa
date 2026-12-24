// A prescription as answers carry it (spec A-08 criteria 6, 13–16, 36, 41; slice A-08-03): every
// answer composes its lines and runs the allergy check again over the chart's history as it is then.
// The caller has checked that the member may read the visit.
import type {
  ClinicalAction,
  Prescription,
  PrescriptionDraft,
  PrescriptionLine,
  VisitPrescription,
} from '@shifa/contracts';
import { clinicalDocument, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { documentHeads, numberOfDocument } from './documents-store.ts';
import type { DrugLists } from './drug-list.ts';
import { activeHistory } from './history-store.ts';
import { linesOf, type PrescriptionRow, prescriptionsOf } from './prescription-store.ts';
import { contentOf, drugBook, drugsIn, duplicatesIn, type LineRow, saidOf } from './rx-lines.ts';
import { type AllergyChecks, answered, type ChartCheck, summaryOf } from './rx-safety.ts';
import { type ClinicalWho, mayWrite, type ReadableVisit } from './visit-access.ts';

/** What a view needs beside the rows. */
export interface RxDeps {
  readonly drugs: DrugLists;
  readonly checks: AllergyChecks;
}

/** Whether a draft still takes a write: a signed visit only one that replaces (criterion 10). */
export const writable = (
  row: Pick<PrescriptionRow, 'replacesDocumentId'>,
  { row: visit }: ReadableVisit,
): boolean => visit.state === 'draft' || row.replacesDocumentId !== null;

function allowedOn(who: ClinicalWho, visit: ReadableVisit, row: PrescriptionRow): ClinicalAction[] {
  const { doctorMemberId, branchId } = visit.row;
  const own = visit.me !== null && visit.me === doctorMemberId && mayWrite(who, branchId);
  if (!own || row.state !== 'draft') return [];
  return writable(row, visit)
    ? ['edit_prescription', 'issue_prescription', 'discard_prescription', 'save_template']
    : ['discard_prescription'];
}

/** The lines of a prescription with the check of each. */
export async function lineViews(
  tx: Tx,
  drugs: DrugLists,
  check: ChartCheck,
  rows: readonly LineRow[],
): Promise<PrescriptionLine[]> {
  const said = rows.map(saidOf);
  const book = await drugBook(tx, drugs, said);
  const contents = said.map((line) => contentOf(book, line));
  const twice = duplicatesIn(contents);
  return rows.flatMap((row, i) => {
    const content = contents[i];
    if (!content) return [];
    return [
      {
        id: row.id,
        ...content,
        safety: answered(check.of(content), row),
        duplicate: twice[i] ?? false,
        position: row.position,
      },
    ];
  });
}

export async function prescriptionView(
  tx: Tx,
  { drugs, checks }: RxDeps,
  who: ClinicalWho,
  visit: ReadableVisit,
  row: PrescriptionRow,
): Promise<Prescription> {
  const check = await checks.forChart(tx, await activeHistory(tx, visit.chart.id));
  const lines = await lineViews(tx, drugs, check, await linesOf(tx, [row.id]));
  const { replacesDocumentId: documentId } = row;
  return {
    id: row.id,
    visitId: row.visitId,
    version: row.version,
    lines,
    advice: row.advice,
    safety: summaryOf(check, lines),
    replaces:
      documentId === null ? null : { documentId, number: await numberOfDocument(tx, documentId) },
    updatedAt: row.updatedAt.toISOString(),
    allowed: allowedOn(who, visit, row),
  };
}

/** Drafts as the visit's card and the signing gate name them. */
export async function draftHeads(
  tx: Tx,
  rows: readonly PrescriptionRow[],
): Promise<Map<string, PrescriptionDraft>> {
  const drafts = rows.filter((r) => r.state === 'draft');
  const lines = await linesOf(
    tx,
    drafts.map((r) => r.id),
  );
  return new Map(
    drafts.map(({ id, updatedAt }) => [
      id,
      {
        id,
        lineCount: lines.filter((l) => l.prescriptionId === id).length,
        updatedAt: updatedAt.toISOString(),
      },
    ]),
  );
}

/** The visit's card «وصفة»: drafts and what was issued, oldest first. */
export async function visitPrescriptions(
  tx: Tx,
  who: ClinicalWho,
  visit: ReadableVisit,
): Promise<VisitPrescription[]> {
  const rows = await prescriptionsOf(tx, visit.row.id);
  if (rows.length === 0) return [];
  const drafts = await draftHeads(tx, rows);
  const ids = rows.flatMap((r) => r.documentId ?? []);
  const documents =
    ids.length === 0
      ? []
      : await tx.select().from(clinicalDocument).where(inArray(clinicalDocument.id, ids));
  const heads = await documentHeads(tx, who, visit.me, documents);
  return rows.map((r) => {
    const issued = documents.find((d) => d.id === r.documentId);
    return {
      draft: drafts.get(r.id) ?? null,
      document: heads.get(r.documentId ?? '') ?? null,
      drugs: issued ? drugsIn(issued) : [],
      allowed: allowedOn(who, visit, r),
    };
  });
}
