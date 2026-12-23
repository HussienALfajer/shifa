// The photo of an expense's paper (spec A-07 criterion 57; slice A-07-09), inside the caller's clinic
// transaction. A photo is a row of its own beside the movement, which never changes; another one in
// its place is another row, so the newest is the one shown and the earlier ones stay.
import {
  type AuditEventName,
  auditEvent,
  type cashMovement,
  cashMovementPhoto,
  type Tx,
} from '@shifa/db';
import { asc, inArray } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import type { StoredFiles } from '../files/index.ts';

type MovementRow = Pick<typeof cashMovement.$inferSelect, 'id' | 'sessionId'>;

/** The file shown for each of these movements that has one. */
export async function photosOf(
  tx: Tx,
  movementIds: readonly string[],
): Promise<Map<string, string>> {
  if (movementIds.length === 0) return new Map();
  const rows = await tx
    .select({ movementId: cashMovementPhoto.movementId, fileId: cashMovementPhoto.fileId })
    .from(cashMovementPhoto)
    .where(inArray(cashMovementPhoto.movementId, [...movementIds]))
    // In the order written: a later row replaces an earlier one.
    .orderBy(asc(cashMovementPhoto.id));
  return new Map(rows.map((r) => [r.movementId, r.fileId]));
}

export async function auditPhoto(
  tx: Tx,
  scope: RequestScope,
  event: Extract<AuditEventName, `billing.expense_photo_${string}`>,
  { movement, fileId, requestId }: { movement: MovementRow; fileId: string; requestId: string },
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: movement.id,
    event,
    requestId,
    data: { sessionId: movement.sessionId, fileId },
  });
}

/** Takes the member's own sent photo for the expense; false when there is none to take. */
export async function attachPhoto(
  tx: Tx,
  scope: RequestScope,
  files: StoredFiles,
  input: { movement: MovementRow; fileId: string; requestId: string; at: Date },
): Promise<boolean> {
  const { movement, fileId, at } = input;
  if ((await files.take(tx, scope, fileId, { purpose: 'expense_photo' })) === null) return false;
  await tx.insert(cashMovementPhoto).values({
    tenantId: scope.tenantId,
    movementId: movement.id,
    fileId,
    attachedBy: scope.userId,
    attachedAt: at,
  });
  await auditPhoto(tx, scope, 'billing.expense_photo_attached', input);
  return true;
}
