// An appointment as its patient reads it (spec A-11a criteria 24, 27, 36 to 39, 53, 59; slice A-11a-04):
// what became of it, until when it may be changed and what may be done now. No medical content, no
// member's name but the doctor's, no reason of the clinic beyond the four a patient reads, and
// nothing of a chart: whose it is comes from the account.
import {
  type MyAppointment,
  type MyAppointmentAct,
  type MyAppointmentState,
  PATIENT_BOOKING_RULES,
  type Person,
  timeOf,
} from '@shifa/contracts';
import { appointment, appointmentEvent, onlineBooking, type Tx } from '@shifa/db';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { type AppointmentRow, feeView, isWaiting } from '../appointments/index.ts';
import { type ClinicFace, clinicFace, type FoundClinic } from '../public-page/index.ts';
import { offeredTypes, typeRefs } from '../scheduling/index.ts';
import { changeUntil } from './terms.ts';

export type OnlineBookingRow = typeof onlineBooking.$inferSelect;

export interface Mine {
  row: AppointmentRow;
  booking: OnlineBookingRow;
  /** The last move asked for, whatever became of it. */
  ask: AppointmentRow | null;
}

/** The appointments `ids` that `accountId` booked, as they stand in the clinic. */
export async function minesOf(tx: Tx, accountId: string, ids: readonly string[]): Promise<Mine[]> {
  if (ids.length === 0) return [];
  const rows = await tx
    .select({ row: appointment, booking: onlineBooking })
    .from(appointment)
    .innerJoin(onlineBooking, eq(onlineBooking.appointmentId, appointment.id))
    .where(and(inArray(appointment.id, [...ids]), eq(onlineBooking.accountId, accountId)));
  const asks = await tx
    .select()
    .from(appointment)
    .where(inArray(appointment.moveOfId, [...ids]))
    .orderBy(asc(appointment.createdAt), asc(appointment.id));
  const last = new Map(asks.map((ask) => [ask.moveOfId, ask]));
  return rows.map((r) => ({ ...r, ask: last.get(r.row.id) ?? null }));
}

/** When the patient comes: the time, or a number's expected time. */
export const comesAt = (row: AppointmentRow): Date => row.queueExpectedAt ?? row.startsAt;

const inClinic = (row: AppointmentRow): boolean =>
  row.status === 'waiting' || row.status === 'in_room';
const isOver = (row: AppointmentRow, now: Date): boolean =>
  row.status === 'done' ||
  row.status === 'no_show' ||
  (row.endsAt.getTime() <= now.getTime() && !inClinic(row));

type Moves = (typeof appointmentEvent.$inferSelect)[];

/** The moves of these appointments, latest first. */
function movesOf(tx: Tx, rows: readonly AppointmentRow[]): Promise<Moves> {
  return tx
    .select()
    .from(appointmentEvent)
    .where(
      and(
        inArray(
          appointmentEvent.appointmentId,
          rows.map((r) => r.id),
        ),
        inArray(appointmentEvent.kind, ['rescheduled', 'request_accepted']),
      ),
    )
    .orderBy(desc(appointmentEvent.at), desc(appointmentEvent.id));
}

/**
 * The appointments the clinic itself moved to another time or number since its patient last chose
 * one. Another room alone is no move.
 */
function movedByClinic(events: Moves, rows: readonly AppointmentRow[]): Set<string> {
  const moved = new Set<string>();
  for (const row of rows) {
    const own = events.filter((e) => e.appointmentId === row.id);
    const chosen = own.findIndex((e) => e.kind !== 'rescheduled' || e.by === null);
    const first = own.slice(0, chosen === -1 ? undefined : chosen).at(-1);
    if (!first) continue;
    const { from, fromQueueNumber = null } = first.data;
    if (from !== row.startsAt.toISOString() || fromQueueNumber !== row.queueNumber) {
      moved.add(row.id);
    }
  }
  return moved;
}

function stateOf({ row }: Mine, now: Date, moved: boolean): MyAppointmentState {
  if (row.status !== 'cancelled') {
    if (isOver(row, now)) return 'past';
    if (isWaiting(row)) return 'waiting_approval';
    return moved ? 'moved_by_clinic' : 'confirmed';
  }
  if (row.endsAt.getTime() <= now.getTime()) return 'past';
  if (row.cancelReason === 'declined') return 'declined';
  return row.cancelReason === 'unanswered' ? 'unanswered' : 'cancelled';
}

const isAskWaiting = (ask: AppointmentRow | null): boolean => ask !== null && isWaiting(ask);

