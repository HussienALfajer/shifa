// What a member does with one task (spec A-09 criteria 21, 36, 37, 53; slice A-09-04), in the
// caller's transaction. The message is locked first, then its task: the worker's own order. A
// reminder without an answer becomes a task here, when somebody first touches it; its message stays
// as it was sent.
import { NotFoundException } from '@nestjs/common';
import { type MessageTaskState, message, messageAttempt, messageTask, type Tx } from '@shifa/db';
import { and, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { ApiError } from '../../../platform/errors.ts';
import { assertSends, assertVisible, type MessagingWho } from '../access.ts';
import { type MessageRow, tellTasks } from '../engine/ledger.ts';
import type { TruthPorts } from '../engine/ports.ts';
import { sortTruth } from '../engine/truth.ts';
import { memberNames } from '../replies/reply-store.ts';
import { type TaskRow, unanswered } from './no-reply.ts';

/** A message held for a member's hand, with its task as it stands (null: nobody touched it). */
export interface Held {
  row: MessageRow;
  task: TaskRow | null;
}

const closed = () => new ApiError(409, 'task_closed');

/** `id` is a task's, or of an untouched reminder its message's. 404 hides what the member may not see. */
export async function holdTask(tx: Tx, who: MessagingWho, id: string): Promise<Held> {
  const [known] = await tx
    .select({ messageId: messageTask.messageId })
    .from(messageTask)
    .where(eq(messageTask.id, id));
  const [row] = await tx
    .select()
    .from(message)
    .where(eq(message.id, known?.messageId ?? id))
    .for('update');
  if (!row) throw new NotFoundException();
  assertSends(who, row.branchId);
  await assertVisible(tx, who, row);
  const [task] = await tx
    .select()
    .from(messageTask)
    .where(eq(messageTask.messageId, row.id))
    .for('update');
  return { row, task: task ?? null };
}

/** The task open and its message still true, else 409 `task_closed`. */
export async function openTask(
  tx: Tx,
  { row, task }: Held,
  ports: TruthPorts,
  now: Date,
): Promise<TaskRow> {
  if (row.endsAt <= now) throw closed();
  if (task?.state === 'open' && task.reason !== 'no_reply') {
    const { live } = await sortTruth(tx, [row], ports);
    if (live.length === 0) throw closed();
    return task;
  }
  // A message that waits for nobody is 404: it is no row of the list, and never was.
  const [silent] = await unanswered(tx, { messageId: row.id }, now);
  if (silent === undefined) {
    if (task === null) throw new NotFoundException();
    throw closed();
  }
  return silent.task ?? (await adopt(tx, row, now));
}

/** The untouched reminder gets its row. */
async function adopt(tx: Tx, row: MessageRow, now: Date): Promise<TaskRow> {
  const fresh = {
    reason: 'no_reply',
    state: 'open',
    closesAt: row.endsAt,
    noticedAt: now,
  } as const;
  const [task] = await tx
    .insert(messageTask)
    .values({
      ...fresh,
      tenantId: row.tenantId,
      messageId: row.id,
      branchId: row.branchId,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [messageTask.tenantId, messageTask.messageId],
      set: { ...fresh, ...UNTOUCHED, version: sql`${messageTask.version} + 1`, updatedAt: now },
    })
    .returning();
  if (!task) throw new Error('message task not written');
  return task;
}

/** Nobody has it, nobody dealt with it. */
export const UNTOUCHED = {
  takenBy: null,
  takenAt: null,
  handledBy: null,
  handledAt: null,
  way: null,
  commandId: null,
} as const;

/** 409 `taken` with who and since when, while another member has it. */
export async function assertMine(tx: Tx, task: TaskRow, memberId: string): Promise<void> {
  const { takenBy, takenAt } = task;
  if (takenBy === null || takenAt === null || takenBy === memberId) return;
  const names = await memberNames(tx, [takenBy]);
  const error = new ApiError(409, 'taken');
  error.figures = {
    taken: { memberId: takenBy, name: names.get(takenBy) ?? null, at: takenAt.toISOString() },
  };
  throw error;
}

/** Writes the task with its next version; the branch reads its list again. */
export async function writeTask(
  tx: Tx,
  task: TaskRow,
  set: Partial<typeof messageTask.$inferInsert>,
  now: Date,
): Promise<TaskRow> {
  const [written] = await tx
    .update(messageTask)
    .set({ ...set, version: sql`${messageTask.version} + 1`, updatedAt: now })
    .where(eq(messageTask.id, task.id))
    .returning();
  if (!written) throw new Error('message task not written');
  await tellTasks(tx, [written]);
  return written;
}

export interface Dealt {
  state: Extract<MessageTaskState, 'done' | 'dismissed'>;
  way: 'whatsapp' | 'call' | null;
  memberId: string;
  commandId: string;
  /** Which wording it was sent with, and to whom, by WhatsApp. */
  wording: { version: number; index: number } | null;
  phoneE164: string | null;
}

/** Sent by hand, called, or put aside: the task and its message; one that went by itself stays. */
export async function dealWith(
  tx: Tx,
  { row }: Held,
  task: TaskRow,
  of: Dealt,
  now: Date,
): Promise<{ row: MessageRow; task: TaskRow }> {
  const { state, way, memberId, commandId } = of;
  const written = await writeTask(
    tx,
    task,
    { state, way, commandId, handledBy: memberId, handledAt: now },
    now,
  );
  if (task.reason === 'no_reply') return { row, task: written };
  if (state === 'done') {
    const channel = way === 'call' ? ('call' as const) : ('manual' as const);
    await lastByHand(tx, row.id, { state: 'sent', channel, phoneE164: of.phoneE164, sentAt: now });
    const saved = await setMessage(tx, row.id, {
      state: way === 'call' ? 'called' : 'manual',
      channel,
      reason: null,
      sentAt: now,
      wordingVersion: of.wording?.version ?? null,
      wordingIndex: of.wording?.index ?? null,
      updatedAt: now,
    });
    return { row: saved, task: written };
  }
  await lastByHand(tx, row.id, { state: 'dropped' });
  // What may have left stays "maybe": putting it aside does not take it back.
  if (row.state === 'maybe') return { row, task: written };
  const saved = await setMessage(tx, row.id, {
    state: 'dropped',
    channel: null,
    reason: 'dismissed',
    updatedAt: now,
  });
  return { row: saved, task: written };
}

/** «تراجع»: the row waits again as it did; 409 `task_closed` once its time or its reason is gone. */
export async function reopen(
  tx: Tx,
  { row, task }: Held,
  of: { commandId: string; ports: TruthPorts },
  now: Date,
): Promise<{ row: MessageRow; task: TaskRow }> {
  if (task === null) throw new NotFoundException();
  const dealt = task.state === 'done' || task.state === 'dismissed';
  if (!dealt || row.endsAt <= now) throw closed();
  const { live } = await sortTruth(tx, [row], of.ports);
  if (live.length === 0 || (await saidSince(tx, row))) throw closed();
  const written = await writeTask(
    tx,
    task,
    { ...UNTOUCHED, state: 'open', commandId: of.commandId },
    now,
  );
  if (task.reason === 'no_reply') return { row, task: written };
  await lastByHand(tx, row.id, {
    state: 'waiting',
    channel: 'manual',
    phoneE164: null,
    sentAt: null,
  });
  const maybe = task.reason === 'maybe_sent';
  const saved = await setMessage(tx, row.id, {
    state: maybe ? 'maybe' : 'manual',
    channel: maybe ? 'whatsapp' : 'manual',
    reason: task.reason,
    sentAt: null,
    wordingVersion: null,
    wordingIndex: null,
    updatedAt: now,
  });
  return { row: saved, task: written };
}

/** Whether the same was sent again after this one was dealt with: undone, it would be told twice. */
async function saidSince(tx: Tx, row: MessageRow): Promise<boolean> {
  const { appointmentId, visitId, subjectAt } = row;
  if (appointmentId === null && visitId === null) return false;
  const [later] = await tx
    .select({ id: message.id })
    .from(message)
    .where(
      and(
        eq(message.event, row.event),
        ne(message.id, row.id),
        gte(message.createdAt, row.createdAt),
        ne(message.state, 'dropped'),
        appointmentId === null
          ? eq(message.visitId, visitId ?? '')
          : and(
              eq(message.appointmentId, appointmentId),
              subjectAt === null ? undefined : eq(message.subjectAt, subjectAt),
            ),
      ),
    )
    .limit(1);
  return later !== undefined;
}

async function setMessage(
  tx: Tx,
  id: string,
  set: Partial<typeof message.$inferInsert>,
): Promise<MessageRow> {
  const [row] = await tx.update(message).set(set).where(eq(message.id, id)).returning();
  if (!row) throw new Error('message not written');
  return row;
}

/** The attempt that waits for a member's hand, or the one they made. */
async function lastByHand(
  tx: Tx,
  messageId: string,
  set: Partial<typeof messageAttempt.$inferInsert>,
): Promise<void> {
  const [last] = await tx
    .select({ id: messageAttempt.id })
    .from(messageAttempt)
    .where(
      and(
        eq(messageAttempt.messageId, messageId),
        inArray(messageAttempt.channel, ['manual', 'call']),
      ),
    )
    .orderBy(desc(messageAttempt.id))
    .limit(1);
  if (last) await tx.update(messageAttempt).set(set).where(eq(messageAttempt.id, last.id));
}
