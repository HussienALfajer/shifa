// The rows of consents to treatment (B-02-09), read and written in the transaction TenantDb opened.
// Words, names, teeth and reasons leave these rows into an audited answer or a paper alone.
import type { ConsentWords } from '@shifa/contracts';
import {
  attachment,
  type ConsentKeptWordName,
  clinicalDocument,
  dentalConsent,
  dentalConsentItem,
  dentalDone,
  dentalDoneConsent,
  dentalDoneRecord,
  dentalOfferItem,
  dentalPlanItem,
  type Tx,
  visit,
} from '@shifa/db';
import { and, count, desc, eq, inArray, isNotNull, isNull, ne, type SQL } from 'drizzle-orm';
import { numberOf } from '../clinical/index.ts';

export type ConsentRow = typeof dentalConsent.$inferSelect;
export type ConsentItemRow = typeof dentalConsentItem.$inferSelect;
/** A consent with the treatments it names. */
export interface KeptConsent {
  readonly row: ConsentRow;
  readonly items: readonly ConsentItemRow[];
  /** Of its document; null: it has none. */
  readonly number: string | null;
  /** The photo of the signed paper was hidden: it shows nothing any more. */
  readonly unseen: boolean;
}

export async function findConsent(tx: Tx, id: string): Promise<ConsentRow | undefined> {
  const [row] = await tx.select().from(dentalConsent).where(eq(dentalConsent.id, id));
  return row;
}
export async function consentOfHandOver(tx: Tx, id: string): Promise<ConsentRow | undefined> {
  const [row] = await tx.select().from(dentalConsent).where(eq(dentalConsent.handOverId, id));
  return row;
}
export async function lockConsent(tx: Tx, id: string): Promise<void> {
  await tx
    .select({ id: dentalConsent.id })
    .from(dentalConsent)
    .where(eq(dentalConsent.id, id))
    .for('update');
}

async function consentsWhere(tx: Tx, where: SQL): Promise<KeptConsent[]> {
  const { year, sequence } = clinicalDocument;
  const found = await tx
    .select({ row: dentalConsent, year, sequence, hiddenAt: attachment.hiddenAt })
    .from(dentalConsent)
    .leftJoin(clinicalDocument, eq(clinicalDocument.id, dentalConsent.documentId))
    .leftJoin(attachment, eq(attachment.id, dentalConsent.photoId))
    .where(where)
    .orderBy(desc(dentalConsent.createdAt), desc(dentalConsent.id));
  if (found.length === 0) return [];
  const items = await tx
    .select()
    .from(dentalConsentItem)
    .where(
      inArray(
        dentalConsentItem.consentId,
        found.map((f) => f.row.id),
      ),
    )
    .orderBy(dentalConsentItem.consentId, dentalConsentItem.position);
  return found.map(({ row, year, sequence, hiddenAt }) => ({
    row,
    items: items.filter((i) => i.consentId === row.id),
    number: year === null || sequence === null ? null : numberOf({ year, sequence }),
    unseen: hiddenAt !== null,
  }));
}
/** Every consent of a chart, the newest first. */
export const consentsOfChart = (tx: Tx, patientId: string): Promise<KeptConsent[]> =>
  consentsWhere(tx, eq(dentalConsent.patientId, patientId));
export async function keptConsent(tx: Tx, id: string): Promise<KeptConsent> {
  const [kept] = await consentsWhere(tx, eq(dentalConsent.id, id));
  if (!kept) throw new Error('a consent held and not found');
  return kept;
}

export async function insertConsent(
  tx: Tx,
  row: Omit<typeof dentalConsent.$inferInsert, 'words'> & { words: ConsentWords | null },
  items: readonly Omit<typeof dentalConsentItem.$inferInsert, 'tenantId' | 'consentId'>[],
): Promise<string> {
  const [made] = await tx
    .insert(dentalConsent)
    .values({ ...row, words: row.words && { ...row.words } })
    .returning({ id: dentalConsent.id });
  if (!made) throw new Error('a consent not written');
  const of = { tenantId: row.tenantId, consentId: made.id };
  await tx.insert(dentalConsentItem).values(items.map((i) => ({ ...i, ...of })));
  return made.id;
}

export type ConsentChange = Partial<
  Omit<
    ConsentRow,
    'tenantId' | 'id' | 'patientId' | 'fromPatientId' | 'version' | 'createdAt' | 'updatedAt'
  >
>;
/** One act on a consent that is held: its next version. */
export async function changeConsent(
  tx: Tx,
  { id, version }: Pick<ConsentRow, 'id' | 'version'>,
  at: Date,
  change: ConsentChange,
): Promise<ConsentRow> {
  const [now] = await tx
    .update(dentalConsent)
    .set({ ...change, version: version + 1, updatedAt: at })
    .where(and(eq(dentalConsent.id, id), eq(dentalConsent.version, version)))
    .returning();
  if (!now) throw new Error('a consent held and not written');
  return now;
}

