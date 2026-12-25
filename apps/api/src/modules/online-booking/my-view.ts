// An appointment as its patient reads it (spec A-11a criteria 24, 27, 36 to 39, 53, 59; slice A-11a-04):
// what became of it, until when it may be changed and what may be done now. No medical content, no
// member's name but the doctor's, no reason of the clinic beyond the four a patient reads, and
// nothing of a chart: whose it is comes from the account.
import {
  type MyAppointment,
  type MyAppointmentAct,
  type MyAppointmentState,
  PATIENT_BOOKING_RULES,
  PATIENT_DAY_RULES,
  type Person,
  timeOf,
} from '@shifa/contracts';
import { appointmentEvent, type Tx } from '@shifa/db';
import { and, desc, inArray } from 'drizzle-orm';
import {
  type AppointmentRow,
  entriesByAppointment,
  feeView,
  hasPassed,
  isWaiting,
} from '../appointments/index.ts';
import { appDay } from '../clinical/index.ts';
import { type ClinicFace, clinicFace, type FoundClinic } from '../public-page/index.ts';
import { offeredTypes, typeRefs, wallClockOf } from '../scheduling/index.ts';
import type { Mine } from './mines.ts';
import { changeUntil } from './terms.ts';

/** When the patient comes: the time, or a number's expected time. */
export const comesAt = (row: AppointmentRow): Date => row.queueExpectedAt ?? row.startsAt;

const inClinic = (row: AppointmentRow): boolean =>
  row.status === 'waiting' || row.status === 'in_room';
const isOver = (row: AppointmentRow, now: Date): boolean =>
  row.status === 'done' ||
  row.status === 'no_show' ||
  (row.endsAt.getTime() <= now.getTime() && !inClinic(row));

type Moves = (typeof appointmentEvent.$inferSelect)[];

/** The moves and confirmations of these appointments, latest first. */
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
        inArray(appointmentEvent.kind, ['rescheduled', 'request_accepted', 'confirmed']),
      ),
    )
    .orderBy(desc(appointmentEvent.at), desc(appointmentEvent.id));
}

/**
 * The appointments the clinic itself moved to another time or number since its patient last chose
 * one. Another room alone is no move.
 */
function movedByClinic(
  events: Moves,
  rows: readonly AppointmentRow[],
): Map<string, NonNullable<MyAppointment['movedByClinic']>> {
  const moved = new Map<string, NonNullable<MyAppointment['movedByClinic']>>();
  for (const row of rows) {
    const own = events.filter((e) => e.appointmentId === row.id && e.kind !== 'confirmed');
    const chosen = own.findIndex((e) => e.kind !== 'rescheduled' || e.by === null);
    const first = own.slice(0, chosen === -1 ? undefined : chosen).at(-1);
    if (!first) continue;
    const { from, fromQueueNumber = null } = first.data;
    if (from !== row.startsAt.toISOString() || fromQueueNumber !== row.queueNumber) {
      const at = (own[0] ?? first).at.toISOString();
      moved.set(row.id, { from: typeof from === 'string' ? from : at, at });
    }
  }
  return moved;
}

