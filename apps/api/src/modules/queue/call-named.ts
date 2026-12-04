// «التالي» made offline (spec A-05 edge case "two devices"; OD-176; slice A-05-09): the device
// names the waiting patient it called and the one it finished. Before anything is written, the
// server's state must still be what the device saw: the named patient waiting (else 404 for a
// patient of another occurrence, `already_called` with the call that took them, or the status),
// and the room holding the patient the device finished (else `already_called` with the call that
// put someone else there, or `stale` when the room emptied). Nobody is finished or called then.

import { NotFoundException } from '@nestjs/common';
import type { QueueCard } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { entriesByAppointment, findAppointment } from '../appointments/index.ts';
import { callOf } from './call-facts.ts';
import type { CallState } from './call-state.ts';
import { lastCallOf } from './call-store.ts';

export interface NamedNext {
  /** The waiting patient the device called (null: it only ended the visit). */
  named: string | null;
  /** The patient the device saw in the room and finished (null: the room was empty). */
  done: string | null;
}

/** Throws the conflict when the server's state is not what the device saw. */
export async function checkNamedNext(
  tx: Tx,
  queueId: string,
  state: CallState,
  device: NamedNext,
  cardNow: () => Promise<QueueCard>,
): Promise<void> {
  const { named } = device;
  if (named !== null && !state.waiting.some((w) => w.id === named)) {
    const row = await findAppointment(tx, named);
    const entry = (await entriesByAppointment(tx, [named])).get(named);
    // Only a patient of this occurrence is answered for (never another queue's status).
    if (!row || entry?.queueId !== queueId) throw new NotFoundException();
    const won = await lastCallOf(tx, named);
    if (won && (row.status === 'in_room' || row.status === 'done')) {
      const card = await cardNow();
      throw ApiError.alreadyCalled(card, await callOf(tx, won, card.doctor.name));
    }
    throw ApiError.invalidTransition(row.status);
  }
  const inRoom = state.inRoom?.id ?? null;
  if (inRoom === device.done) {
    if (named === null && inRoom === null) throw new ApiError(409, 'nobody_waiting');
    return;
  }
  const card = await cardNow();
  const won = inRoom === null ? undefined : await lastCallOf(tx, inRoom);
  if (!won) throw ApiError.staleCard(card);
  throw ApiError.alreadyCalled(card, await callOf(tx, won, card.doctor.name));
}
