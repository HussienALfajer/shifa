// The rows of addenda (spec A-07 criteria 20, 38; slice A-07-07): written once on a signed visit and
// never changed, and the notice its doctor has of another's until they open the visit (gap 8).
// Texts leave these rows only into the answer of a member who may read the visit: never into audit
// data, logs, errors or signals.
import type { Addendum } from '@shifa/contracts';
import { membership, type Tx, visitAddendum, visitAddendumNotice } from '@shifa/db';
import { and, asc, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { signal } from '../realtime/index.ts';
import type { VisitRow } from './visit-store.ts';

/**
 * The doctor's drafts to sign or their new addenda changed: their screens in the visit's branch
 * refetch the lists.
 */
export const unsignedSignal = (
  tx: Tx,
  tenantId: string,
  { branchId, doctorMemberId }: Pick<VisitRow, 'branchId' | 'doctorMemberId'>,
): Promise<void> =>
  signal(tx, tenantId, branchId, { kind: 'clinical.unsigned', memberId: doctorMemberId });

async function addendaWhere(tx: Tx, where: SQL): Promise<Addendum[]> {
  const rows = await tx
    .select({ addendum: visitAddendum, name: membership.displayName })
    .from(visitAddendum)
    .innerJoin(membership, eq(membership.id, visitAddendum.authorMemberId))
    .where(where)
    .orderBy(asc(visitAddendum.writtenAt), asc(visitAddendum.id));
  return rows.map(({ addendum, name }) => ({
    id: addendum.id,
    reason: addendum.reason,
    otherReason: addendum.otherReason,
    linkId: addendum.linkId,
    text: addendum.text,
    author: { memberId: addendum.authorMemberId, name },
    at: addendum.writtenAt.toISOString(),
  }));
}

/** A visit's addenda, oldest first. */
export const addendaOf = (tx: Tx, visitId: string): Promise<Addendum[]> =>
  addendaWhere(tx, eq(visitAddendum.visitId, visitId));

export async function findAddendum(tx: Tx, id: string): Promise<Addendum | undefined> {
  const [found] = await addendaWhere(tx, eq(visitAddendum.id, id));
  return found;
}

/** Which of these visits have an addendum (the timeline's mark). */
export async function visitsWithAddenda(tx: Tx, visitIds: readonly string[]): Promise<Set<string>> {
  if (visitIds.length === 0) return new Set();
  const rows = await tx
    .selectDistinct({ visitId: visitAddendum.visitId })
    .from(visitAddendum)
    .where(inArray(visitAddendum.visitId, [...visitIds]));
  return new Set(rows.map((r) => r.visitId));
}

/** Writes an addendum; `notify`: the visit's doctor, when another wrote it. */
export async function insertAddendum(
  tx: Tx,
  values: typeof visitAddendum.$inferInsert,
  notify: string | null,
): Promise<string> {
  const { tenantId, visitId, writtenAt } = values;
  const [row] = await tx.insert(visitAddendum).values(values).returning({ id: visitAddendum.id });
  if (!row) throw new Error('addendum not written');
  if (notify !== null) {
    await tx
      .insert(visitAddendumNotice)
      .values({ tenantId, addendumId: row.id, visitId, memberId: notify, createdAt: writtenAt });
  }
  return row.id;
}

/** The visit's doctor has read these addenda, no others; whether any was new. */
export async function seeAddenda(
  tx: Tx,
  { addendumIds, memberId, at }: { addendumIds: readonly string[]; memberId: string; at: Date },
): Promise<boolean> {
  if (addendumIds.length === 0) return false;
  const seen = await tx
    .update(visitAddendumNotice)
    .set({ seenAt: at })
    .where(
      and(
        inArray(visitAddendumNotice.addendumId, [...addendumIds]),
        eq(visitAddendumNotice.memberId, memberId),
        isNull(visitAddendumNotice.seenAt),
      ),
    )
    .returning({ id: visitAddendumNotice.addendumId });
  return seen.length > 0;
}