/** What the patient may do now; `call` alone once nothing can be changed online. */
export function allowedNow(mine: Mine, state: MyAppointmentState, now: Date): MyAppointmentAct[] {
  const { row, booking } = mine;
  if (state === 'past' || state === 'cancelled' || state === 'unanswered') return ['rebook'];
  // «يرجى الاتصال بالعيادة» is one of the four reasons.
  if (state === 'declined') return ['rebook', 'call'];
  if (state === 'waiting_approval') return ['cancel'];
  if (inClinic(row)) return ['call'];
  if (row.queueNumber !== null) return ['cancel'];
  if (now > changeUntil(row.startsAt, booking.deadlineHours)) return ['call'];
  const moves = booking.moves < PATIENT_BOOKING_RULES.moves && !isAskWaiting(mine.ask);
  return moves ? ['move', 'cancel'] : ['cancel'];
}

/** `movedAt`: when the appointment last moved, which answers what was refused before it. */
function moveOf({ ask }: Mine, movedAt: Date | undefined): MyAppointment['move'] {
  if (ask?.decideBy == null) return null;
  if (ask.cancelledAt && movedAt && movedAt > ask.cancelledAt) return null;
  const state = isWaiting(ask)
    ? 'waiting'
    : ask.cancelReason === 'declined' || ask.cancelReason === 'unanswered'
      ? ask.cancelReason
      : null;
  // Accepted, or ended with the appointment: nothing is left to say.
  if (state === null) return null;
  return {
    state,
    startsAt: ask.startsAt.toISOString(),
    decideBy: ask.decideBy.toISOString(),
    reason: ask.declineReason,
  };
}

/** `persons`: of the account, by id. */
export async function myViews(
  tx: Tx,
  of: {
    found: FoundClinic | null;
    mines: readonly Mine[];
    persons: ReadonlyMap<string, Person>;
    now: Date;
  },
): Promise<MyAppointment[]> {
  const { mines, persons, now } = of;
  if (mines.length === 0) return [];
  const face = await clinicFace(tx, of.found);
  const types = await typeRefs(
    tx,
    mines.map((m) => m.row.typeId),
  );
  const offered = await offeredTypes(tx);
  const rows = mines.map((m) => m.row);
  const moves = await movesOf(tx, rows);
  const moved = movedByClinic(moves, rows);
  return mines.map((mine) => {
    const type = types.get(mine.row.typeId);
    const person = persons.get(mine.booking.personId);
    if (!type || !person) throw new Error('an online booking without its type or person');
    const bring = offered(mine.row.memberId).find((t) => t.id === type.id)?.bring ?? null;
    return viewOf(mine, {
      face,
      person,
      type: { id: type.id, name: type.name, minutes: type.durationMinutes },
      bring,
      state: stateOf(mine, now, moved.has(mine.row.id)),
      movedAt: moves.find((e) => e.appointmentId === mine.row.id)?.at,
      now,
    });
  });
}

function viewOf(
  mine: Mine,
  of: {
    face: ClinicFace;
    person: Person;
    type: MyAppointment['type'];
    bring: string | null;
    state: MyAppointmentState;
    movedAt: Date | undefined;
    now: Date;
  },
): MyAppointment {
  const { row, booking } = mine;
  const { person, state } = of;
  const cancelled = row.status === 'cancelled';
  const kind = row.cancelledByKind;
  return {
    id: row.id,
    person: { id: person.id, name: person.name, relation: person.relation },
    clinic: of.face.clinic,
    branch: of.face.branch(row.branchId),
    doctor: of.face.doctor(row.memberId),
    type: of.type,
    startsAt: comesAt(row).toISOString(),
    queue: queueOf(row),
    fee: feeView(booking.shownFee),
    state,
    endedBy: !cancelled || kind === null ? null : kind === 'member' ? 'clinic' : kind,
    move: moveOf(mine, of.movedAt),
    decideBy: state === 'waiting_approval' ? (row.decideBy?.toISOString() ?? null) : null,
    reason: row.declineReason,
    changeUntil:
      row.queueNumber === null
        ? changeUntil(row.startsAt, booking.deadlineHours).toISOString()
        : null,
    movesLeft: Math.max(0, PATIENT_BOOKING_RULES.moves - booking.moves),
    bring: of.bring,
    allowed: allowedNow(mine, state, of.now),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const queueOf = (row: AppointmentRow): MyAppointment['queue'] =>
  row.queueNumber === null || row.queueDate === null || row.queueShiftStart === null
    ? null
    : {
        date: row.queueDate,
        shiftId: timeOf(row.queueShiftStart),
        number: row.queueNumber,
        expectedAt: comesAt(row).toISOString(),
      };
