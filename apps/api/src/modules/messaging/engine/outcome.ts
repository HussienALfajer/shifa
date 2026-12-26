// What came of a message that left (spec A-09 criteria 10, 11, 38; slice A-09-03; ADR-0036,
// ADR-0038), in one transaction that holds the clinic's WhatsApp row: the attempt, the message and
// the day's counts. A send whose outcome is unknown is never repeated: a member decides. Ticks come
// in any order and only move a message forward; one from the phone takes back "it failed". What
// failed is a member's only while it is still so: a move or a new delay may have come meanwhile.
import { type MessageEventKey, message, messageAttempt, messageTask, type Tx } from '@shifa/db';
import { and, eq, gt, inArray, lt, ne } from 'drizzle-orm';
import { pauseSending } from '../breaker.ts';
import type { SendOutcome } from '../gateway.ts';
import { countToday, saveSession, sessionRow } from '../session-store.ts';
import { type Claimed, SEND_MS } from './due.ts';
import { closeTasks, endSends, type MessageRow, toTasks } from './ledger.ts';
import type { TruthPorts } from './ports.ts';
import type { PushOutcome } from './push.ts';
import { gapMs } from './timing.ts';
import { sortTruth } from './truth.ts';

const MINUTE = 60_000;
/** After a gateway that did not take it, a message lets those behind it go first. */
const BACK_OFF = 5 * MINUTE;

type Attempt = typeof messageAttempt.$inferSelect;

/** Writes what the gateway answered; `random` sets the gap before the next one. */
export async function recordSend(
  tx: Tx,
  claimed: Claimed,
  sent: SendOutcome,
  of: { now: Date; random: number; ports: TruthPorts },
): Promise<void> {
  const { now } = of;
  const { row, attemptId } = claimed;
  const session = await sessionRow(tx, { lock: true });
  const nextSendAt = new Date(now.getTime() + gapMs(of.random));
  if (session) await saveSession(tx, session, { nextSendAt }, { told: false });
  // WhatsApp's warning is of the clinic, whatever became of the message meanwhile.
  if (sent.kind === 'refused_by_whatsapp' && session) {
    const requestId = `message-${row.id}`;
    await pauseSending(tx, session, { cause: sent.cause, at: now, now, requestId });
  }
  const [held] = await tx
    .select({ state: message.state })
    .from(message)
    .where(eq(message.id, row.id))
    .for('update');
  // Unanswered for too long, it was given to a member as "maybe": only "sent" says more than that.
  if (held?.state !== 'sending' && !(held?.state === 'maybe' && sent.kind === 'sent')) return;
  if (sent.kind === 'failed' && sent.notSent === true) {
    // The gateway is away and nothing left: it waits in its place, and the attempt never was.
    await tx.delete(messageAttempt).where(eq(messageAttempt.id, attemptId));
    await tx
      .update(message)
      .set({
        state: 'waiting',
        channel: null,
        dueAt: new Date(Math.min(now.getTime() + BACK_OFF, row.latestAt.getTime())),
        updatedAt: now,
      })
      .where(eq(message.id, row.id));
    if (session?.status === 'linked' && session.gatewayDownAt === null) {
      await saveSession(tx, session, { gatewayDownAt: now });
    }
    return;
  }
  const { tenantId } = row;
  if (sent.kind === 'sent') {
    await closeTasks(tx, [row.id], now);
    await tx
      .update(message)
      .set({ state: 'sent', reason: null, sentAt: now, updatedAt: now })
      .where(eq(message.id, row.id));
    await moveAttempt(tx, attemptId, { state: 'sent', messageKey: sent.key, sentAt: now });
    await countToday(tx, tenantId, 'sent', now);
    return;
  }
  const maybe = sent.kind === 'unknown';
  const reason = maybe ? 'maybe_sent' : 'failed';
  const state = maybe ? 'maybe' : 'failed';
  await moveAttempt(tx, attemptId, { state, reason, ...(maybe ? {} : { failedAt: now }) });
  await countToday(tx, tenantId, 'failed', now);
  await giveUp(tx, [row], { reason, ports: of.ports, now });
}

