// The rows that follow an issued document (spec A-08 criteria 22, 25, 56; slice A-08-04): its prints,
// append-only, and the PDF kept with it, named once.
import { clinicalDocument, documentPdf, documentPrint, type Tx } from '@shifa/db';
import { and, asc, count, desc, eq, inArray, isNull, lte, min, sql } from 'drizzle-orm';
import type { DocumentRow } from './documents-store.ts';

export type PrintRow = typeof documentPrint.$inferSelect;
export type OwedPdf = typeof documentPdf.$inferSelect;

/** Newest first. */
export const printsOf = (tx: Tx, documentId: string): Promise<PrintRow[]> =>
  tx
    .select()
    .from(documentPrint)
    .where(eq(documentPrint.documentId, documentId))
    .orderBy(desc(documentPrint.printedAt), desc(documentPrint.id));

/** The first print: the original, and whose it was. */
export async function firstPrint(tx: Tx, documentId: string): Promise<PrintRow | undefined> {
  const [row] = await tx
    .select()
    .from(documentPrint)
    .where(eq(documentPrint.documentId, documentId))
    .orderBy(asc(documentPrint.printedAt), asc(documentPrint.id))
    .limit(1);
  return row;
}

export async function printOfCommand(tx: Tx, commandId: string): Promise<PrintRow | undefined> {
  const [row] = await tx.select().from(documentPrint).where(eq(documentPrint.commandId, commandId));
  return row;
}

export async function insertPrint(
  tx: Tx,
  values: typeof documentPrint.$inferInsert,
): Promise<PrintRow> {
  const [row] = await tx.insert(documentPrint).values(values).returning();
  if (!row) throw new Error('print not written');
  return row;
}

export interface Printed {
  readonly firstAt: Date;
  readonly count: number;
  /** A paper without «ملغاة» came out: to be taken back once the document is cancelled. */
  readonly unmarked: boolean;
}

/** Of those printed at all. */
export async function printedOf(tx: Tx, ids: readonly string[]): Promise<Map<string, Printed>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({
      id: documentPrint.documentId,
      firstAt: min(documentPrint.printedAt),
      count: count(),
      unmarked: sql<boolean>`bool_or(${documentPrint.mark} <> 'cancelled')`,
    })
    .from(documentPrint)
    .where(inArray(documentPrint.documentId, [...ids]))
    .groupBy(documentPrint.documentId);
  return new Map(
    rows.flatMap(({ id, firstAt, ...rest }) => (firstAt ? [[id, { firstAt, ...rest }]] : [])),
  );
}

/** The document, held until the transaction ends: one print of it at a time. */
export async function lockDocument(tx: Tx, id: string): Promise<DocumentRow | undefined> {
  const [row] = await tx
    .select()
    .from(clinicalDocument)
    .where(eq(clinicalDocument.id, id))
    .for('update');
  return row;
}

/** «استُردّت»: once, on a cancelled document the caller holds. */
export async function recoverDocument(
  tx: Tx,
  { userId, at }: { userId: string; at: Date },
  id: string,
): Promise<DocumentRow> {
  const [row] = await tx
    .update(clinicalDocument)
    .set({ recoveredAt: at, recoveredBy: userId, version: sql`${clinicalDocument.version} + 1` })
    .where(eq(clinicalDocument.id, id))
    .returning();
  if (!row) throw new Error('document not recovered');
  return row;
}

/** Says that a copy of the document is owed; nothing when it was said before. */
export async function owePdf(
  tx: Tx,
  { tenantId, documentId, at }: { tenantId: string; documentId: string; at: Date },
): Promise<void> {
  await tx
    .insert(documentPdf)
    .values({ tenantId, documentId, nextAttemptAt: at })
    .onConflictDoNothing({ target: [documentPdf.tenantId, documentPdf.documentId] });
}

/** The files kept with these documents, for those that have one. */
export async function pdfsOf(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: documentPdf.documentId, fileId: documentPdf.fileId })
    .from(documentPdf)
    .where(inArray(documentPdf.documentId, [...ids]));
  return new Map(rows.flatMap(({ id, fileId }) => (fileId === null ? [] : [[id, fileId]])));
}

/** The next copy due at `at`, taken until `until`: another process passes over it. */
export async function claimPdf(
  tx: Tx,
  { at, until }: { at: Date; until: Date },
): Promise<OwedPdf | undefined> {
  const [due] = await tx
    .select({ id: documentPdf.id })
    .from(documentPdf)
    .where(and(isNull(documentPdf.fileId), lte(documentPdf.nextAttemptAt, at)))
    .orderBy(asc(documentPdf.nextAttemptAt), asc(documentPdf.id))
    .limit(1)
    .for('update', { skipLocked: true });
  if (!due) return undefined;
  const [row] = await tx
    .update(documentPdf)
    .set({ attempts: sql`${documentPdf.attempts} + 1`, nextAttemptAt: until })
    .where(eq(documentPdf.id, due.id))
    .returning();
  return row;
}

/** Names the file of a copy; false when another one was named first. */
export async function namePdf(
  tx: Tx,
  id: string,
  { fileId, at }: { fileId: string; at: Date },
): Promise<boolean> {
  const rows = await tx
    .update(documentPdf)
    .set({ fileId, storedAt: at })
    .where(and(eq(documentPdf.id, id), isNull(documentPdf.fileId)))
    .returning({ id: documentPdf.id });
  return rows.length === 1;
}

export async function putOffPdf(tx: Tx, id: string, nextAttemptAt: Date): Promise<void> {
  await tx
    .update(documentPdf)
    .set({ nextAttemptAt })
    .where(and(eq(documentPdf.id, id), isNull(documentPdf.fileId)));
}

/** When the clinic's next owed copy may be tried. */
export async function nextPdfAt(tx: Tx): Promise<Date | null> {
  const [row] = await tx
    .select({ at: min(documentPdf.nextAttemptAt) })
    .from(documentPdf)
    .where(isNull(documentPdf.fileId));
  return row?.at ?? null;
}