/** «تأكيد» of the time it has now, whoever recorded it. */
function confirmedOf(events: Moves, row: AppointmentRow): MyAppointment['confirmed'] {
  if (row.status === 'booked' || row.status === 'cancelled') return null;
  const own = events.filter((e) => e.appointmentId === row.id);
  const last = own.find((e) => e.kind === 'confirmed');
  // Another room is no other time: its confirmation stands while the status says so.
  return last && (row.status === 'confirmed' || own[0] === last)
    ? { at: last.at.toISOString() }
    : null;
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

/** What the patient may change now; `call` alone once nothing can be changed online. */
function changesNow(mine: Mine, state: MyAppointmentState, now: Date): MyAppointmentAct[] {
  const { row, booking } = mine;
  if (state === 'past' || state === 'cancelled' || state === 'unanswered') return ['rebook'];
  // «يرجى الاتصال بالعيادة» is one of the four reasons.
  if (state === 'declined') return ['rebook', 'call'];
  if (state === 'waiting_approval') return ['cancel'];
  if (inClinic(row)) return ['call'];
  if (row.queueNumber !== null) return ['cancel'];
  if (now > changeUntil(row.startsAt, booking.deadlineHours)) return ['call'];
  // What the clinic booked, the clinic moves.
  if (!booking.online) return ['cancel', 'call'];
  const moves = booking.moves < PATIENT_BOOKING_RULES.moves && !isAskWaiting(mine.ask);
  return moves ? ['move', 'cancel'] : ['cancel'];
}

/** The day itself: whether the live view answers, and whether «سجّل وصولي» is open. */
interface Today {
  is: boolean;
  checkIn: boolean;
}

function allowedNow(
  mine: Mine,
  state: MyAppointmentState,
  of: { now: Date; face: ClinicFace; today: Today },
): MyAppointmentAct[] {
  const { row } = mine;
  if (of.face.unavailable) return ['call'];
  const acts = changesNow(mine, state, of.now);
  if (state !== 'confirmed' && state !== 'moved_by_clinic') return acts;
  if (row.status === 'booked' && !hasPassed(row, of.now)) acts.push('confirm');
  if (of.today.checkIn) acts.push('check_in');
  if (of.face.branch(row.branchId).pin) acts.push('directions');
  if (of.today.is) acts.push('follow');
  return acts;
}

/** «سجّل وصولي» opens two hours before the time, or before the shift of a number (criterion 20). */
export const checkInOpens = (row: AppointmentRow): Date =>
  new Date(row.startsAt.getTime() - PATIENT_DAY_RULES.checkInHours * 3_600_000);

function todayOf(
  row: AppointmentRow,
  of: { zone: string; now: Date; on: boolean; undone: boolean },
): Today {
  const is = wallClockOf(row.startsAt, of.zone).date === wallClockOf(of.now, of.zone).date;
  const comes = row.status === 'booked' || row.status === 'confirmed';
  return { is, checkIn: is && comes && of.on && !of.undone && of.now >= checkInOpens(row) };
}

/** `movedAt`: when the appointment last moved, which answers what was refused before it. */
function moveOf({ ask }: Mine, movedAt: Date | undefined): MyAppointment['move'] {
  if (!ask?.decideBy) return null;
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
  const { persons, now } = of;
  // Of a person who was removed from the account the clinic alone keeps the appointments.
  const mines = of.mines.filter((m) => persons.has(m.booking.personId));
  if (mines.length === 0) return [];
  const face = await clinicFace(tx, of.found);
  const types = await typeRefs(
    tx,
    mines.map((m) => m.row.typeId),
  );
  const offered = await offeredTypes(tx);
  const rows = mines.map((m) => m.row);
  const events = await movesOf(tx, rows);
  const moved = movedByClinic(events, rows);
  const { selfCheckIn: on } = await appDay(tx);
  const entries = await entriesByAppointment(
    tx,
    rows.map((r) => r.id),
  );
  return mines.map((mine) => {
    const { row } = mine;
    const undone = Boolean(entries.get(row.id)?.arrivalUndoneAt);
    const zone = face.branch(row.branchId).timeZone;
    const type = types.get(mine.row.typeId);
    const person = persons.get(mine.booking.personId);
    if (!type || !person) throw new Error('an online booking without its type or person');
    const bring = offered(mine.row.memberId).find((t) => t.id === type.id)?.bring ?? null;
    return viewOf(mine, {
      face,
      person,
      type: { id: type.id, name: type.name, minutes: type.durationMinutes },
      bring,
      state: stateOf(mine, now, moved.has(row.id)),
      movedAt: events.find((e) => e.appointmentId === row.id && e.kind !== 'confirmed')?.at,
      confirmed: confirmedOf(events, row),
      movedByClinic: moved.get(row.id) ?? null,
      today: todayOf(row, { zone, now, on, undone }),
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
    confirmed: MyAppointment['confirmed'];
    movedByClinic: MyAppointment['movedByClinic'];
    today: Today;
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
    movesLeft: booking.online ? Math.max(0, PATIENT_BOOKING_RULES.moves - booking.moves) : 0,
    bring: of.bring,
    allowed: allowedNow(mine, state, of),
    confirmed: of.confirmed,
    movedByClinic: of.movedByClinic,
    unavailable: of.face.unavailable,
    papers: mine.papers,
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