/** Sends that did not succeed: to members what still holds, and only that. */
async function giveUp(
  tx: Tx,
  rows: readonly MessageRow[],
  of: { reason: 'failed' | 'maybe_sent'; ports: TruthPorts | null; now: Date },
): Promise<void> {
  const { reason, now } = of;
  const { live, stale } = await sortTruth(tx, rows, of.ports);
  for (const [why, ended] of stale) await endSends(tx, ended, { failure: reason, why, now });
  await toTasks(
    tx,
    live.map((row) => ({ row, reason })),
    now,
  );
}

const moveAttempt = (tx: Tx, id: string, set: Partial<Attempt>) =>
  tx.update(messageAttempt).set(set).where(eq(messageAttempt.id, id));

/** Sends that nobody answered in two minutes: their process is gone, and they may have left. */
export async function endLostSends(tx: Tx, ports: TruthPorts, now: Date): Promise<void> {
  const lost = await tx
    .select()
    .from(message)
    .where(
      and(eq(message.state, 'sending'), lt(message.updatedAt, new Date(now.getTime() - SEND_MS))),
    )
    .for('update');
  if (lost.length === 0) return;
  await tx
    .update(messageAttempt)
    .set({ state: 'maybe', reason: 'maybe_sent' })
    .where(
      and(
        inArray(
          messageAttempt.messageId,
          lost.map((r) => r.id),
        ),
        eq(messageAttempt.state, 'waiting'),
        eq(messageAttempt.channel, 'whatsapp'),
      ),
    );
  // A push that was cut is followed by the next channel: twice in the app is one line there.
  const pushed = lost.filter((r) => r.channel === 'push');
  for (const row of pushed) await afterPush(tx, row, { heard: false, now });
  const left = lost.filter((r) => r.channel !== 'push');
  await giveUp(tx, left, { reason: 'maybe_sent', ports, now });
}

/** What a push service accepted waits for the app's receipt, then goes on (ADR-0038). */
export async function recordPush(
  tx: Tx,
  claimed: Claimed & { channel: 'push' },
  outcomes: readonly PushOutcome[],
  now: Date,
): Promise<void> {
  const accepted = outcomes.includes('sent');
  // The app's receipt may have come first: it says more than this.
  await tx
    .update(messageAttempt)
    .set({
      state: accepted ? 'sent' : 'failed',
      ...(accepted ? { sentAt: now } : { failedAt: now, reason: 'failed' as const }),
    })
    .where(and(eq(messageAttempt.id, claimed.attemptId), eq(messageAttempt.state, 'waiting')));
  const reachable = claimed.devices.some((d, i) => outcomes[i] === 'sent' && !d.silent);
  await afterPush(tx, claimed.row, { heard: reachable, now });
}

/** When the next channel takes over if no receipt came. */
export function fallbackAt(event: MessageEventKey, endsAt: Date, now: Date): Date {
  const soon = new Date(now.getTime() + 2 * MINUTE);
  if (event === 'installment') return new Date(now.getTime() + 60 * MINUTE);
  if (event !== 'reminder') return soon;
  const hourBefore = new Date(endsAt.getTime() - 60 * MINUTE);
  return hourBefore > soon ? hourBefore : soon;
}

async function afterPush(
  tx: Tx,
  row: MessageRow,
  { heard, now }: { heard: boolean; now: Date },
): Promise<void> {
  const dueAt = heard ? fallbackAt(row.event, row.endsAt, now) : now;
  const room = new Date(Math.min(dueAt.getTime() + 30 * MINUTE, row.endsAt.getTime()));
  await tx
    .update(message)
    .set({
      state: 'waiting',
      dueAt,
      latestAt: room > row.latestAt ? room : row.latestAt,
      updatedAt: now,
    })
    .where(and(eq(message.id, row.id), eq(message.state, 'sending')));
}

/**
 * The app says it has the message: the next channel is not needed. `phoneE164`: the proven number of
 * the account that says so; one a relative follows the chart with stops nothing.
 */
