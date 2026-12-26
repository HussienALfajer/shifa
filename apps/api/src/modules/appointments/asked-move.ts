// A move the patient asked for while their appointment keeps its time (spec A-11a criterion 37; slice
// A-11a-04). It ends with the appointment it would have moved: cancelled, moved, arrived or marked
// as absent, the asked time is free in the same transaction and nobody answers it any more.
import { appointment, type Tx } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { NO_PERSON } from '../../access/index.ts';
import { signal } from '../realtime/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { applyChange, cancelColumns, type Writer } from './lifecycle-store.ts';
import { takeTurns } from './placement.ts';

/** The move that waits for `originalId`, held until the transaction ends. */
export async function lockAskedMove(
  tx: Tx,
  originalId: string,
): Promise<AppointmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(appointment)
    .where(and(eq(appointment.moveOfId, originalId), eq(appointment.status, 'booked')))
    .for('update');
  return row;
}

/**
 * Before a member's change ends the move that waits for `originalId`: the turn of its time, and of
 * the doctor the appointment goes to, so no booking waits for this change while this one waits for
 * its turn.
 */
export async function turnToEndMove(
  tx: Tx,
  tenantId: string,
  { originalId, toDoctor }: { originalId: string; toDoctor: string | undefined },
): Promise<void> {
  const asked = await lockAskedMove(tx, originalId);
  if (!asked) return;
  const doctors = [asked.memberId, ...(toDoctor === undefined ? [] : [toDoctor])];
  await takeTurns(tx, tenantId, { doctors, rooms: [asked.roomId] });
}

/** Ends the move that waits for `originalId`, which the caller holds. The asked row, or null. */
export async function endAskedMove(
  tx: Tx,
  tenantId: string,
  originalId: string,
  requestId: string,
): Promise<AppointmentRow | null> {
  const asked = await lockAskedMove(tx, originalId);
  if (!asked) return null;
  const system: Writer = { tenantId, userId: NO_PERSON, actor: 'system' };
  const ended = await applyChange(
    tx,
    system,
    asked.id,
    {
      set: cancelColumns('move_ended', system),
      kind: 'cancelled',
      event: 'appointment.cancelled',
      data: { reason: 'move_ended' },
    },
    requestId,
  );
  await signal(tx, tenantId, asked.branchId, { kind: 'booking.requests' });
  return ended;
}
