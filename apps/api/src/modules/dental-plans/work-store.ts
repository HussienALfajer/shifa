// The rows of the work that is accounted for and what charges it (B-02-07), read and written in the
// transaction that holds the mouth. Teeth, amounts and reasons never leave them into audit data.
import {
  type DoneHowName,
  dentalCharge,
  dentalDone,
  dentalDoneRecord,
  dentalReview,
  type ReviewCauseName,
  type ReviewEndName,
  type Tx,
} from '@shifa/db';
import { and, eq, inArray, isNull, ne, or } from 'drizzle-orm';
import type { Typed } from '../billing/index.ts';

export type DoneRow = typeof dentalDone.$inferSelect;
export type ChargeRow = typeof dentalCharge.$inferSelect;
export type ReviewRow = typeof dentalReview.$inferSelect;
/** A work with the records it holds. */
export interface KeptWork {
  readonly row: DoneRow;
  readonly records: readonly {
    readonly id: string;
    readonly planned: boolean;
    readonly done: boolean;
  }[];
}

/** The works that hold one of these records, or that did one of these treatments, those taken back too. */
export async function worksOf(
  tx: Tx,
  {
    recordIds,
    itemIds,
  }: { readonly recordIds: readonly string[]; readonly itemIds: readonly string[] },
): Promise<KeptWork[]> {
  const holding =
    recordIds.length === 0
      ? []
      : await tx
          .selectDistinct({ id: dentalDoneRecord.doneId })
          .from(dentalDoneRecord)
          .where(and(inArray(dentalDoneRecord.recordId, [...recordIds]), dentalDoneRecord.held));
  const where = [
    ...(holding.length > 0
      ? [
          inArray(
            dentalDone.id,
            holding.map((h) => h.id),
          ),
        ]
      : []),
    ...(itemIds.length > 0 ? [inArray(dentalDone.planItemId, [...itemIds])] : []),
  ];
  if (where.length === 0) return [];
  const rows = await tx
    .select()
    .from(dentalDone)
    .where(or(...where))
    .orderBy(dentalDone.createdAt, dentalDone.id);
  if (rows.length === 0) return [];
  const records = await tx
    .select()
    .from(dentalDoneRecord)
    .where(
      and(
        inArray(
          dentalDoneRecord.doneId,
          rows.map((r) => r.id),
        ),
        dentalDoneRecord.held,
      ),
    );
  return rows.map((row) => ({
    row,
    records: records
      .filter((r) => r.doneId === row.id)
      .map(({ recordId: id, planned, done }) => ({ id, planned, done })),
  }));
}

/** The records of these works that stand, each work's own: not those it was planned as. */
export async function recordsOfWorks(
  tx: Tx,
  doneIds: readonly string[],
): Promise<{ doneId: string; recordId: string }[]> {
  const { doneId, recordId, held, planned } = dentalDoneRecord;
  if (doneIds.length === 0) return [];
  return tx
    .select({ doneId, recordId })
    .from(dentalDoneRecord)
    .where(and(inArray(doneId, [...doneIds]), held, eq(planned, false)));
}

/**
 * How many of this service the visit's other works that stand had to be reviewed, as one that reception
 * may have charged already: each of those lines is asked about once.
 */
export async function unitsAsked(
  tx: Tx,
  of: { readonly visitId: string; readonly serviceId: string; readonly doneId: string },
): Promise<number> {
  const { id, visitId, serviceId, undoneAt } = dentalDone;
  const { doneId, cause, units, endedHow } = dentalReview;
  const rows = await tx
    .select({ units })
    .from(dentalReview)
    .innerJoin(dentalDone, eq(id, doneId))
    .where(
      and(
        ...[eq(visitId, of.visitId), eq(serviceId, of.serviceId), isNull(undoneAt)],
        ...[ne(id, of.doneId), eq(cause, 'not_charged')],
        or(isNull(endedHow), ne(endedHow, 'gone')),
      ),
    );
  return rows.reduce((sum, r) => sum + r.units, 0);
}