export async function pushReceipt(
  tx: Tx,
  { messageId, phoneE164 }: { messageId: string; phoneE164: string },
  now: Date,
): Promise<boolean> {
  const [attempt] = await tx
    .update(messageAttempt)
    .set({ state: 'delivered', deliveredAt: now })
    .where(
      and(
        eq(messageAttempt.messageId, messageId),
        eq(messageAttempt.phoneE164, phoneE164),
        eq(messageAttempt.channel, 'push'),
        inArray(messageAttempt.state, ['waiting', 'sent', 'failed']),
      ),
    )
    .returning({ id: messageAttempt.id });
  if (!attempt) return false;
  const [row] = await tx.select().from(message).where(eq(message.id, messageId)).for('update');
  if (!row || !(await receiptDecides(tx, row))) return true;
  await closeTasks(tx, [row.id], now, { but: 'no_reply' });
  await tx
    .update(message)
    .set({ state: 'delivered', channel: 'push', reason: null, deliveredAt: now, updatedAt: now })
    .where(eq(message.id, row.id));
  return true;
}

/**
 * Whether the app's word ends the message: it waits for a next channel, or for a member who has not
 * dealt with it yet (audit L-3). What is leaving by WhatsApp, or left, has its own ticks.
 */
async function receiptDecides(tx: Tx, row: MessageRow): Promise<boolean> {
  if (row.state === 'waiting') return true;
  if (row.state === 'sending') return row.channel === 'push';
  return (row.state === 'manual' || row.state === 'maybe') && (await isOurs(tx, row));
}

/**
 * A tick of one of our messages, matched by its key. `early` when one is being sent right now,
 * whose key this may be: the gateway is asked to deliver the tick again.
 */
export async function messageTick(
  tx: Tx,
  tick: { key: string; ack: number },
  now: Date,
): Promise<'moved' | 'known' | 'early' | 'unknown'> {
  const [found] = await tx
    .select({ attempt: messageAttempt, row: message })
    .from(messageAttempt)
    .innerJoin(message, eq(message.id, messageAttempt.messageId))
    .where(and(eq(messageAttempt.messageKey, tick.key), eq(messageAttempt.channel, 'whatsapp')))
    .for('update');
  if (!found) {
    const [sending] = await tx
      .select({ id: message.id })
      .from(message)
      .where(
        and(
          eq(message.state, 'sending'),
          eq(message.channel, 'whatsapp'),
          gt(message.updatedAt, new Date(now.getTime() - SEND_MS)),
        ),
      )
      .limit(1);
    return sending ? 'early' : 'unknown';
  }
  const { attempt, row } = found;
  if (tick.ack === -1) return sendFailed(tx, attempt, row, now);
  if (tick.ack < 2) return 'known';
  const state = tick.ack >= 3 ? 'read' : 'delivered';
  if (attempt.state === 'read' || attempt.state === state) return 'known';
  const times = {
    deliveredAt: attempt.deliveredAt ?? now,
    ...(state === 'read' ? { readAt: now } : {}),
  };
  await moveAttempt(tx, attempt.id, { state, reason: null, failedAt: null, ...times });
  // A member may have dealt with it after a failure: their word stays. An open task closes.
  if (!(await isOurs(tx, row))) return 'moved';
  await closeTasks(tx, [row.id], now, { but: 'no_reply' });
  await tx
    .update(message)
    .set({ state, channel: 'whatsapp', reason: null, ...times, updatedAt: now })
    .where(eq(message.id, row.id));
  return 'moved';
}

/** Whether WhatsApp's word still decides: no member has sent it, called or put it aside. */
async function isOurs(tx: Tx, row: MessageRow): Promise<boolean> {
  if (row.state === 'called' || row.state === 'dropped') return false;
  const [task] = await tx
    .select({ state: messageTask.state })
    .from(messageTask)
    // Asking why nobody answered says nothing of the message itself.
    .where(and(eq(messageTask.messageId, row.id), ne(messageTask.reason, 'no_reply')));
  return task === undefined || task.state === 'open' || task.state === 'closed';
}

/** WhatsApp says it failed. After any sign of the phone it did arrive: such a word is ignored. */
async function sendFailed(
  tx: Tx,
  attempt: Attempt,
  row: MessageRow,
  now: Date,
): Promise<'moved' | 'known'> {
  if (attempt.state !== 'sent') return 'known';
  await moveAttempt(tx, attempt.id, { state: 'failed', reason: 'failed', failedAt: now });
  await countToday(tx, row.tenantId, 'failed', now);
  if (row.state === 'sent' && row.channel === 'whatsapp') {
    await giveUp(tx, [row], { reason: 'failed', ports: null, now });
  }
  return 'moved';
}
