// Isolation cases of the A-08-04 tables: the PDF kept with an issued document and its prints
// (append-only). The same ids in both clinics: unique within a clinic only.
import { asc, eq, isNull } from 'drizzle-orm';
import { clinicalDocument, documentPdf, documentPrint } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { DOCUMENT, documentRow } from './prescriptions.ts';
import { prepareVisit } from './visit.ts';

const AT = new Date('2026-12-24T08:00:00Z');

export async function prepareDocument(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(clinicalDocument).values(documentRow(tenantId)));
  }
}

export const documentPdfCase = defineIsolationCase({
  table: 'document_pdf',
  prepare: prepareDocument,
  updatable: { column: 'attempts', value: '1' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(documentPdf).values({ tenantId, documentId: DOCUMENT, nextAttemptAt: AT });
  },
  paths: {
    'the copies owed': (tx) =>
      tx
        .select()
        .from(documentPdf)
        .where(isNull(documentPdf.fileId))
        .orderBy(asc(documentPdf.nextAttemptAt)),
    'a document’s copy': (tx) =>
      tx.select().from(documentPdf).where(eq(documentPdf.documentId, DOCUMENT)),
  },
});

export const documentPrintCase = defineIsolationCase({
  table: 'document_print',
  prepare: prepareDocument,
  seed: async (tx, tenantId) => {
    await tx.insert(documentPrint).values({
      tenantId,
      documentId: DOCUMENT,
      commandId: fixtureId('isolation print command'),
      mark: 'original',
      printedBy: fixtureId('isolation printer'),
      printedAt: AT,
    });
  },
  paths: {
    'a document’s prints': (tx) =>
      tx
        .select()
        .from(documentPrint)
        .where(eq(documentPrint.documentId, DOCUMENT))
        .orderBy(asc(documentPrint.printedAt)),
    'a print by its command': (tx) =>
      tx
        .select()
        .from(documentPrint)
        .where(eq(documentPrint.commandId, fixtureId('isolation print command'))),
  },
});
