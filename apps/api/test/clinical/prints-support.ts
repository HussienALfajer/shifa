// Helpers of the A-08-04 tests: the print, stored PDF, «أوراق اليوم» and blank sheet routes checked
// against their contracts, and the rows behind them read as the superuser.
import { randomUUID } from 'node:crypto';
import { BlankSheet, PrintedDocument, TodayDocument, TodayDocuments } from '@shifa/contracts';
import {
  clinicalDocument,
  documentPdf,
  documentPrint,
  realtimeOutbox,
  storedFile,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { type DayWorld, get, post } from '../queue/support.ts';
import { okBody } from './drugs-support.ts';

const db = () => superuserDb(workerDatabaseName());

export const printRaw = (w: DayWorld, cookie: string, id: string, commandId = randomUUID()) =>
  post(w.world.app, `/clinical/documents/${id}/prints`, { commandId }, cookie);
export const printed = (res: LightMyRequestResponse) => PrintedDocument.parse(okBody(res));
export const printOf = async (...asked: Parameters<typeof printRaw>) =>
  printed(await printRaw(...asked));

export const fileRaw = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, `/clinical/documents/${id}/file`, cookie);

export const todayRaw = (w: DayWorld, cookie: string, body: Record<string, unknown> = {}) =>
  post(
    w.world.app,
    '/clinical/documents/today',
    { query: null, doctorId: null, state: null, ...body },
    cookie,
  );
export const todaysPapers = async (
  w: DayWorld,
  cookie: string,
  body: Record<string, unknown> = {},
) => TodayDocuments.parse(okBody(await todayRaw(w, cookie, body)));

export const recoverRaw = (w: DayWorld, cookie: string, id: string, commandId = randomUUID()) =>
  post(w.world.app, `/clinical/documents/${id}/recovered`, { commandId }, cookie);
export const recovered = (res: LightMyRequestResponse) => TodayDocument.parse(okBody(res));

export const blankRaw = (w: DayWorld, cookie: string, doctorId: string) =>
  get(w.world.app, `/clinical/blank-sheet?doctorId=${doctorId}`, cookie);
export const blankSheet = (res: LightMyRequestResponse) => BlankSheet.parse(okBody(res));

export const printRows = (documentId: string) =>
  db()
    .select()
    .from(documentPrint)
    .where(eq(documentPrint.documentId, documentId))
    .orderBy(asc(documentPrint.printedAt), asc(documentPrint.id));

/** The copy owed or kept, with its file. */
export async function pdfRow(documentId: string) {
  const [row] = await db()
    .select({ pdf: documentPdf, file: storedFile })
    .from(documentPdf)
    .leftJoin(storedFile, eq(storedFile.id, documentPdf.fileId))
    .where(eq(documentPdf.documentId, documentId));
  return row;
}

/** The clinic's stored files that are PDFs of documents, and its copies that name one. */
export const filesOfDocuments = (tenantId: string): Promise<number> =>
  db().$count(
    storedFile,
    and(eq(storedFile.tenantId, tenantId), eq(storedFile.purpose, 'document')),
  );
export const keptCopies = (tenantId: string): Promise<number> =>
  db().$count(documentPdf, and(eq(documentPdf.tenantId, tenantId), isNotNull(documentPdf.fileId)));

/** Rewrites when and where a document was issued, or when it was cancelled, past its guard. */
export async function moveDocument(
  id: string,
  set: Partial<Pick<typeof clinicalDocument.$inferInsert, 'issuedAt' | 'branchId' | 'cancelledAt'>>,
): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.execute(sql`set local session_replication_role = replica`);
    await tx.update(clinicalDocument).set(set).where(eq(clinicalDocument.id, id));
  });
}

/** How often the branch's screens were told that its papers changed. */
export const paperSignals = async (tenantId: string): Promise<number> =>
  db().$count(
    realtimeOutbox,
    and(
      eq(realtimeOutbox.tenantId, tenantId),
      sql`${realtimeOutbox.payload} ->> 'kind' = 'clinical.documents'`,
    ),
  );
