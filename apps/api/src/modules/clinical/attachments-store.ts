// The rows of the chart's attachments (spec A-07 criteria 22, 25, 53, 54; slice A-07-09). Never
// deleted; a chart merge moves them (patients/merge-clinical.ts). The note of a hidden one leaves
// its row only into the answer of a member who may see it: never into audit data, logs or signals.
import type { AttachmentType } from '@shifa/contracts';
import { attachment, type Tx, visit } from '@shifa/db';
import { and, desc, eq, inArray, isNotNull, isNull, lt, or, type SQL, sql } from 'drizzle-orm';
import { holdChart } from '../patients/index.ts';
import type { Cursor } from './timeline.ts';
import { type ClinicalActor, standing } from './visit-store.ts';

export type AttachmentRow = typeof attachment.$inferSelect;

export async function findAttachment(tx: Tx, id: string): Promise<AttachmentRow | undefined> {
  const [row] = await tx.select().from(attachment).where(eq(attachment.id, id));
  return row;
}

/** The attachment locked until the transaction ends, its chart held first as a merge locks. */
export async function lockAttachment(tx: Tx, id: string): Promise<AttachmentRow | undefined> {
  const found = await findAttachment(tx, id);
  if (!found) return undefined;
  await holdChart(tx, found.patientId);
  const [row] = await tx.select().from(attachment).where(eq(attachment.id, id)).for('update');
  return row;
}

export interface AttachmentFilter {
  type?: AttachmentType | undefined;
  /** The hidden ones too. */
  hidden?: boolean | undefined;
  /** Only what this member attached. */
  uploaderId?: string | undefined;
  visitId?: string | undefined;
  /** Only those that name a tooth (B-01-06). */
  ofTeeth?: boolean | undefined;
  /** Only of this doctor's visits, in these branches. */
  ofDoctor?: { memberId: string; branches: readonly string[] } | undefined;
  before?: Cursor | undefined;
  limit?: number | undefined;
}

/** A chart's attachments, newest first. */
export async function chartAttachments(
  tx: Tx,
  patientId: string,
  { type, hidden, uploaderId, visitId, ofTeeth, ofDoctor, before, limit }: AttachmentFilter = {},
): Promise<AttachmentRow[]> {
  const where: (SQL | undefined)[] = [eq(attachment.patientId, patientId)];
  if (hidden !== true) where.push(isNull(attachment.hiddenAt));
  if (ofTeeth === true) where.push(sql`cardinality(${attachment.teeth}) > 0`);
  if (type !== undefined) where.push(eq(attachment.type, type));
  if (uploaderId !== undefined) where.push(eq(attachment.uploaderMemberId, uploaderId));
  if (visitId !== undefined) where.push(eq(attachment.visitId, visitId));
  if (ofDoctor) {
    if (ofDoctor.branches.length === 0) return [];
    const visits = tx
      .select({ id: visit.id })
      .from(visit)
      .where(
        and(
          eq(visit.patientId, patientId),
          eq(visit.doctorMemberId, ofDoctor.memberId),
          inArray(visit.branchId, [...ofDoctor.branches]),
          standing,
        ),
      );
    where.push(inArray(attachment.visitId, visits));
  }
  if (before) {
    where.push(
      or(
        lt(attachment.uploadedAt, before.at),
        and(eq(attachment.uploadedAt, before.at), lt(attachment.id, before.id)),
      ),
    );
  }
  const rows = tx
    .select()
    .from(attachment)
    .where(and(...where))
    .orderBy(desc(attachment.uploadedAt), desc(attachment.id));
  return limit === undefined ? rows : rows.limit(limit);
}

export const hiddenCount = (tx: Tx, patientId: string): Promise<number> =>
  tx.$count(attachment, and(eq(attachment.patientId, patientId), isNotNull(attachment.hiddenAt)));

export async function insertAttachment(
  tx: Tx,
  { tenantId, userId, at }: ClinicalActor & { userId: string },
  input: Pick<
    typeof attachment.$inferInsert,
    | 'patientId'
    | 'fileId'
    | 'type'
    | 'paperDate'
    | 'teeth'
    | 'visitId'
    | 'afterSigning'
    | 'uploaderMemberId'
  >,
): Promise<AttachmentRow> {
  const [row] = await tx
    .insert(attachment)
    .values({ tenantId, ...input, uploadedAt: at, updatedAt: at, updatedBy: userId })
    .returning();
  if (!row) throw new Error('attachment not written');
  return row;
}

/** Changes a locked attachment. */
export async function changeAttachment(
  tx: Tx,
  { userId, at }: ClinicalActor & { userId: string },
  id: string,
  set: Partial<
    Pick<
      AttachmentRow,
      | 'type'
      | 'paperDate'
      | 'teeth'
      | 'visitId'
      | 'afterSigning'
      | 'hiddenAt'
      | 'hiddenByMemberId'
      | 'hiddenReason'
      | 'hiddenNote'
    >
  >,
): Promise<AttachmentRow> {
  const [row] = await tx
    .update(attachment)
    .set({
      ...set,
      version: sql`${attachment.version} + 1`,
      updatedAt: at,
      updatedBy: userId,
    })
    .where(eq(attachment.id, id))
    .returning();
  if (!row) throw new Error('attachment not changed');
  return row;
}
