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
  patient,
  type TaskReason,
  type Tx,
} from '@shifa/db';
import { and, asc, eq, exists, gt, inArray, isNull, ne, not, sql } from 'drizzle-orm';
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

/** Whether a member sent the message by hand, or called (A-09-04). */
export const doneByHand = (tx: Tx) =>
  exists(
    tx
      .select({ id: messageTask.id })
      .from(messageTask)
      .where(
        and(
          eq(messageTask.messageId, message.id),
          eq(messageTask.state, 'done'),
          ne(messageTask.reason, 'no_reply'),
        ),
      ),
  );

/**
 * Waits for the rows and holds them, in one order. What a member's hand did meanwhile is in the task,
 * which only a statement after this one sees (READ COMMITTED).
 */
async function hold(tx: Tx, ids: readonly string[]): Promise<ReadonlySet<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx
    .select({ id: message.id })
    .from(message)
    .where(inArray(message.id, [...ids]))
    .orderBy(asc(message.id))
    .for('update');
  return new Set(rows.map((r) => r.id));
}

/**
 * What was waiting is not sent, and the tasks of what waited for a member close. What a member
 * already sent by hand stays as they said.
 */
export async function drop(
  tx: Tx,
  rows: readonly Pick<MessageRow, 'id' | 'branchId'>[],
  reason: DropReason | TaskReason,
  now: Date,
  from: readonly MessageRowState[] = ['waiting', 'manual'],
): Promise<void> {
  if (rows.length === 0) return;
  const ids = rows.map((r) => r.id);
  await hold(tx, ids);
  await tx
    .update(message)
    .set({ state: 'dropped', reason, updatedAt: now })
    .where(and(inArray(message.id, ids), inArray(message.state, [...from]), not(doneByHand(tx))));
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

/**
 * Closes the open tasks of `ids`. `but`: not the one that asks why nobody answered, when the news
 * is only that the message arrived.
 */
export async function closeTasks(
  tx: Tx,
  ids: readonly string[],
  now: Date,
  { but }: { but?: TaskReason } = {},
): Promise<void> {
  if (ids.length === 0) return;
  const closed = await tx
    .update(messageTask)
    .set({ state: 'closed', version: sql`${messageTask.version} + 1`, updatedAt: now })
    .where(
      and(
        inArray(messageTask.messageId, [...ids]),
        eq(messageTask.state, 'open'),
        but === undefined ? undefined : ne(messageTask.reason, but),
      ),
    )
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
        // Back after it closed, nobody has taken it, and its branch hears of it again.
        takenBy: sql`case when ${messageTask.state} = 'open' then ${messageTask.takenBy} end`,
        takenAt: sql`case when ${messageTask.state} = 'open' then ${messageTask.takenAt} end`,
        noticedAt: sql`case when ${messageTask.state} = 'open' then ${messageTask.noticedAt} end`,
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

/**
 * A phone turned the clinic's messages on: what waited for a member only because it had not goes
 * by itself while there is time, unless a member has it in hand (A-09-04). WhatsApp must be
 * linked; the caller holds its row.
 */
export async function backToQueue(tx: Tx, phoneE164: string, now: Date): Promise<void> {
  const untaken = () =>
    tx
      .select({ id: message.id })
      .from(messageTask)
      .innerJoin(message, eq(message.id, messageTask.messageId))
      .innerJoin(patient, eq(patient.id, message.patientId))
      .where(
        and(
          eq(patient.contactPhone, phoneE164),
          eq(messageTask.state, 'open'),
          inArray(messageTask.reason, ['no_opt_in', 'opted_out']),
          isNull(messageTask.takenBy),
          eq(message.state, 'manual'),
          gt(message.latestAt, now),
        ),
      );
  const held = await hold(
    tx,
    (await untaken()).map((r) => r.id),
  );
  if (held.size === 0) return;
  // Read again: a member may have taken or sent one while its row was waited for.
  const ids = (await untaken()).map((r) => r.id).filter((id) => held.has(id));
  if (ids.length === 0) return;
  const moved = await tx
    .update(message)
    .set({ state: 'waiting', channel: null, reason: null, dueAt: now, updatedAt: now })
    .where(and(inArray(message.id, ids), eq(message.state, 'manual'), not(doneByHand(tx))))
    .returning({ id: message.id });
  const back = moved.map((m) => m.id);
  if (back.length === 0) return;
  await tx
    .update(messageAttempt)
    .set({ state: 'dropped' })
    .where(
      and(
        inArray(messageAttempt.messageId, back),
        eq(messageAttempt.channel, 'manual'),
        eq(messageAttempt.state, 'waiting'),
      ),
    );
  await closeTasks(tx, back, now);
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
