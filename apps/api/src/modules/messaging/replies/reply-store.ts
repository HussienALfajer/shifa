// Patients' replies that a person must decide (spec A-09 criteria 17, 18, 40; slice A-09-04): their
// kind and time, never what was written. One open reply per appointment and kind. Whatever changes
// the appointment closes its replies in the same transaction, after the appointment's own row was
// locked (the order of every writer here), and the branch's screens and bells read again.
import { NotFoundException } from '@nestjs/common';
import type { AppointmentReply, ReplyHandled } from '@shifa/contracts';
import {
  type MessageReplyKind,
  type MessageReplyOutcome,
  membership,
  messageReply,
  type NoticeKindKey,
  type Tx,
} from '@shifa/db';
import { and, asc, desc, eq, inArray, isNull, lte } from 'drizzle-orm';
import { ApiError } from '../../../platform/errors.ts';
import { signal } from '../../realtime/index.ts';
import { memberOfUser } from '../../scheduling/index.ts';
import { assertSends, type MessagingWho } from '../access.ts';
import { tellNotices } from '../audience.ts';
import { addNotice, ringAgain } from '../notices/notice-store.ts';

export type ReplyRow = typeof messageReply.$inferSelect;

/** A late word nobody looked at stops asking after three days: one written before this. */
export const lateSince = (now: Date): Date => new Date(now.getTime() - 3 * 86_400_000);

const NOTICE_OF: Record<MessageReplyKind, NoticeKindKey> = {
  cancel_request: 'cancel_request',
  unclear: 'unclear_reply',
  late: 'late_reply',
};

export interface NewReply {
  tenantId: string;
  branchId: string;
  appointmentId: string;
  messageId: string | null;
  kind: MessageReplyKind;
  subjectAt: Date;
  /** When the patient wrote. */
  at: Date;
}

/**
 * Leaves it to a person; one that already waits is not told of again. Whoever changes their mind
 * again and again of one time gets the same reply opened again, with its notice, so what a phone
 * writes adds no rows without end. The caller holds the appointment's row.
 */
export async function openReply(tx: Tx, of: NewReply, now: Date): Promise<void> {
  const { tenantId, branchId, kind } = of;
  const same = await tx
    .select()
    .from(messageReply)
    .where(and(eq(messageReply.appointmentId, of.appointmentId), eq(messageReply.kind, kind)))
    .orderBy(desc(messageReply.at));
  const open = same.find((r) => r.outcome === null);
  // A late one that stopped asking is free for the next word.
  if (open && !(kind === 'late' && open.at < lateSince(now))) return;
  const again =
    open ??
    same.find((r) => r.handledBy === null && r.subjectAt.getTime() === of.subjectAt.getTime());
  const told = { tenantId, kind: NOTICE_OF[kind], branchId, at: now };
  if (again) {
    const { at, messageId, subjectAt } = of;
    await tx
      .update(messageReply)
      .set({ outcome: null, handledAt: null, at, messageId, subjectAt })
      .where(eq(messageReply.id, again.id));
    await ringAgain(tx, { ...told, replyId: again.id });
  } else {
    const [row] = await tx.insert(messageReply).values(of).returning({ id: messageReply.id });
    if (!row) throw new Error('reply not written');
    await addNotice(tx, { ...told, replyId: row.id });
  }
  await signal(tx, tenantId, branchId, { kind: 'messaging.replies' });
}

/** Closes the appointment's open replies: a member dealt with it, or the patient's next answer. */
export async function closeReplies(
  tx: Tx,
  of: {
    tenantId: string;
    appointmentId: string;
    outcome: MessageReplyOutcome;
    /** A membership id. */
    handledBy: string | null;
    now: Date;
    kinds?: readonly MessageReplyKind[];
    /** Only those written by then. */
    until?: Date;
  },
): Promise<void> {
  const closed = await tx
    .update(messageReply)
    .set({ outcome: of.outcome, handledBy: of.handledBy, handledAt: of.now })
    .where(
      and(
        eq(messageReply.appointmentId, of.appointmentId),
        isNull(messageReply.outcome),
        of.kinds === undefined ? undefined : inArray(messageReply.kind, [...of.kinds]),
        of.until === undefined ? undefined : lte(messageReply.at, of.until),
      ),
    )
    .returning({ branchId: messageReply.branchId });
  await tellClosed(tx, of.tenantId, closed);
}

