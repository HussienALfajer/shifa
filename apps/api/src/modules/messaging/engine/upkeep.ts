// What the worker keeps in order beside the sends (spec A-09 criteria 9, 39, 43; slice A-09-04): a
// task whose appointment or due date has passed closes by itself, a branch is told once that tasks
// are near their time, and what is a year old goes. In the worker's transaction, which holds the
// clinic's WhatsApp row: the order of every writer here.
import { message, messageAttempt, messageReply, messageTask, notice, type Tx } from '@shifa/db';
import { and, asc, eq, gt, inArray, isNull, lt, lte, ne } from 'drizzle-orm';
import { addNotice, forgetNotices } from '../notices/notice-store.ts';
import { drop } from './ledger.ts';
import type { TruthPorts } from './ports.ts';
import { sortTruth } from './truth.ts';

const KEPT_MONTHS = 12;
const PURGE_BATCH = 1000;
const TASK_BATCH = 500;
/** A branch hears of its tasks this long before the first of them is over. */
const NEAR_MS = 2 * 3_600_000;

/** Ends what is over, tells of what is near, forgets old notices. */
export async function keepTasks(
  tx: Tx,
  tenantId: string,
  ports: TruthPorts,
  now: Date,
): Promise<void> {
  const over = await tx
    .select({ id: message.id, branchId: message.branchId })
    .from(messageTask)
    .innerJoin(message, eq(message.id, messageTask.messageId))
    .where(and(eq(messageTask.state, 'open'), lte(messageTask.closesAt, now)))
    .limit(TASK_BATCH);
  // One that may have left stays "maybe", and one that went but had no answer stays sent.
  await drop(tx, over, 'expired', now, ['manual']);
  await tellNear(tx, tenantId, ports, now);
  await forgetNotices(tx, now);
}

async function tellNear(tx: Tx, tenantId: string, ports: TruthPorts, now: Date): Promise<void> {
  const near = await tx
    .select({ row: message, taskId: messageTask.id, closesAt: messageTask.closesAt })
    .from(messageTask)
    .innerJoin(message, eq(message.id, messageTask.messageId))
    .where(
      and(
        eq(messageTask.state, 'open'),
        isNull(messageTask.noticedAt),
        ne(messageTask.reason, 'no_reply'),
        gt(messageTask.closesAt, now),
        lte(messageTask.closesAt, new Date(now.getTime() + NEAR_MS)),
      ),
    )
    .limit(TASK_BATCH);
  if (near.length === 0) return;
  const { live, stale } = await sortTruth(
    tx,
    near.map((n) => n.row),
    ports,
  );
  for (const [reason, rows] of stale) await drop(tx, rows, reason, now, ['manual']);
  await tx
    .update(messageTask)
    .set({ noticedAt: now })
    .where(
      inArray(
        messageTask.id,
        near.map((n) => n.taskId),
      ),
    );
  // Not everyone of the branch may know of an installment: the count leaves them out.
  const told = new Set(live.filter((r) => r.event !== 'installment').map((r) => r.id));
  const times = new Map<string, Date[]>();
  for (const { row, closesAt } of near) {
    if (told.has(row.id)) times.set(row.branchId, [...(times.get(row.branchId) ?? []), closesAt]);
  }
  for (const [branchId, all] of times) {
    const soonestAt = new Date(Math.min(...all.map((t) => t.getTime())));
    const count = all.length;
    await addNotice(tx, { tenantId, kind: 'tasks_due', branchId, at: now, count, soonestAt });
  }
}

/** A year after what they spoke of, messages go; the day's counts stay (messaging_daily). */
export async function forget(tx: Tx, now: Date): Promise<void> {
  const before = new Date(now);
  before.setUTCMonth(before.getUTCMonth() - KEPT_MONTHS);
  await forgetReplies(tx, before);
  const old = await tx
    .select({ id: message.id })
    .from(message)
    .where(lt(message.endsAt, before))
    .orderBy(asc(message.endsAt))
    .limit(PURGE_BATCH);
  if (old.length === 0) return;
  const ids = old.map((o) => o.id);
  await tx
    .update(messageReply)
    .set({ messageId: null })
    .where(inArray(messageReply.messageId, ids));
  await tx.delete(messageAttempt).where(inArray(messageAttempt.messageId, ids));
  await tx.delete(messageTask).where(inArray(messageTask.messageId, ids));
  await tx.delete(message).where(inArray(message.id, ids));
}

/** A year after the patient wrote; one still open is of an appointment long gone. */
async function forgetReplies(tx: Tx, before: Date): Promise<void> {
  const old = await tx
    .select({ id: messageReply.id })
    .from(messageReply)
    .where(lt(messageReply.at, before))
    .limit(PURGE_BATCH);
  if (old.length === 0) return;
  const ids = old.map((o) => o.id);
  await tx.delete(notice).where(inArray(notice.replyId, ids));
  await tx.delete(messageReply).where(inArray(messageReply.id, ids));
}