/** How many lines without work gave way to this treatment in the visit, those of work undone too. */
export async function typedBefore(
  tx: Tx,
  of: { readonly visitId: string; readonly planItemId: string },
): Promise<number> {
  const { visitId, planItemId, typedUnits } = dentalDone;
  const rows = await tx
    .select({ typedUnits })
    .from(dentalDone)
    .where(and(eq(visitId, of.visitId), eq(planItemId, of.planItemId)));
  return rows.reduce((sum, r) => sum + r.typedUnits, 0);
}

/** The charges in force of these works and treatments, the first first. */
export async function chargesOf(
  tx: Tx,
  {
    doneIds,
    itemIds,
  }: { readonly doneIds: readonly string[]; readonly itemIds: readonly string[] },
): Promise<ChargeRow[]> {
  const where = [
    ...(doneIds.length > 0 ? [inArray(dentalCharge.doneId, [...doneIds])] : []),
    ...(itemIds.length > 0 ? [inArray(dentalCharge.planItemId, [...itemIds])] : []),
  ];
  if (where.length === 0) return [];
  return tx
    .select()
    .from(dentalCharge)
    .where(and(isNull(dentalCharge.endedAt), or(...where)))
    .orderBy(dentalCharge.createdAt, dentalCharge.id);
}

/** The invoices that a reduction took one of these treatments off whole: it charges them no more. */
export async function reducedInvoicesOf(tx: Tx, itemIds: readonly string[]) {
  if (itemIds.length === 0) return [];
  const { invoiceId, by, planItemId, endedHow } = dentalCharge;
  return tx
    .selectDistinct({ invoiceId, by })
    .from(dentalCharge)
    .where(and(inArray(planItemId, [...itemIds]), eq(endedHow, 'reduced')));
}

/** What waits in «حسابات تحتاج مراجعة» of these works and charges. */
export async function openReviewsOf(
  tx: Tx,
  {
    doneIds,
    chargeIds,
  }: { readonly doneIds: readonly string[]; readonly chargeIds: readonly string[] },
): Promise<ReviewRow[]> {
  const where = [
    ...(doneIds.length > 0 ? [inArray(dentalReview.doneId, [...doneIds])] : []),
    ...(chargeIds.length > 0 ? [inArray(dentalReview.chargeId, [...chargeIds])] : []),
  ];
  if (where.length === 0) return [];
  return tx
    .select()
    .from(dentalReview)
    .where(and(isNull(dentalReview.endedAt), or(...where)));
}

/** The charges whose row was ended with a reason, and what it said: that is not opened again. */
export async function leftCharges(
  tx: Tx,
  chargeIds: readonly string[],
): Promise<{ chargeId: string | null; cause: ReviewCauseName }[]> {
  if (chargeIds.length === 0) return [];
  const { chargeId, cause, endedHow } = dentalReview;
  return tx
    .selectDistinct({ chargeId, cause })
    .from(dentalReview)
    .where(and(inArray(chargeId, [...chargeIds]), eq(endedHow, 'leave')));
}

