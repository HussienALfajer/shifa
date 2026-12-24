// The writes of the calls (spec A-05 criteria 2, 9, 10, 30; slices A-05-04, A-05-09), beside
// calls.service.ts which opens and answers them: «التالي» and a chosen call (the patient in the
// room done, the called one in with a call row), back to waiting (first among the waiting), the
// room a call goes to, and each move's status with its history and audit rows.
import type { AppointmentStatus } from '@shifa/contracts';
import { NIL_ANCHOR, type Tx } from '@shifa/db';
import {
  findAppointment,
  type QueueAction,
  type QueueActor,
  queueTarget,
  type writeQueueNote,
  writeQueueStatus,
} from '../appointments/index.ts';
import { openVisitForAppointment } from '../clinical/index.ts';
import type { Reach } from './access.ts';
import { branchRooms, pickRoom } from './call-facts.ts';
import type { CallState } from './call-state.ts';
import { insertCall, writeInRoom, writeOutOfRoom } from './call-store.ts';
import type { DayOccurrence } from './day.ts';
import { bumpOccurrence, writeManualPlace } from './queue-store.ts';

/** What a call write acts with: the occurrence, the member's reach and the actor. */
export interface Acting {
  occurrence: DayOccurrence;
  reach: Reach;
  actor: QueueActor;
  /** When a device without internet made it; null for a press now (A-10-03). */
  madeAt: Date | null;
}

/**
 * The appointment's status changed by a queue move, with its history and audit rows. A patient going
 * into the room (a call, a chosen one, a reopened visit, an undo) has a visit from that moment, in
 * the same transaction (spec A-07 criterion 2; A-07-02): opened now, or the one they had.
 */
export async function moveStatus(
  tx: Tx,
  actor: QueueActor,
  id: string,
  from: AppointmentStatus,
  action: QueueAction,
  note: Parameters<typeof writeQueueNote>[3],
): Promise<void> {
  const row = await writeQueueStatus(tx, actor, id, { status: queueTarget(from, action), ...note });
  if (row.status === 'in_room') await openVisitForAppointment(tx, actor, row);
}

/** A waiting or in-room patient's ticket number (every arrival has one, criterion 7). */
export function ticketOf(item: { ticketNumber: number | null }): number {
  if (item.ticketNumber === null) throw new Error('an arrived patient without a ticket number');
  return item.ticketNumber;
}

/** The patient in the room back to waiting, first among the waiting. */
export async function toWaitingFirst(
  tx: Tx,
  actor: QueueActor,
  o: DayOccurrence,
  id: string,
  data: Record<string, number | boolean | null>,
): Promise<void> {
  await writeOutOfRoom(tx, actor, id, 'waiting');
  await writeManualPlace(tx, actor, id, o.queueId, NIL_ANCHOR);
  await moveStatus(tx, actor, id, 'in_room', 'back_to_waiting', {
    kind: 'back_to_waiting',
    event: 'queue.back_to_waiting',
    data,
  });
}

/** The room a call of `appointmentId` goes to (its own, the day's, the default), or null. */
export async function roomOf(
  tx: Tx,
  o: DayOccurrence,
  appointmentId: string,
): Promise<string | null> {
  const row = await findAppointment(tx, appointmentId);
  const rooms = await branchRooms(tx, o.branchId, o.date);
  return pickRoom(rooms, o.memberId, row?.roomId ?? null)?.id ?? null;
}

/** Finishes the patient in the room and calls `calledId` (null: nobody), in one write. */
export async function writeCallInto(
  tx: Tx,
  acting: Acting,
  state: CallState,
  calledId: string | null,
  commandId: string,
): Promise<string | null> {
  const { actor, occurrence: o } = acting;
  const { version } = await bumpOccurrence(tx, actor.tenantId, o);
  const done = state.inRoom;
  if (done) {
    await writeOutOfRoom(tx, actor, done.id, 'done');
    await moveStatus(tx, actor, done.id, 'in_room', 'finish', {
      kind: 'done',
      event: 'queue.done',
      data: { ticketNumber: ticketOf(done) },
    });
  }
  const called = calledId === null ? null : state.waiting.find((w) => w.id === calledId);
  if (calledId !== null && !called) throw new Error('the called patient is not waiting');
  if (called) {
    const roomId = await roomOf(tx, o, called.id);
    const ticketNumber = ticketOf(called);
    await writeInRoom(tx, actor, called.id, 'called');
    await insertCall(
      tx,
      actor,
      {
        id: commandId,
        queueId: o.queueId,
        appointmentId: called.id,
        ticketNumber,
        roomId,
        kind: 'call',
        doneAppointmentId: done?.id ?? null,
        versionAfter: version,
      },
      acting,
    );
    await moveStatus(tx, actor, called.id, 'waiting', 'call', {
      kind: 'called',
      event: 'queue.called',
      data: { ticketNumber, callId: commandId, roomId },
    });
  }
  return done?.id ?? null;
}
