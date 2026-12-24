// How a message is written, dropped and handed to a member (spec A-09 criteria 3, 6, 10, 35; slice
// A-09-03; ADR-0064), always in the caller's transaction: a rolled-back booking leaves no message.
// The `message` rows are the queue itself. A key is of one event of one appointment at one time, so
// the same thing never waits twice; a message that never left may be planned again under its key.

import { eventOnAtFirst, LOCKED_EVENTS } from '@shifa/contracts';
import {
  type DropReason,
  MESSAGE_EVENT_KEYS,
  type MessageEventKey,
  type MessageRowState,
  message,
  messageAttempt,
  messageEvent,
  messageTask,
  type TaskReason,
  type Tx,
} from '@shifa/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { signal } from '../../realtime/index.ts';

export type MessageRow = typeof message.$inferSelect;
export type NewMessage = typeof message.$inferInsert;

/** These a member never sends by hand: the booking was just said, the day's reminder went before. */
const NO_TASK: ReadonlySet<MessageEventKey> = new Set(['booked', 'reminder_soon']);
export const hasTask = (event: MessageEventKey): boolean => !NO_TASK.has(event);

/** Delays leave before anything else of the clinic (criterion 7). */
export const URGENT = 10;

/** Dropped for these, a message may be planned again: what it says is so once more. */
const MAY_RETURN: readonly DropReason[] = ['changed', 'event_off', 'settled'];

/** It reached the person, or may have. */
export const REACHED: readonly MessageRowState[] = [
  'sending',
  'sent',
  'delivered',
  'read',
  'maybe',
  'called',
];

/** Which events the clinic has on. */
export async function eventsOn(tx: Tx): Promise<ReadonlySet<MessageEventKey>> {
  const rows = await tx
    .select({ event: messageEvent.event, on: messageEvent.isOn })
    .from(messageEvent);
  const set = new Map(rows.map((r) => [r.event, r.on]));
  return new Set(
    MESSAGE_EVENT_KEYS.filter((e) => LOCKED_EVENTS.has(e) || (set.get(e) ?? eventOnAtFirst(e))),
  );
}

const CHUNK = 500;

/** Writes messages that wait for their time; a key that already waits, or left, stays as it is. */
export async function plan(tx: Tx, rows: readonly NewMessage[], now: Date): Promise<MessageRow[]> {
  const written: MessageRow[] = [];
  for (let i = 0; i < rows.length; i += CHUNK) {
    written.push(
      ...(await tx
        .insert(message)
        .values(rows.slice(i, i + CHUNK).map((r) => ({ ...r, createdAt: now, updatedAt: now })))
        .onConflictDoUpdate({
          target: [message.tenantId, message.key],
          set: {
            state: 'waiting',
            reason: null,
            channel: null,
            patientId: sql`excluded.patient_id`,
            doctorMemberId: sql`excluded.doctor_member_id`,
            branchId: sql`excluded.branch_id`,
            dueAt: sql`excluded.due_at`,
            latestAt: sql`excluded.latest_at`,
            endsAt: sql`excluded.ends_at`,
            updatedAt: now,
          },
          setWhere: sql`${eq(message.state, 'dropped')} and ${inArray(message.reason, [...MAY_RETURN])}`,
        })
        .returning()),
    );
  }
  return written;
}

/** What was waiting is not sent, and the tasks of what waited for a member close. */
export async function drop(
  tx: Tx,
  rows: readonly Pick<MessageRow, 'id' | 'branchId'>[],
  reason: DropReason | TaskReason,
  now: Date,
  from: readonly MessageRowState[] = ['waiting', 'manual'],
): Promise<void> {
  if (rows.length === 0) return;
  const ids = rows.map((r) => r.id);
  await tx
    .update(message)
    .set({ state: 'dropped', reason, updatedAt: now })
    .where(and(inArray(message.id, ids), inArray(message.state, [...from])));
  await closeTasks(tx, ids, now);
}

/**
 * Sends that did not succeed, of what is of no use any more (`why`): nobody is asked to repeat
 * them. One that may have left stays "maybe". None is left as being sent, which would hold the
 * clinic's turn.
 */
