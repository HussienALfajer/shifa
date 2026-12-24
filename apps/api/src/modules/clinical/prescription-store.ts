// The rows of prescriptions while they are written (spec A-08 criteria 5–9, 14; slice A-08-03), read
// and written in the transaction TenantDb opened. A prescription's chart, doctor and branch are its
// visit's, and every write holds the visit's lock, so two devices write one at a time. Lines and
// reasons leave these rows only into the answer of a member who may read the visit.
import type { Drug, RxLineInput, SafetyAllergy } from '@shifa/contracts';
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import {
  clinicalDocument,
  clinicDrug,
  type PrescriptionStateName,
  prescription,
  prescriptionLine,
  prescriptionTemplate,
  type Tx,
} from '@shifa/db';
import { and, asc, countDistinct, desc, eq, gt, inArray, ne, sql } from 'drizzle-orm';
import { type DrugLists, sameDrug } from './drug-list.ts';
import {
  columnsOf,
  drugBook,
  type LineRow,
  type LineSaid,
  saidOf,
  sameMedicine,
} from './rx-lines.ts';

export type PrescriptionRow = typeof prescription.$inferSelect;
interface Writer {
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
}

export async function findPrescription(tx: Tx, id: string): Promise<PrescriptionRow | undefined> {
  const [row] = await tx.select().from(prescription).where(eq(prescription.id, id));
  return row;
}

/** A visit's prescriptions, oldest first, drafts and issued. */
export function prescriptionsOf(
  tx: Tx,
  visitId: string,
  state?: PrescriptionStateName,
): Promise<PrescriptionRow[]> {
  return tx
    .select()
    .from(prescription)
    .where(
      and(
        eq(prescription.visitId, visitId),
        state === undefined ? undefined : eq(prescription.state, state),
      ),
    )
    .orderBy(asc(prescription.createdAt), asc(prescription.id));
}

/** The lines of these prescriptions, each prescription's in the doctor's order. */
export function linesOf(tx: Tx, prescriptionIds: readonly string[]): Promise<LineRow[]> {
  if (prescriptionIds.length === 0) return Promise.resolve([]);
  return tx
    .select()
    .from(prescriptionLine)
    .where(inArray(prescriptionLine.prescriptionId, [...prescriptionIds]))
    .orderBy(asc(prescriptionLine.prescriptionId), asc(prescriptionLine.position));
}

export async function insertPrescription(
  tx: Tx,
  { tenantId, userId, at }: Writer,
  values: { visitId: string; advice?: string | null; replacesDocumentId?: string | null },
): Promise<PrescriptionRow> {
  const [row] = await tx
    .insert(prescription)
    .values({
      tenantId,
      ...values,
      createdBy: userId,
      createdAt: at,
      updatedBy: userId,
      updatedAt: at,
    })
    .returning();
  if (!row) throw new Error('prescription not written');
  return row;
}

/** The draft's next version, with `set`; the caller holds the visit's lock. */
export async function touchPrescription(
  tx: Tx,
  { userId, at }: Writer,
  id: string,
  set: Partial<Pick<PrescriptionRow, 'advice' | 'state' | 'documentId'>> = {},
): Promise<PrescriptionRow> {
  const [row] = await tx
    .update(prescription)
    .set({
      ...set,
      version: sql`${prescription.version} + 1`,
      // After the previous stamp, whatever the clock says.
      updatedAt: sql`greatest(${at.toISOString()}::timestamptz, ${prescription.updatedAt} + interval '1 millisecond')`,
      updatedBy: userId,
    })
    .where(eq(prescription.id, id))
    .returning();
  if (!row) throw new Error('prescription not changed');
  return row;
}

/**
 * The draft's lines, whole, in the order given. A reason stays with the line of the same id while
 * its drug is the same; a line that names another drug is asked again.
 */
export async function writeLines(
  tx: Tx,
  tenantId: string,
  prescriptionId: string,
  lines: readonly (LineSaid & Pick<RxLineInput, 'id'>)[],
): Promise<void> {
  const held = new Map((await linesOf(tx, [prescriptionId])).map((l) => [l.id, l]));
  await tx.delete(prescriptionLine).where(eq(prescriptionLine.prescriptionId, prescriptionId));
  if (lines.length === 0) return;
  await tx.insert(prescriptionLine).values(
    lines.map(({ id, ...said }, i) => {
      const columns = columnsOf(said);
      const before = held.get(id);
      const kept = before && sameMedicine(before, columns) ? before : null;
      return {
        tenantId,
        prescriptionId,
        id,
        position: i + 1,
        ...columns,
        ackReason: kept?.ackReason ?? null,
        ackAt: kept?.ackAt ?? null,
        ackBy: kept?.ackBy ?? null,
        ackItemIds: kept?.ackItemIds ?? null,
        ackItemRevisions: kept?.ackItemRevisions ?? null,
        ackState: kept?.ackState ?? null,
      };
    }),
  );
}

const lineAt = (prescriptionId: string, id: string) =>
  and(eq(prescriptionLine.prescriptionId, prescriptionId), eq(prescriptionLine.id, id));

export async function acknowledgeLine(
  tx: Tx,
  { userId, at }: Writer,
  { prescriptionId, id }: Pick<LineRow, 'prescriptionId' | 'id'>,
  reason: string,
  state: 'match' | 'related',
  allergies: readonly SafetyAllergy[],
): Promise<void> {
  await tx
    .update(prescriptionLine)
    .set({
      ackReason: reason,
      ackAt: at,
      ackBy: userId,
      ackItemIds: allergies.map((a) => a.historyItemId),
      ackItemRevisions: allergies.map((a) => a.revision),
      ackState: state,
    })
    .where(lineAt(prescriptionId, id));
}

