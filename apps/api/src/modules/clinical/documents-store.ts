// The rows of issued documents and their numbers (spec A-08 criteria 9, 10, 21, 49, 50; slice
// A-08-03), read and written in the transaction TenantDb opened. A document is written once; what
// changes after is its cancelling, and the chart it is in when a merge moves it
// (patients/merge-clinical.ts). Its content leaves these rows only into an audited read.
import type { DocumentHead, DocumentKind } from '@shifa/contracts';
import { clinicalDocument, documentCounter, membership, type Tx } from '@shifa/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { pdfsOf, printedOf } from './document-copies-store.ts';
import { opensOffers, seesPaper } from './offer-papers.ts';
import { type ClinicalWho, mayPrintIn, mayWrite, rolesIn } from './visit-access.ts';

export type DocumentRow = typeof clinicalDocument.$inferSelect;

/** `2026-000123` (criterion 21). */
export const numberOf = ({ year, sequence }: Pick<DocumentRow, 'year' | 'sequence'>): string =>
  `${String(year)}-${String(sequence).padStart(6, '0')}`;

export async function findDocument(tx: Tx, id: string): Promise<DocumentRow | undefined> {
  const [row] = await tx.select().from(clinicalDocument).where(eq(clinicalDocument.id, id));
  return row;
}

/** Its row held until the transaction ends, for a document no visit holds. */
export async function lockDocument(tx: Tx, id: string): Promise<void> {
  await tx
    .select({ id: clinicalDocument.id })
    .from(clinicalDocument)
    .where(eq(clinicalDocument.id, id))
    .for('no key update');
}

export async function numberOfDocument(tx: Tx, id: string): Promise<string> {
  const [row] = await tx
    .select({ year: clinicalDocument.year, sequence: clinicalDocument.sequence })
    .from(clinicalDocument)
    .where(eq(clinicalDocument.id, id));
  if (!row) throw new Error('a document named and not found');
  return numberOf(row);
}

/**
 * The next number of the clinic's kind and year. The counter's row stays locked until the
 * transaction ends: two at once get two, and one that is rolled back leaves no gap.
 */
export async function nextSequence(
  tx: Tx,
  tenantId: string,
  kind: DocumentKind,
  year: number,
): Promise<number> {
  const [row] = await tx
    .insert(documentCounter)
    .values({ tenantId, kind, year, last: 1 })
    .onConflictDoUpdate({
      target: [documentCounter.tenantId, documentCounter.kind, documentCounter.year],
      set: { last: sql`${documentCounter.last} + 1` },
    })
    .returning();
  if (!row) throw new Error('no document number');
  return row.last;
}

export async function insertDocument(
  tx: Tx,
  values: typeof clinicalDocument.$inferInsert,
): Promise<DocumentRow> {
  const [row] = await tx.insert(clinicalDocument).values(values).returning();
  if (!row) throw new Error('document not written');
  return row;
}

export async function cancelDocument(
  tx: Tx,
  { userId, at }: { userId: string; at: Date },
  id: string,
  { reasonKey, note }: { reasonKey: DocumentRow['cancelReason']; note: string | null },
): Promise<DocumentRow> {
  const [row] = await tx
    .update(clinicalDocument)
    .set({
      state: 'cancelled',
      cancelledAt: at,
      cancelledBy: userId,
      cancelReason: reasonKey,
      cancelNote: note,
      version: sql`${clinicalDocument.version} + 1`,
    })
    .where(eq(clinicalDocument.id, id))
    .returning();
  if (!row) throw new Error('document not cancelled');
  return row;
}