/**
 * The appointment changed by a member (`userId`) or by the system: nothing is left to decide, of
 * what the patient wrote before `until`. The caller holds the appointment's row.
 */
export async function settleReplies(
  tx: Tx,
  of: {
    tenantId: string;
    appointmentId: string;
    outcome: MessageReplyOutcome;
    userId: string | null;
    now: Date;
    until?: Date;
  },
): Promise<void> {
  const { userId, ...rest } = of;
  const [open] = await tx
    .select({ id: messageReply.id })
    .from(messageReply)
    .where(and(eq(messageReply.appointmentId, of.appointmentId), isNull(messageReply.outcome)))
    .limit(1);
  if (!open) return;
  const handledBy = userId === null ? null : await memberOfUser(tx, userId);
  await closeReplies(tx, { ...rest, handledBy });
}

/** 409 `reply_handled` with who, once somebody dealt with it. */
export async function assertReplyOpen(tx: Tx, row: ReplyRow): Promise<void> {
  const handled = await handledOf(tx, row);
  if (handled === null) return;
  const error = new ApiError(409, 'reply_handled');
  error.figures = { replyHandled: handled };
  throw error;
}

/** The reply a member answers with a change of its appointment: 404 for another's, 409 once closed. */
export async function assertAnswers(
  tx: Tx,
  who: MessagingWho,
  of: { replyId: string; appointmentId: string; branchId: string },
): Promise<void> {
  assertSends(who, of.branchId);
  const [row] = await tx
    .select()
    .from(messageReply)
    .where(eq(messageReply.id, of.replyId))
    .for('update');
  if (row?.appointmentId !== of.appointmentId) throw new NotFoundException();
  await assertReplyOpen(tx, row);
}

/** The list and the bells of a closed reply's branch. */
export async function tellClosed(
  tx: Tx,
  tenantId: string,
  rows: readonly { branchId: string }[],
): Promise<void> {
  for (const branchId of new Set(rows.map((r) => r.branchId))) {
    await signal(tx, tenantId, branchId, { kind: 'messaging.replies' });
    await tellNotices(tx, { tenantId, kind: 'cancel_request', branchId });
  }
}

/** The mark of each appointment whose patient's answer waits. */
export async function replyMarks(
  tx: Tx,
  appointmentIds: readonly string[],
): Promise<ReadonlyMap<string, AppointmentReply>> {
  if (appointmentIds.length === 0) return new Map();
  const rows = await tx
    .select({ id: messageReply.appointmentId, kind: messageReply.kind })
    .from(messageReply)
    .where(
      and(
        inArray(messageReply.appointmentId, [...new Set(appointmentIds)]),
        isNull(messageReply.outcome),
        inArray(messageReply.kind, ['cancel_request', 'unclear']),
      ),
    );
  const marks = new Map<string, AppointmentReply>();
  for (const { id, kind } of rows) {
    if (kind === 'cancel_request') marks.set(id, 'cancel_requested');
    else if (!marks.has(id)) marks.set(id, 'unclear');
  }
  return marks;
}

/** Every reply of an appointment, oldest first: its lines in the history. */
export function repliesOf(tx: Tx, appointmentId: string): Promise<ReplyRow[]> {
  return tx
    .select()
    .from(messageReply)
    .where(eq(messageReply.appointmentId, appointmentId))
    .orderBy(asc(messageReply.at), asc(messageReply.id));
}

/** Members' names by membership id. */
export async function memberNames(
  tx: Tx,
  ids: readonly (string | null)[],
): Promise<ReadonlyMap<string, string>> {
  const asked = [...new Set(ids.filter((id) => id !== null))];
  if (asked.length === 0) return new Map();
  const rows = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, asked));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** Who dealt with it, for the answer and for 409 `reply_handled`; null while it is open. */
export async function handledOf(tx: Tx, row: ReplyRow): Promise<ReplyHandled | null> {
  if (row.outcome === null || row.handledAt === null) return null;
  const names = await memberNames(tx, [row.handledBy]);
  return {
    outcome: row.outcome,
    byName: names.get(row.handledBy ?? '') ?? null,
    at: row.handledAt.toISOString(),
  };
}
