// «ذُكّروا ولم يردّوا» (spec A-09 criterion 53; slice A-09-04): a reminder left the clinic's number,
// the appointment is still only booked, its time is within 24 hours and nothing came back. Read, not
// stored: a row becomes a task of its own (`no_reply`) only once a member takes it or deals with it.
import { appointment, message, messageReply, messageTask, type Tx } from '@shifa/db';
import { and, asc, eq, gt, inArray, lte, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { MessageRow } from '../engine/ledger.ts';

export type TaskRow = typeof messageTask.$inferSelect;

const AHEAD_MS = 24 * 3_600_000;

/** One per appointment: the reminder a member already has in hand, else the first that left. */
export async function unanswered(
  tx: Tx,
  of: { branchId: string } | { messageId: string },
  now: Date,
): Promise<{ row: MessageRow; task: TaskRow | null }[]> {
  const sibling = alias(message, 'sibling');
  const rows = await tx
    .select({ row: message, task: messageTask })
    .from(message)
    .innerJoin(appointment, eq(appointment.id, message.appointmentId))
    .leftJoin(
      messageTask,
      and(
        eq(messageTask.messageId, message.id),
        eq(messageTask.state, 'open'),
        eq(messageTask.reason, 'no_reply'),
      ),
    )
    .where(
      and(
        'branchId' in of ? eq(message.branchId, of.branchId) : eq(message.id, of.messageId),
        inArray(message.event, ['reminder', 'reminder_soon']),
        eq(message.channel, 'whatsapp'),
        inArray(message.state, ['sent', 'delivered', 'read']),
        gt(message.endsAt, now),
        lte(message.endsAt, new Date(now.getTime() + AHEAD_MS)),
        eq(appointment.status, 'booked'),
        eq(appointment.startsAt, message.subjectAt),
        eq(appointment.memberId, message.doctorMemberId),
        sql`${appointment.queueNumber} is not distinct from ${message.queueNumber}`,
        // Whatever they wrote, a person answers them elsewhere, or did.
        notExists(
          tx
            .select({ id: messageReply.id })
            .from(messageReply)
            .where(
              and(
                eq(messageReply.appointmentId, message.appointmentId),
                eq(messageReply.subjectAt, message.subjectAt),
              ),
            ),
        ),
        // Called, or put aside, for either of the two reminders.
        notExists(
          tx
            .select({ id: sibling.id })
            .from(sibling)
            .innerJoin(messageTask, eq(messageTask.messageId, sibling.id))
            .where(
              and(
                eq(sibling.appointmentId, message.appointmentId),
                eq(sibling.subjectAt, message.subjectAt),
                eq(messageTask.reason, 'no_reply'),
                inArray(messageTask.state, ['done', 'dismissed']),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(message.createdAt), asc(message.id));
  const first = new Map<string, (typeof rows)[number]>();
  for (const one of rows) {
    const id = one.row.appointmentId ?? one.row.id;
    const has = first.get(id);
    if (has === undefined || (has.task === null && one.task !== null)) first.set(id, one);
  }
  return [...first.values()];
}
