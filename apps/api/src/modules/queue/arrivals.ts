// An arrival written (spec A-05 criteria 2, 7, spec A-11b criteria 20, 68, 75; slices A-05-02, A-11b-04):
// «حضر» of a member, or «سجّل وصوله بنفسه» of a patient who read the code on the branch's screen. Its
// number and its place are fixed at once, the same way for both. A patient's own is written with the
// actor `patient` and no member, and answers the same however often it is sent; the reception may take
// it back until the call, and records it itself from then on.
import { type AuditEventName, queueEntry, type Tx } from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  arrivalPlace,
  entriesByAppointment,
  findAppointment,
  isWaiting,
  lateMinutes,
  lockAppointment,
  occurrenceItems,
  type QueueActor,
  queueTarget,
  takeNumber,
  type WalkInRule,
  writeQueueStatus,
} from '../appointments/index.ts';
import { branchZone, type DayOccurrence, occurrenceOfRow } from './day.ts';
import { bumpOccurrence, clearNoShow, lockOccurrence, writeArrival } from './queue-store.ts';

/**
 * The place an arriving booking keeps: after the next waiting patient when its queue number
 * passed while it was absent (a higher number already called), else its own (OD-172).
 */
export async function placeOnArrival(
  tx: Tx,
  row: AppointmentRow,
  o: DayOccurrence,
  rule: WalkInRule,
  ticket: number,
  at: Date,
): Promise<string | null> {
  const others = ((await occurrenceItems(tx, [o.queueId])).get(o.queueId) ?? []).filter(
    (i) => i.item.id !== row.id,
  );
  const mine = row.queueNumber;
  const passed =
    mine !== null &&
    others.some(
      (i) => (i.status === 'in_room' || i.status === 'done') && (i.item.ticketNumber ?? 0) > mine,
    );
  const walkIn = row.source === 'walk_in';
  return arrivalPlace(
    others.map((i) => i.item),
    {
      id: row.id,
      waiting: true,
      ticketNumber: ticket,
      slotStart: mine === null && !walkIn ? row.startsAt : null,
      arrivedAt: at,
      walkIn,
      emergencyAt: null,
      placedAfter: null,
      manualAfter: null,
      manualAt: null,
    },
    rule,
    passed,
  );
}

/** The arrival of a booking, or the undo of its no-show; its number. */
export async function writeArrived(
  tx: Tx,
  actor: QueueActor,
  row: AppointmentRow,
  o: DayOccurrence,
  by: 'staff' | 'patient' = 'staff',
): Promise<number> {
  const { rule } = await bumpOccurrence(tx, actor, o);
  // An arrival that was taken back left its number, in this queue alone.
  const left = (await entriesByAppointment(tx, [row.id])).get(row.id);
  const kept = left?.arrivalUndoneAt && left.queueId === o.queueId ? left.ticketNumber : null;
  const undo = row.status === 'no_show';
  // Marked a no-show while waiting: undone, the patient has the number, the time and the place
  // they had.
  const had = undo && left?.arrivedAt && left.queueId === o.queueId ? left : null;
  let ticket = had?.ticketNumber ?? null;
  if (ticket === null) {
    ticket =
      row.queueNumber ??
      kept ??
      (await takeNumber(tx, actor.tenantId, row.memberId, row.branchId, o.date, o.shiftStart));
    const placedAfter = await placeOnArrival(tx, row, o, rule, ticket, actor.at);
    await writeArrival(tx, actor, row.id, o.queueId, ticket, placedAfter, by);
  } else {
    await clearNoShow(tx, actor, row.id);
  }
  const at = had?.arrivedAt ?? actor.at;
  const late = row.queueNumber === null ? lateMinutes(row.startsAt, at) : null;
  await writeQueueStatus(tx, actor, row.id, {
    status: queueTarget(row.status, 'arrive'),
    kind: undo ? 'no_show_undone' : 'arrived',
    event: undo ? 'queue.no_show_undone' : 'queue.arrived',
    data: {
      ticketNumber: ticket,
      ...(late === null ? {} : { lateMinutes: late }),
      ...(by === 'patient' ? { actor: 'patient', source: 'app' } : {}),
    },
  });
  return ticket;
}

export interface SelfArrival {
  appointmentId: string;
  at: Date;
  number: number | null;
}

/**
 * «سجّل وصولي» of an appointment the caller found to be the patient's, today and in this branch. It
 * holds the queue, then the appointment, as every queue write does. The same patient again answers
 * the arrival there is; one the reception recorded too.
 */
export async function arriveBySelf(
  tx: Tx,
  of: { tenantId: string; appointmentId: string; requestId: string; now: Date },
): Promise<SelfArrival> {
  const { tenantId, appointmentId, requestId, now } = of;
  const peek = await findAppointment(tx, appointmentId);
  if (!peek) throw new ApiError(409, 'nothing_today');
  const zone = await branchZone(tx, peek.branchId);
  await lockOccurrence(tx, (await occurrenceOfRow(tx, tenantId, peek, zone)).queueId);
  const row = await lockAppointment(tx, appointmentId);
  if (!row) throw new ApiError(409, 'nothing_today');
  const occurrence = await occurrenceOfRow(tx, tenantId, row, zone);
  const entry = (await entriesByAppointment(tx, [row.id])).get(row.id);
  if (entry?.arrivedAt && row.status !== 'no_show' && row.status !== 'cancelled') {
    return { appointmentId, at: entry.arrivedAt, number: entry.ticketNumber };
  }
  if (entry?.arrivalUndoneAt) throw new ApiError(409, 'reception_only');
  if (isWaiting(row)) throw new ApiError(409, 'approval_waiting');
  if (row.status !== 'booked' && row.status !== 'confirmed') {
    throw new ApiError(409, 'nothing_today');
  }
  const actor: QueueActor = {
    tenantId,
    userId: null,
    deviceId: null,
    deviceTime: null,
    requestId,
    at: now,
  };
  const number = await writeArrived(tx, actor, row, occurrence, 'patient');
  return { appointmentId, at: now, number };
}

const UNDONE: AuditEventName = 'appointment.arrival_undone';

/** Takes back an arrival the patient recorded: not arrived again, with the number it has. */
export async function undoArrival(
  tx: Tx,
  actor: QueueActor,
  row: AppointmentRow,
  o: DayOccurrence,
): Promise<void> {
  await bumpOccurrence(tx, actor, o);
  await tx
    .update(queueEntry)
    .set({
      arrivedAt: null,
      arrivedBy: null,
      arrivalUndoneAt: actor.at,
      placedAfter: null,
      manualAfter: null,
      manualAt: null,
      emergencyReason: null,
      emergencyAt: null,
      deviceId: actor.deviceId,
      updatedBy: actor.userId,
      updatedAt: sql`now()`,
    })
    .where(eq(queueEntry.appointmentId, row.id));
  await writeQueueStatus(tx, actor, row.id, {
    status: row.confirmedChannel === null ? 'booked' : 'confirmed',
    kind: 'arrival_undone',
    event: UNDONE,
    data: {},
  });
}
