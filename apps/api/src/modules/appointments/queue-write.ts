// The appointment's side of a queue move (spec A-05 criteria 2, 4, 27, 30; slice A-05-02): the
// status changed with one history row (who or the system, the device and its own time, codes and
// numbers only) and one audit row (ids and keys only: no name, phone, note or device label). The
// queue module (queue/queue-store.ts) calls it in its transaction after locking the row and
// writing its own entry; the move table and the day rules decided before.
import type { AppointmentStatus } from '@shifa/contracts';
import { type AuditEventName, appointment, appointmentEvent, auditEvent, type Tx } from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { settleReplies } from '../messaging/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { endAskedMove } from './asked-move.ts';

type EventKind = (typeof appointmentEvent.$inferInsert)['kind'];

/** Who makes a queue move: a member (with a device, maybe) or the system (`userId` null). */
export interface QueueActor {
  tenantId: string;
  userId: string | null;
  deviceId: string | null;
  deviceTime: Date | null;
  requestId: string;
  /** The move's time by the API's clock. */
  at: Date;
}

export interface QueueStatusChange {
  status: AppointmentStatus;
  kind: EventKind;
  event: AuditEventName;
  data: Record<string, string | number | boolean | null>;
}

/**
 * A queue move that keeps the status (A-05-03: «طارئ», a move by hand): the history and audit
 * rows only.
 */
export async function writeQueueNote(
  tx: Tx,
  actor: QueueActor,
  id: string,
  note: Omit<QueueStatusChange, 'status'>,
): Promise<void> {
  await writeRows(tx, actor, id, note);
}

/** Sets the status and writes the history and audit rows; the row as written. */
export async function writeQueueStatus(
  tx: Tx,
  actor: QueueActor,
  id: string,
  change: QueueStatusChange,
): Promise<AppointmentRow> {
  const [row] = await tx
    .update(appointment)
    .set({
      status: change.status,
      updatedAt: sql`greatest(now(), ${appointment.updatedAt} + interval '1 millisecond')`,
      updatedBy: actor.userId ?? sql`${appointment.updatedBy}`,
    })
    .where(eq(appointment.id, id))
    .returning();
  if (!row) throw new Error('appointment not changed');
  await writeRows(tx, actor, id, change);
  // A-09-04: the patient came, or did not: nobody decides on their reply any more.
  if (change.status !== 'booked' && change.status !== 'confirmed') {
    await settleReplies(tx, {
      tenantId: actor.tenantId,
      appointmentId: id,
      outcome: change.status === 'no_show' ? 'ended' : 'arrived',
      userId: actor.userId,
      now: actor.at,
    });
    // A-11a-04: nor on another time they had asked for.
    await endAskedMove(tx, actor.tenantId, id, actor.requestId);
  }
  return row;
}

async function writeRows(
  tx: Tx,
  actor: QueueActor,
  id: string,
  change: Omit<QueueStatusChange, 'status'>,
): Promise<void> {
  // After the appointment's last history row, so the history keeps its order when two moves fall
  // on one instant of the clock (a no-show and its undo).
  const [last] = await tx
    .select({ at: sql<Date>`max(${appointmentEvent.at})` })
    .from(appointmentEvent)
    .where(eq(appointmentEvent.appointmentId, id));
  const previous = last?.at ? new Date(last.at).getTime() : 0;
  await tx.insert(appointmentEvent).values({
    tenantId: actor.tenantId,
    appointmentId: id,
    kind: change.kind,
    at: new Date(Math.max(actor.at.getTime(), previous + 1)),
    by: actor.userId,
    data: change.data,
    deviceId: actor.deviceId,
    deviceTime: actor.deviceTime,
  });
  await tx.insert(auditEvent).values({
    tenantId: actor.tenantId,
    actorId: actor.userId,
    targetId: id,
    event: change.event,
    requestId: actor.requestId,
    data: change.data,
  });
}