/**
 * Whether one of the clinic's own drugs in the draft was changed after the draft was: its lines are
 * looked up as they are now, and would print what the doctor has not read.
 */
export async function drugsChangedSince(
  tx: Tx,
  { id, updatedAt }: Pick<PrescriptionRow, 'id' | 'updatedAt'>,
): Promise<boolean> {
  const [changed] = await tx
    .select({ id: clinicDrug.id })
    .from(prescriptionLine)
    .innerJoin(clinicDrug, eq(clinicDrug.id, prescriptionLine.clinicDrugId))
    .where(and(eq(prescriptionLine.prescriptionId, id), gt(clinicDrug.updatedAt, updatedAt)))
    .limit(1);
  return changed !== undefined;
}

/** Marks the lines ticked for «الأدوية الحالية», before the draft closes. */
export async function tickMedications(
  tx: Tx,
  prescriptionId: string,
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0) return;
  await tx
    .update(prescriptionLine)
    .set({ toMedications: true })
    .where(
      and(
        eq(prescriptionLine.prescriptionId, prescriptionId),
        inArray(prescriptionLine.id, [...ids]),
      ),
    );
}

/** The ticked lines of the chart's other issued documents, the latest document's first. */
export function tickedElsewhere(tx: Tx, patientId: string, documentId: string) {
  return tx
    .select({ documentId: clinicalDocument.id, line: prescriptionLine })
    .from(clinicalDocument)
    .innerJoin(prescription, eq(prescription.documentId, clinicalDocument.id))
    .innerJoin(prescriptionLine, eq(prescriptionLine.prescriptionId, prescription.id))
    .where(
      and(
        eq(clinicalDocument.patientId, patientId),
        eq(clinicalDocument.state, 'issued'),
        ne(clinicalDocument.id, documentId),
        eq(prescriptionLine.toMedications, true),
      ),
    )
    .orderBy(desc(clinicalDocument.issuedAt), desc(clinicalDocument.id));
}

export async function deletePrescription(tx: Tx, id: string): Promise<void> {
  await tx.delete(prescriptionLine).where(eq(prescriptionLine.prescriptionId, id));
  await tx.delete(prescription).where(eq(prescription.id, id));
}

/** The prescription a document was issued from. */
export async function prescriptionOfDocument(
  tx: Tx,
  documentId: string,
): Promise<PrescriptionRow | undefined> {
  const [row] = await tx.select().from(prescription).where(eq(prescription.documentId, documentId));
  return row;
}

/** The one written instead of a cancelled document, still a draft or issued. */
export async function replacementOf(
  tx: Tx,
  documentId: string,
): Promise<PrescriptionRow | undefined> {
  const [row] = await tx
    .select()
    .from(prescription)
    .where(eq(prescription.replacesDocumentId, documentId));
  return row;
}

/** How many latest papers «آخر ما وصفت» looks through. */
const RECENT_PAPERS = 40;

/** The drugs of the doctor's latest issued prescriptions, each once, newest first (criterion 7). */
export async function recentDrugs(tx: Tx, memberId: string, lists: DrugLists): Promise<Drug[]> {
  const papers = await tx
    .select({ id: prescription.id })
    .from(clinicalDocument)
    .innerJoin(prescription, eq(prescription.documentId, clinicalDocument.id))
    .where(and(eq(clinicalDocument.doctorMemberId, memberId), eq(clinicalDocument.state, 'issued')))
    .orderBy(desc(clinicalDocument.issuedAt), desc(clinicalDocument.id))
    .limit(RECENT_PAPERS);
  const lines = await linesOf(
    tx,
    papers.map((p) => p.id),
  );
  const order = new Map(papers.map((p, i) => [p.id, i]));
  const said = lines
    .toSorted((a, b) => (order.get(a.prescriptionId) ?? 0) - (order.get(b.prescriptionId) ?? 0))
    .map(saidOf);
  const book = await drugBook(tx, lists, said);
  const recent: Drug[] = [];
  for (const { drug: ref } of said) {
    const drug = ref && book.of(ref);
    // An archived drug is not offered to write with.
    if (!drug || drug.state === 'archived' || recent.some((d) => sameDrug(d, drug))) continue;
    if (recent.push(drug) === PRESCRIPTION_RULES.recentMax) break;
  }
  return recent;
}

/** In how many issued prescriptions each of these clinic drugs is. */
export async function clinicDrugUses(tx: Tx, ids: readonly string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({
      id: prescriptionLine.clinicDrugId,
      n: countDistinct(prescriptionLine.prescriptionId),
    })
    .from(prescriptionLine)
    .innerJoin(prescription, eq(prescription.id, prescriptionLine.prescriptionId))
    .where(and(inArray(prescriptionLine.clinicDrugId, [...ids]), eq(prescription.state, 'issued')))
    .groupBy(prescriptionLine.clinicDrugId);
  return new Map(rows.map((r) => [r.id ?? '', r.n]));
}

/** One use of the doctor's own template; a template deleted meanwhile counts nothing. */
export async function useTemplate(tx: Tx, memberId: string, id: string, at: Date): Promise<void> {
  await tx
    .update(prescriptionTemplate)
    .set({ useCount: sql`${prescriptionTemplate.useCount} + 1`, lastUsedAt: at })
    .where(and(eq(prescriptionTemplate.id, id), eq(prescriptionTemplate.memberId, memberId)));
}