/** What the member may do with a document they read: only its own doctor cancels it (criterion 49). */
function allowedOnDocument(
  who: ClinicalWho,
  { state, kind, doctorMemberId, branchId }: DocumentRow,
  me: string | null,
): DocumentHead['allowed'] {
  if (me === null) return [];
  const own = me === doctorMemberId;
  const writes = mayWrite(who, branchId);
  const prints = ownPaper(who, { doctorMemberId, branchId }, me) || mayPrintIn(who, branchId);
  if (kind === 'dental_offer') {
    // A new version or a stop of its plan does what cancelling would.
    const desk = who.principal.support === undefined && opensOffers(who, branchId);
    return desk || (prints && seesPaper(who, { kind, branchId })) ? ['print_document'] : [];
  }
  // Cancelled where it is read as a consent (`Consent.allowed`).
  if (kind === 'dental_consent') {
    return prints && seesPaper(who, { kind, branchId }) ? ['print_document'] : [];
  }
  return [
    ...(own && writes && state === 'issued' ? (['cancel_document'] as const) : []),
    // The mouth is issued again from the chart, not from a cancelled paper.
    ...(own && writes && state === 'issued' && kind !== 'dental_chart'
      ? (['replace_document'] as const)
      : []),
    ...(writes && kind === 'prescription' ? (['copy_lines'] as const) : []),
    ...(prints ? (['print_document'] as const) : []),
  ];
}

/** A doctor prints what they issued, also with the print key switched off (never in support). */
export const ownPaper = (
  who: ClinicalWho,
  { doctorMemberId, branchId }: Pick<DocumentRow, 'doctorMemberId' | 'branchId'>,
  me: string | null,
): boolean =>
  who.principal.support === undefined &&
  me === doctorMemberId &&
  rolesIn(who.principal, branchId).includes('doctor');

/** Documents as lists and cards show them, for the member `me`; nothing of their content. */
export async function documentHeads(
  tx: Tx,
  who: ClinicalWho,
  me: string | null,
  rows: readonly DocumentRow[],
): Promise<Map<string, DocumentHead>> {
  if (rows.length === 0) return new Map();
  const doctors = await tx
    .select({ id: membership.id, name: membership.displayName, status: membership.status })
    .from(membership)
    .where(inArray(membership.id, [...new Set(rows.map((r) => r.doctorMemberId))]));
  const { id, year, sequence, replacesDocumentId } = clinicalDocument;
  const before = rows.flatMap((r) => r.replacesDocumentId ?? []);
  const replaced =
    before.length === 0
      ? []
      : await tx.select({ id, year, sequence }).from(clinicalDocument).where(inArray(id, before));
  const cancelled = rows.filter((r) => r.state === 'cancelled').map((r) => r.id);
  const replacing =
    cancelled.length === 0
      ? []
      : await tx
          .select({ id, year, sequence, of: replacesDocumentId })
          .from(clinicalDocument)
          .where(and(inArray(replacesDocumentId, cancelled)));
  const ids = rows.map((r) => r.id);
  const stored = await pdfsOf(tx, ids);
  const printed = await printedOf(tx, ids);
  const refOf = (row: { id: string; year: number; sequence: number } | undefined) =>
    row ? { id: row.id, number: numberOf(row) } : null;
  return new Map(
    rows.map((row) => {
      const doctor = doctors.find((d) => d.id === row.doctorMemberId);
      if (!doctor) throw new Error('a document without its doctor');
      const prints = printed.get(row.id);
      const head: DocumentHead = {
        id: row.id,
        kind: row.kind,
        number: numberOf(row),
        state: row.state,
        issuedAt: row.issuedAt.toISOString(),
        doctor: { memberId: doctor.id, name: doctor.name, active: doctor.status === 'active' },
        cancelled:
          row.cancelledAt === null || row.cancelReason === null
            ? null
            : {
                at: row.cancelledAt.toISOString(),
                reasonKey: row.cancelReason,
                note: row.cancelNote,
              },
        replaces: refOf(replaced.find((d) => d.id === row.replacesDocumentId)),
        replacedBy: refOf(replacing.find((d) => d.of === row.id)),
        storedCopy: stored.has(row.id) ? 'ready' : 'pending',
        printed: prints ? { firstAt: prints.firstAt.toISOString(), count: prints.count } : null,
        allowed: allowedOnDocument(who, row, me),
      };
      return [row.id, head];
    }),
  );
}

export async function documentHead(
  tx: Tx,
  who: ClinicalWho,
  me: string | null,
  row: DocumentRow,
): Promise<DocumentHead> {
  const head = (await documentHeads(tx, who, me, [row])).get(row.id);
  if (!head) throw new Error('no head of a document');
  return head;
}
