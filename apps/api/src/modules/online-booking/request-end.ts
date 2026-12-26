// How a request to book, or to move, ends (spec A-11a criteria 22, 37, 39; slice A-11a-04): accepted or
// declined by a member, or ended by the system when nobody answered. The appointment a move is of is
// always locked before the move, as every other change of it does, so the two never wait on each
// other; the first answer counts, and the next one hears whose it was.
import type { DeclineReason } from '@shifa/contracts';
import { appointmentEvent, onlineBooking, type Tx } from '@shifa/db';
import { desc, eq } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  applyChange,
  cancelColumns,
  findAppointment,
  isWaiting,
  lockAppointment,
  namesByUser,
  takeTurns,
  type Writer,
} from '../appointments/index.ts';
import { appointmentTold, settleReplies } from '../messaging/index.ts';
import { signal } from '../realtime/index.ts';
import { countMove } from './my-change-rows.ts';

export interface OpenRequest {
  row: AppointmentRow;
  /** The appointment it would move, or null for a new booking. */
  original: AppointmentRow | null;
}

/** The request `id`, both of its rows held; null when no patient ever asked it. */
export async function lockRequest(tx: Tx, id: string): Promise<OpenRequest | null> {
  const found = await findAppointment(tx, id);
  if (!found?.approval) return null;
  const original =
    found.moveOfId === null ? null : ((await lockAppointment(tx, found.moveOfId)) ?? null);
  const row = await lockAppointment(tx, id);
  return row ? { row, original } : null;
}

const eventsOf = (tx: Tx, id: string) =>
  tx
    .select()
    .from(appointmentEvent)
    .where(eq(appointmentEvent.appointmentId, id))
    .orderBy(desc(appointmentEvent.at), desc(appointmentEvent.id));

/** The card's row when this very command answered it before, else null. */
export async function answeredBy(
  tx: Tx,
  { row, original }: OpenRequest,
  commandId: string,
): Promise<AppointmentRow | null> {
  const done = (await eventsOf(tx, row.id)).some((e) => e.data['commandId'] === commandId);
  if (!done) return null;
  return original !== null && row.cancelReason === 'move_ended' ? original : row;
}

/** Throws why the request takes no answer any more: 409 with who was first, or that it is over. */
export async function assertOpen(tx: Tx, of: OpenRequest, now: Date): Promise<void> {
  const { row } = of;
  if (isWaiting(row)) {
    // Nobody answered in time; the system ends it within the minute.
    if (row.decideBy === null || row.decideBy <= now) throw new ApiError(409, 'request_expired');
    return;
  }
  if (row.cancelReason === 'unanswered') throw new ApiError(409, 'request_expired');
  // Accepted, and perhaps cancelled later: who accepted it is what is asked.
  const how = row.approval === 'accepted' ? 'request_accepted' : 'cancelled';
  const last = (await eventsOf(tx, row.id)).find((e) => e.kind === how);
  const by = last?.by ?? null;
  // Its appointment was cancelled, moved or began meanwhile: nobody answered the request itself.
  if (row.cancelReason === 'move_ended' && by === null) throw new ApiError(409, 'original_closed');
  const outcome =
    row.approval === 'accepted' || row.cancelReason === 'move_ended'
      ? 'accepted'
      : row.cancelReason === 'declined'
        ? 'declined'
        : 'cancelled';
  const names = await namesByUser(tx, [by]);
  throw ApiError.online('request_handled', {
    requestHandled: {
      outcome,
      byName: by === null ? null : (names.get(by) ?? null),
      at: (last?.at ?? row.updatedAt).toISOString(),
    },
  });
}

/** What an answer writes with. */
export interface Answering {
  tx: Tx;
  scope: Writer;
  now: Date;
  requestId: string;
  commandId?: string;
}

const commandOf = ({ commandId }: Answering) => (commandId === undefined ? {} : { commandId });

/** The booking stands from now; the patient may confirm it when they are reminded. */
export async function acceptNew(of: Answering, row: AppointmentRow): Promise<AppointmentRow> {
  const { tx, scope, now, requestId } = of;
  const written = await applyChange(
    tx,
    scope,
    row.id,
    {
      set: { approval: 'accepted' },
      kind: 'request_accepted',
      event: 'appointment.request_accepted',
      data: commandOf(of),
    },
    requestId,
  );
  await appointmentTold(tx, 'request_accepted', { row: written, now });
  await ended(of, row);
  return written;
}

/** The appointment takes the time that was held for it; its old one is free at once. */
export async function acceptMove(
  of: Answering,
  ask: AppointmentRow,
  original: AppointmentRow,
): Promise<AppointmentRow> {
  const { tx, scope, now, requestId } = of;
  if (original.status !== 'booked' && original.status !== 'confirmed') {
    throw new ApiError(409, 'original_closed');
  }
  // Its turn first: a booking of that time which had the turn would wait for the row given up here,
  // and the time taken below would wait for that booking.
  await takeTurns(tx, scope.tenantId, { doctors: [ask.memberId], rooms: [ask.roomId] });
  // The asked row gives its time up first: one doctor has one patient at a time.
  await applyChange(
    tx,
    scope,
    ask.id,
    {
      set: cancelColumns('move_ended', scope),
      kind: 'cancelled',
      event: 'appointment.request_accepted',
      data: { reason: 'move_ended', ...commandOf(of) },
    },
    requestId,
  );
  const { roomId, startsAt, endsAt, bufferUntil } = ask;
  const written = await applyChange(
    tx,
    scope,
    original.id,
    {
      set: {
        roomId,
        startsAt,
        endsAt,
        bufferUntil,
        overbooked: false,
        status: 'booked',
        confirmedChannel: null,
      },
      kind: 'request_accepted',
      event: 'appointment.request_accepted',
      data: { from: original.startsAt.toISOString(), ...commandOf(of) },
    },
    requestId,
  );
  const [booking] = await tx
    .select()
    .from(onlineBooking)
    .where(eq(onlineBooking.appointmentId, original.id));
  if (booking) await countMove(tx, booking);
  await settleReplies(tx, {
    tenantId: scope.tenantId,
    appointmentId: original.id,
    outcome: 'moved',
    userId: scope.actor === undefined ? scope.userId : null,
    now,
  });
  await appointmentTold(tx, 'request_accepted', { row: written, before: original, now });
  await ended(of, ask);
  return written;
}

/** Declined with one of the four reasons, or `unanswered` by the system; the time is free again. */
export async function endRequest(
  of: Answering,
  { row, original }: OpenRequest,
  reason: DeclineReason | null,
): Promise<AppointmentRow> {
  const { tx, scope, now, requestId } = of;
  const why = reason === null ? 'unanswered' : 'declined';
  const written = await applyChange(
    tx,
    scope,
    row.id,
    {
      set: { ...cancelColumns(why, scope), declineReason: reason },
      kind: 'cancelled',
      event: reason === null ? 'appointment.cancelled' : 'appointment.request_declined',
      data: {
        reason: why,
        ...(reason === null ? {} : { declineReason: reason }),
        ...commandOf(of),
      },
    },
    requestId,
  );
  await appointmentTold(tx, reason === null ? 'request_unanswered' : 'request_declined', {
    row: written,
    ...(original === null ? {} : { before: original }),
    now,
  });
  await ended(of, row);
  return written;
}

const ended = ({ tx, scope }: Answering, { branchId }: AppointmentRow): Promise<void> =>
  signal(tx, scope.tenantId, branchId, { kind: 'booking.requests' });
