// The turn of an appointment booked online, as its patient reads it on the day (spec A-11a criterion
// 28; slice A-11a-04): what the ticket's page shows (public-read.ts), from the same board, and
// before the arrival too, when there is no ticket yet: then the numbers before this one are counted
// and said to be an estimate. A time without a number has its own time and the doctor's delay.
// Numbers and times alone: nothing of another patient leaves this file.
import type { AppointmentStatus, MyTurn } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { AppointmentRow } from '../appointments/index.ts';
import { todayIn } from '../scheduling/index.ts';
import type { Reach } from './access.ts';
import { buildBoard } from './board.ts';
import { branchZone, loadDay, occurrenceOfRow } from './day.ts';

const ALL: Reach = { reach: 'all', me: null, visible: null };

const STATES: Readonly<Record<AppointmentStatus, MyTurn['state']>> = {
  booked: 'before_arrival',
  confirmed: 'before_arrival',
  waiting: 'waiting',
  in_room: 'in_room',
  done: 'done',
  no_show: 'done',
  cancelled: 'done',
};
const NOT_SEEN: ReadonlySet<AppointmentStatus> = new Set([
  'booked',
  'confirmed',
  'waiting',
  'in_room',
]);

/** Null for an appointment of another day. */
export async function myTurn(
  tx: Tx,
  tenantId: string,
  row: AppointmentRow,
  now: Date,
): Promise<MyTurn | null> {
  const zone = await branchZone(tx, row.branchId);
  const o = await occurrenceOfRow(tx, tenantId, row, zone);
  if (o.date !== todayIn(zone, { now: () => now })) return null;
  const day = await loadDay(tx, tenantId, row.branchId, ALL, now, row.memberId, o.date);
  const board = await buildBoard(tx, day);
  const card = board.cards.get(o.queueId);
  const entry = board.entries.get(row.id);
  const status = entry?.status ?? row.status;
  // Called, and not yet seen to be in the room.
  const called = status === 'in_room' && entry?.inRoomSince === null;
  const state = called ? 'called' : STATES[status];
  const yours = entry?.ticketNumber ?? row.queueNumber;
  const before = state === 'before_arrival';
  const numbered = before && yours !== null;
  const ahead = numbered
    ? [...board.entries.values()].filter(
        (e) =>
          day.queueOf.get(e.appointmentId) === o.queueId &&
          e.ticketNumber !== null &&
          e.ticketNumber < yours &&
          NOT_SEEN.has(e.status),
      ).length
    : null;
  return {
    state,
    now: card?.inRoom?.ticketNumber ?? null,
    yours,
    ahead: state === 'waiting' ? (entry?.ahead ?? null) : ahead,
    aheadEstimated: numbered,
    startsAt: (row.queueExpectedAt ?? row.startsAt).toISOString(),
    expectedAt:
      state === 'waiting'
        ? (entry?.expectedAt ?? null)
        : before
          ? (row.queueExpectedAt?.toISOString() ?? null)
          : null,
    delayMinutes: card?.delay ? (card.delay.started ? 0 : (card.delay.minutes ?? 0)) : null,
  };
}