export async function endSends(
  tx: Tx,
  rows: readonly MessageRow[],
  { failure, why, now }: { failure: TaskReason; why: DropReason; now: Date },
): Promise<void> {
  if (failure !== 'maybe_sent') {
    await drop(tx, rows, why, now, ['waiting', 'manual', 'sending', 'sent']);
    return;
  }
  const ids = rows.map((r) => r.id);
  await moveTo(tx, ids, { state: 'maybe', reason: failure, now });
  await closeTasks(tx, ids, now);
}

/** Closes the open tasks of `ids`; the branches whose list changed. */
export async function closeTasks(tx: Tx, ids: readonly string[], now: Date): Promise<void> {
  if (ids.length === 0) return;
  const closed = await tx
    .update(messageTask)
    .set({ state: 'closed', version: sql`${messageTask.version} + 1`, updatedAt: now })
    .where(and(inArray(messageTask.messageId, [...ids]), eq(messageTask.state, 'open')))
    .returning({ tenantId: messageTask.tenantId, branchId: messageTask.branchId });
  await tellTasks(tx, closed);
}

/** «رسائل بانتظار الإرسال» of these branches is read again. */
export async function tellTasks(
  tx: Tx,
  rows: readonly { tenantId: string; branchId: string }[],
): Promise<void> {
  const branches = new Map(rows.map((r) => [r.branchId, r.tenantId]));
  for (const [branchId, tenantId] of branches) {
    await signal(tx, tenantId, branchId, { kind: 'messaging.tasks' });
  }
}

/**
 * No channel carries these: a member sends them, or calls. `maybe` stays so, as it may have gone.
 * What nobody sends by hand is dropped with the same reason. How many tasks were made.
 */
export async function toTasks(
  tx: Tx,
  items: readonly { row: MessageRow; reason: TaskReason; phoneE164?: string | null }[],
  now: Date,
): Promise<number> {
  const over = items.filter(({ row }) => row.endsAt <= now);
  for (const failure of new Set(over.map((i) => i.reason))) {
    const rows = over.filter((i) => i.reason === failure).map((i) => i.row);
    await endSends(tx, rows, { failure, why: 'expired', now });
  }
  const live = items.filter(({ row }) => row.endsAt > now);
  for (const reason of new Set(live.map((i) => i.reason))) {
    const of = live.filter((i) => i.reason === reason);
    const state = reason === 'maybe_sent' ? 'maybe' : null;
    await moveTo(
      tx,
      of.filter((i) => hasTask(i.row.event)).map((i) => i.row.id),
      {
        state: state ?? 'manual',
        reason,
        now,
      },
    );
    await moveTo(
      tx,
      of.filter((i) => !hasTask(i.row.event)).map((i) => i.row.id),
      {
        state: state ?? 'dropped',
        reason,
        now,
      },
    );
  }
  const kept = live.filter(({ row }) => hasTask(row.event));
  if (kept.length === 0) return 0;
  await tx.insert(messageAttempt).values(
    kept.map(({ row, reason }) => ({
      tenantId: row.tenantId,
      messageId: row.id,
      channel: 'manual' as const,
      state: 'waiting' as const,
      reason,
      startedAt: now,
    })),
  );
  await tx
    .insert(messageTask)
    .values(
      kept.map(({ row, reason }) => ({
        tenantId: row.tenantId,
        messageId: row.id,
        branchId: row.branchId,
        reason,
        closesAt: row.endsAt,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: [messageTask.tenantId, messageTask.messageId],
      set: {
        reason: sql`excluded.reason`,
        state: 'open',
        closesAt: sql`excluded.closes_at`,
        version: sql`${messageTask.version} + 1`,
        updatedAt: now,
      },
      // A member already dealt with it: it does not come back.
      setWhere: inArray(messageTask.state, ['open', 'closed']),
    });
  await tellTasks(
    tx,
    kept.map((k) => k.row),
  );
  return kept.length;
}

async function moveTo(
  tx: Tx,
  ids: readonly string[],
  to: { state: MessageRowState; reason: TaskReason; now: Date },
): Promise<void> {
  if (ids.length === 0) return;
  await tx
    .update(message)
    .set({
      state: to.state,
      reason: to.reason,
      ...(to.state === 'manual' ? { channel: 'manual' as const } : {}),
      updatedAt: to.now,
    })
    .where(inArray(message.id, [...ids]));
}