export interface Writer {
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
}
export async function insertWork(
  tx: Tx,
  { tenantId, userId, at }: Writer,
  row: Omit<typeof dentalDone.$inferInsert, 'tenantId' | 'createdBy' | 'createdAt'>,
): Promise<DoneRow> {
  const [made] = await tx
    .insert(dentalDone)
    .values({ ...row, tenantId, createdBy: userId, createdAt: at })
    .returning();
  if (!made) throw new Error('a work not written');
  return made;
}
export async function changeWork(
  tx: Tx,
  id: string,
  change: Partial<Omit<DoneRow, 'tenantId' | 'id' | 'visitId' | 'createdBy' | 'createdAt'>>,
): Promise<void> {
  await tx.update(dentalDone).set(change).where(eq(dentalDone.id, id));
}
/** What gave way to it, as its row keeps it. */
export const typedIn = (typed: Typed | null) => ({
  typedServiceId: typed?.serviceId ?? null,
  typedUnits: typed?.units ?? 0,
  typedByMemberId: typed?.by ?? null,
});
/** Its records are these; of the others it had, `held` says whether they stay accounted for. */
export async function writeRecords(
  tx: Tx,
  { tenantId }: Pick<Writer, 'tenantId'>,
  doneId: string,
  now: { readonly records: readonly string[]; readonly planned: readonly string[] },
  { done, held }: { readonly done: boolean; readonly held: boolean },
): Promise<void> {
  await tx
    .update(dentalDoneRecord)
    .set({ done: false, held: false })
    .where(eq(dentalDoneRecord.doneId, doneId));
  const rows = [
    ...now.records.map((recordId) => ({ recordId, planned: false })),
    ...now.planned.map((recordId) => ({ recordId, planned: true })),
  ];
  for (const { recordId, planned } of rows) {
    await tx
      .insert(dentalDoneRecord)
      .values({ tenantId, doneId, recordId, planned, done, held })
      .onConflictDoUpdate({
        target: [dentalDoneRecord.tenantId, dentalDoneRecord.doneId, dentalDoneRecord.recordId],
        set: { done, held },
      });
  }
}

export async function insertCharge(
  tx: Tx,
  { tenantId, userId, at }: Writer,
  row: Omit<typeof dentalCharge.$inferInsert, 'tenantId' | 'createdBy' | 'createdAt'>,
): Promise<ChargeRow> {
  const [made] = await tx
    .insert(dentalCharge)
    .values({ ...row, tenantId, createdBy: userId, createdAt: at })
    .returning();
  if (!made) throw new Error('a charge not written');
  return made;
}
export async function endCharge(
  tx: Tx,
  { at }: Pick<Writer, 'at'>,
  id: string,
  how: NonNullable<ChargeRow['endedHow']>,
): Promise<void> {
  // The line of one that was undone leaves its draft next.
  const line = how === 'undone' ? { lineId: null } : {};
  await tx
    .update(dentalCharge)
    .set({ endedAt: at, endedHow: how, ...line })
    .where(eq(dentalCharge.id, id));
}
export async function changeCharge(
  tx: Tx,
  id: string,
  change: Partial<Pick<ChargeRow, 'units' | 'invoiceId' | 'lineId'>>,
): Promise<void> {
  await tx.update(dentalCharge).set(change).where(eq(dentalCharge.id, id));
}

export interface ReviewOf {
  readonly branchId: string;
  readonly cause: ReviewCauseName;
  readonly doneId?: string;
  readonly chargeId?: string;
  readonly units: number;
  readonly day: string;
}
export async function openReview(
  tx: Tx,
  { tenantId, at: openedAt }: Pick<Writer, 'tenantId' | 'at'>,
  row: ReviewOf,
): Promise<ReviewRow> {
  const [made] = await tx
    .insert(dentalReview)
    .values({ ...row, tenantId, openedAt })
    .returning();
  if (!made) throw new Error('a review not written');
  return made;
}
export async function changeReview(tx: Tx, id: string, units: number): Promise<void> {
  await tx.update(dentalReview).set({ units }).where(eq(dentalReview.id, id));
}
export async function endReview(
  tx: Tx,
  { userId: endedBy, at: endedAt }: Pick<Writer, 'userId' | 'at'>,
  id: string,
  endedHow: ReviewEndName,
  reason: string | null = null,
): Promise<void> {
  await tx
    .update(dentalReview)
    .set({ endedAt, endedHow, endedBy, reason })
    .where(eq(dentalReview.id, id));
}

/** As a work says how it stands while nothing charges it. */
export const WAITS: readonly DoneHowName[] = ['waits_for_price', 'waits_for_review'];
