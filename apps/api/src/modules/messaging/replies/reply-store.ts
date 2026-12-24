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
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { ApiError } from '../../../platform/errors.ts';
import { signal } from '../../realtime/index.ts';
import { memberOfUser } from '../../scheduling/index.ts';
import { assertSends, type MessagingWho } from '../access.ts';
import { tellNotices } from '../audience.ts';
import { addNotice } from '../notices/notice-store.ts';

export type ReplyRow = typeof messageReply.$inferSelect;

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

/** Leaves it to a person; one that already waits is not told of again. */
export async function openReply(tx: Tx, of: NewReply, now: Date): Promise<void> {
  const [row] = await tx
    .insert(messageReply)
    .values(of)
    .onConflictDoNothing()
    .returning({ id: messageReply.id });
  if (!row) return;
  const { tenantId, branchId } = of;
  await signal(tx, tenantId, branchId, { kind: 'messaging.replies' });
  await addNotice(tx, { tenantId, kind: NOTICE_OF[of.kind], branchId, replyId: row.id, at: now });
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
      ),
    )
    .returning({ branchId: messageReply.branchId });
  await tellClosed(tx, of.tenantId, closed);
}

/**
 * The appointment changed by a member (`userId`) or by the system: nothing is left to decide. The
 * caller holds the appointment's row.
 */
export async function settleReplies(
  tx: Tx,
  of: {
    tenantId: string;
    appointmentId: string;
    outcome: MessageReplyOutcome;
    userId: string | null;
    now: Date;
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
    await tellNotices(tx, tenantId, branchId);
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