/** Work of the chart that is done and stands, with what says which consent it needed. */
export interface DoneWork {
  readonly id: string;
  readonly planItemId: string | null;
  readonly serviceId: string | null;
  /** Of the treatment of the plan it carried out, as it was offered. */
  readonly offered: string | null;
  readonly recordIds: readonly string[];
  readonly createdAt: Date;
}
export async function doneWorksOf(tx: Tx, patientId: string): Promise<DoneWork[]> {
  const rows = await tx
    .select({
      ...{ id: dentalDone.id, planItemId: dentalDone.planItemId, serviceId: dentalDone.serviceId },
      ...{ createdAt: dentalDone.createdAt, offered: dentalOfferItem.consentKind },
    })
    .from(dentalDone)
    .innerJoin(visit, eq(visit.id, dentalDone.visitId))
    .leftJoin(dentalPlanItem, eq(dentalPlanItem.id, dentalDone.planItemId))
    .leftJoin(dentalOfferItem, eq(dentalOfferItem.id, dentalPlanItem.offerItemId))
    .where(and(eq(visit.patientId, patientId), isNull(dentalDone.undoneAt)));
  if (rows.length === 0) return [];
  const { doneId, recordId, held } = dentalDoneRecord;
  const records = await tx
    .select({ doneId, recordId })
    .from(dentalDoneRecord)
    .where(
      and(
        inArray(
          doneId,
          rows.map((r) => r.id),
        ),
        held,
      ),
    );
  return rows.map((row) => ({
    ...row,
    recordIds: records.filter((r) => r.doneId === row.id).map((r) => r.recordId),
  }));
}

/** What was kept of a work whose consent did not cover it, or did when it was done again. */
export interface KeptWord {
  readonly planItemId: string | null;
  readonly word: ConsentKeptWordName;
  readonly on: string | null;
}
/** Of the treatments of plans that are done, by treatment: the last word kept while its work stands. */
export async function keptWordsOf(
  tx: Tx,
  itemIds: readonly string[],
): Promise<ReadonlyMap<string, KeptWord>> {
  if (itemIds.length === 0) return new Map();
  const { planItemId, undoneAt, id } = dentalDone;
  const rows = await tx
    .select({ planItemId, word: dentalDoneConsent.word, on: dentalDoneConsent.consentOn })
    .from(dentalDoneConsent)
    .innerJoin(dentalDone, eq(id, dentalDoneConsent.doneId))
    .where(and(inArray(planItemId, [...itemIds]), isNull(undoneAt)))
    .orderBy(dentalDoneConsent.createdAt, dentalDoneConsent.id);
  return new Map(rows.flatMap((r) => (r.planItemId === null ? [] : [[r.planItemId, r] as const])));
}

/** Of the work of a chart that stands: the last word kept with each, where it is not `signed`. */
export async function wordsOfChart(tx: Tx, patientId: string) {
  const { word, consentOn: on, wentOn, createdBy, createdAt, id } = dentalDoneConsent;
  const rows = await tx
    .select({
      ...{ doneId: dentalDone.id, branchId: visit.branchId },
      ...{ word, on, wentOn, createdBy, createdAt },
    })
    .from(dentalDoneConsent)
    .innerJoin(dentalDone, eq(dentalDone.id, dentalDoneConsent.doneId))
    .innerJoin(visit, eq(visit.id, dentalDone.visitId))
    .where(and(eq(visit.patientId, patientId), isNull(dentalDone.undoneAt)))
    .orderBy(createdAt, id);
  const last = new Map(rows.map((r) => [r.doneId, r]));
  return [...last.values()].flatMap(({ word: kept, ...r }) =>
    kept === 'signed' ? [] : [{ ...r, word: kept }],
  );
}

export async function insertDoneConsent(
  tx: Tx,
  row: typeof dentalDoneConsent.$inferInsert,
): Promise<void> {
  await tx.insert(dentalDoneConsent).values(row).onConflictDoNothing();
}

/** How many consents were signed with each text of the clinic's own, on a screen or on paper. */
export async function signedCounts(tx: Tx): Promise<ReadonlyMap<string, number>> {
  const { textId, state } = dentalConsent;
  const rows = await tx
    .select({ textId, signed: count() })
    .from(dentalConsent)
    .where(and(isNotNull(textId), inArray(state, ['signed', 'on_paper', 'withdrawn'])))
    .groupBy(textId);
  return new Map(rows.flatMap((r) => (r.textId === null ? [] : [[r.textId, r.signed] as const])));
}

/** Whether another consent that stands has this photo for its signed paper (one sheet, one consent). */
export async function isPhotoTaken(tx: Tx, photoId: string): Promise<boolean> {
  const rows = await tx
    .select({ id: dentalConsent.id })
    .from(dentalConsent)
    .where(and(eq(dentalConsent.photoId, photoId), ne(dentalConsent.state, 'cancelled')))
    .limit(1);
  return rows.length > 0;
}
