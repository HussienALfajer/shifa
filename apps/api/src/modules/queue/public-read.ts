// The public QR page's numbers (spec A-05 criterion 16; slice A-05-07; contract row "Public QR
// page"), read in the clinic of a ticket found by its token: the board of the ticket's day as
// reception sees it, cut down to the place. State: `waiting` (with `ahead`, the expected time),
// `in_room` → `called`, `done` and a no-show after arrival → `done` (OD-178), `cancelled`. The
// label by the branch's ticket setting (tickets.ts), the number in the room, the doctor's delay,
// the branch's phone (I22). Nothing of a patient and no id ever leaves this file (the leak test).

import { NotFoundException } from '@nestjs/common';
import {
  type AppointmentStatus,
  PUBLIC_QUEUE_REFRESH_SECONDS,
  type PublicQueueState,
  type PublicQueueStatus,
} from '@shifa/contracts';
import { type FoundTicket, queueEntry, queueTicketToken, type Tx } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { findAppointment } from '../appointments/index.ts';
import type { Reach } from './access.ts';
import { buildBoard } from './board.ts';
import { branchZone, loadDay, occurrenceOfRow } from './day.ts';
import { labelOf, placeOf, ticketSettings } from './tickets.ts';

const ALL: Reach = { reach: 'all', me: null, visible: null };

const STATES: Readonly<Record<AppointmentStatus, PublicQueueState>> = {
  waiting: 'waiting',
  in_room: 'called',
  done: 'done',
  no_show: 'done',
  cancelled: 'cancelled',
  // Not reachable once a ticket was printed (no move leads back): the turn is over.
  booked: 'done',
  confirmed: 'done',
};

/** The number taken at arrival, from the appointment's queue row. */
async function entryNumber(tx: Tx, appointmentId: string): Promise<number | null> {
  const [row] = await tx
    .select({ number: queueEntry.ticketNumber })
    .from(queueEntry)
    .where(eq(queueEntry.appointmentId, appointmentId))
    .limit(1);
  return row?.number ?? null;
}

async function hasProvisional(tx: Tx, tenantId: string, appointmentId: string) {
  const [row] = await tx
    .select({ id: queueTicketToken.id })
    .from(queueTicketToken)
    .where(
      and(
        eq(queueTicketToken.tenantId, tenantId),
        eq(queueTicketToken.appointmentId, appointmentId),
        eq(queueTicketToken.origin, 'provisional'),
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function readPublicQueue(
  tx: Tx,
  found: FoundTicket,
  now: Date,
): Promise<PublicQueueStatus> {
  const { tenantId } = found;
  const row = await findAppointment(tx, found.appointmentId);
  if (!row) throw new NotFoundException();
  const zone = await branchZone(tx, row.branchId);
  const o = await occurrenceOfRow(tx, tenantId, row, zone);
  const day = await loadDay(tx, tenantId, row.branchId, ALL, now, row.memberId, o.date);
  const board = await buildBoard(tx, day);
  const card = board.cards.get(o.queueId);
  // The board leaves cancelled appointments out: their number is the queue row's.
  const entry = board.entries.get(row.id);
  const number = entry ? entry.ticketNumber : (row.queueNumber ?? (await entryNumber(tx, row.id)));
  if (!card || number === null) throw new NotFoundException();
  const place = await placeOf(tx, row.branchId);
  const settings = await ticketSettings(tx, tenantId, row.branchId);
  const state = STATES[entry?.status ?? row.status];
  const waiting = state === 'waiting';
  return {
    clinicName: place.clinicName,
    branchName: place.branchName,
    label: labelOf(card, settings.label),
    state,
    ticketNumber: number,
    nowNumber: card.inRoom?.ticketNumber ?? null,
    ahead: waiting ? (entry?.ahead ?? null) : null,
    expectedAt: waiting ? (entry?.expectedAt ?? null) : null,
    delayMinutes: card.delay ? (card.delay.started ? 0 : (card.delay.minutes ?? 0)) : null,
    clinicPhone: place.phone,
    refreshSeconds: PUBLIC_QUEUE_REFRESH_SECONDS,
    provisionalOrigin:
      found.origin === 'provisional' || (await hasProvisional(tx, tenantId, row.id)),
  };
}
