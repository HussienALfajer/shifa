// The offline upload's stored results (spec A-05 criteria 23, 24; slice A-05-09): each command's
// result is inserted in the transaction that applied it (or stored its conflict or rejection), so
// a repeat of the command answers the same result, remaps included. A stored result names no one:
// the conflict's member and device are ids, named when answered. The device's row is the lock:
// two uploads of one device (two tabs, a retry racing the first) apply each command once, one
// after the other. Results older than `keepDays` are deleted on a later upload (no job).
import {
  OFFLINE_COMMAND_RULES,
  type OfflineCommand,
  type OfflineCommandResult,
  type OfflineOutcome,
} from '@shifa/contracts';
import {
  memberDevice,
  type OfflineStoredResult,
  offlineCommand,
  queueCommand,
  type Tx,
} from '@shifa/db';
import { and, eq, isNull, lt } from 'drizzle-orm';
import { deviceLabels, namesByUser } from '../appointments/index.ts';

export type StoredRow = typeof offlineCommand.$inferSelect;

export const EMPTY_RESULT: OfflineStoredResult = {
  remaps: {},
  conflict: null,
  notice: null,
  duplicateOf: [],
  rejected: null,
};

/**
 * Locks the session's device row until the transaction ends (two uploads of one device queue
 * here); false when it was revoked meanwhile.
 */
export async function lockDevice(tx: Tx, deviceId: string): Promise<boolean> {
  const rows = await tx
    .select({ id: memberDevice.id })
    .from(memberDevice)
    .where(and(eq(memberDevice.id, deviceId), isNull(memberDevice.revokedAt)))
    .for('update');
  return rows.length === 1;
}

/** The stored result of a command id, if it was answered before. */
export async function storedResult(tx: Tx, commandId: string): Promise<StoredRow | undefined> {
  const [row] = await tx.select().from(offlineCommand).where(eq(offlineCommand.id, commandId));
  return row;
}

/** Whether an online queue write kept this command id (sent online first, its answer lost). */
export async function keptOnline(tx: Tx, commandId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: queueCommand.id })
    .from(queueCommand)
    .where(eq(queueCommand.id, commandId));
  return row !== undefined;
}

export async function storeResult(
  tx: Tx,
  input: {
    tenantId: string;
    deviceId: string;
    userId: string;
    command: Pick<OfflineCommand, 'commandId' | 'type' | 'deviceTime'>;
    outcome: OfflineOutcome;
    result: OfflineStoredResult;
  },
): Promise<StoredRow> {
  const [row] = await tx
    .insert(offlineCommand)
    .values({
      tenantId: input.tenantId,
      id: input.command.commandId,
      deviceId: input.deviceId,
      userId: input.userId,
      type: input.command.type,
      outcome: input.outcome,
      result: input.result,
      deviceTime: new Date(input.command.deviceTime),
    })
    .returning();
  if (!row) throw new Error('offline result not stored');
  return row;
}

/** Deletes the clinic's results older than `keepDays`. */
export async function pruneResults(tx: Tx, now: Date): Promise<void> {
  const before = new Date(now.getTime() - OFFLINE_COMMAND_RULES.keepDays * 86_400_000);
  await tx.delete(offlineCommand).where(lt(offlineCommand.receivedAt, before));
}

/**
 * Stored rows as the contract's results: `applied` answered again is `replayed`; a conflict's
 * member and device named now.
 */
export async function answerResults(
  tx: Tx,
  rows: readonly { row: StoredRow; again: boolean }[],
): Promise<OfflineCommandResult[]> {
  const conflicts = rows.flatMap(({ row }) => (row.result.conflict ? [row.result.conflict] : []));
  const names = await namesByUser(
    tx,
    conflicts.map((c) => c.byUserId),
  );
  const labels = await deviceLabels(
    tx,
    conflicts.map((c) => c.deviceId),
  );
  return rows.map(({ row, again }) => {
    const r = row.result;
    const outcome: OfflineOutcome = again && row.outcome === 'applied' ? 'replayed' : row.outcome;
    return {
      commandId: row.id,
      outcome,
      remaps: r.remaps,
      conflict: r.conflict
        ? {
            code: r.conflict.code as NonNullable<OfflineCommandResult['conflict']>['code'],
            detail: {
              byName: r.conflict.byUserId ? (names.get(r.conflict.byUserId) ?? null) : null,
              at: r.conflict.at,
              deviceLabel: r.conflict.deviceId ? (labels.get(r.conflict.deviceId) ?? null) : null,
            },
          }
        : null,
      notice: r.notice as OfflineCommandResult['notice'],
      duplicateOf: r.duplicateOf,
      rejected: r.rejected as OfflineCommandResult['rejected'],
      created: createdOf(row),
    };
  });
}

/**
 * What an applied registration or walk-in made (A-05-16): the chart, and the walk-in's
 * appointment; what a billing command wrote (A-06-08: the invoice and receipt, for the reprint),
 * also under a conflict it kept; null for every other type and a rejection.
 */
function createdOf(row: StoredRow): OfflineCommandResult['created'] {
  const { invoiceId, receiptId } = row.result;
  if (row.outcome !== 'rejected' && (invoiceId || receiptId)) {
    return { ...(invoiceId ? { invoiceId } : {}), ...(receiptId ? { receiptId } : {}) };
  }
  if (row.outcome !== 'applied' && row.outcome !== 'replayed') return null;
  const { patientId, appointmentId } = row.result;
  if (row.type === 'register_patient' && patientId) return { patientId };
  if (row.type === 'add_walk_in' && patientId && appointmentId) {
    return { appointmentId, patientId };
  }
  return null;
}
