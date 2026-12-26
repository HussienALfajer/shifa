// The turn of an appointment, as its patient reads it on the day (spec A-11a criterion 28, spec A-11b
// criteria 16, 46, 68; slices A-11a-04, A-11b-04): what the ticket's page shows (public-read.ts), from
// the same board, and before the arrival too, when there is no ticket yet: then the numbers before
// this one are counted and said to be an estimate. A time without a number has its own time and the
// doctor's delay. Called, it says where to go for five minutes; a turn that went by sends to the
// reception. Numbers, times, the room and the doctor alone: nothing of another patient leaves here.
import {
  type AppointmentStatus,
  type MyTurn,
  PATIENT_BOOKING_RULES,
  PATIENT_DAY_RULES,
} from '@shifa/contracts';
import { queueCall, type Tx } from '@shifa/db';
import { and, asc, eq, isNull } from 'drizzle-orm';
import {
  type AppointmentRow,
  entriesByAppointment,
  isWaiting,
  occurrencesById,
} from '../appointments/index.ts';
import { roomRefs, shiftsOf, todayIn } from '../scheduling/index.ts';
import type { Reach } from './access.ts';
import { type Board, buildBoard } from './board.ts';
import { branchRooms, pickRoom } from './call-facts.ts';
import {
  branchZone,
  type Day,
  type DayOccurrence,
  loadDay,
  occurrenceOfRow,
  occurrencesOn,
} from './day.ts';
import { turnHours } from './turn-hours.ts';

const ALL: Reach = { reach: 'all', me: null, visible: null };
const MINUTE = 60_000;

/** The turn itself; what the account asked to be told of it is added by its reader. */
export type TurnNow = Omit<MyTurn, 'alerts' | 'leaveAt' | 'allowed'>;

const STATES: Readonly<Record<AppointmentStatus, MyTurn['state']>> = {
  booked: 'before_arrival',
  confirmed: 'before_arrival',
  waiting: 'waiting',
  in_room: 'in_room',
  done: 'done',
  no_show: 'passed',
  cancelled: 'cancelled',
};
const NOT_SEEN: ReadonlySet<AppointmentStatus> = new Set([
  'booked',
  'confirmed',
  'waiting',
  'in_room',
]);

/** A day of one doctor, read once for all its turns. */
export interface TurnDay {
  zone: string;
  day: Day;
  board: Board;
  occurrence: DayOccurrence;
}

/** The doctor's day the appointment is on; null for an appointment of another day. */
export async function turnDay(
  tx: Tx,
  tenantId: string,
  row: AppointmentRow,
  now: Date,
): Promise<TurnDay | null> {
  const zone = await branchZone(tx, row.branchId);
  const occurrence = await occurrenceOfRow(tx, tenantId, row, zone);
  if (occurrence.date !== todayIn(zone, { now: () => now })) return null;
  const day = await loadDay(tx, tenantId, row.branchId, ALL, now, row.memberId, occurrence.date);
  return { zone, day, board: await buildBoard(tx, day), occurrence };
}

/** The queue an appointment of today is in. */
export async function queueOf(tx: Tx, tenantId: string, row: AppointmentRow): Promise<string> {
  return (await occurrenceOfRow(tx, tenantId, row, await branchZone(tx, row.branchId))).queueId;
}

export interface MovedQueue {
  /** When nothing of it is told any more. */
  until: Date;
  /** Its shift began, or its doctor sees somebody already. */
  isRunning: boolean;
  /** Those of today who are still to be seen, with the number ahead. */
  coming: { row: AppointmentRow; number: number | null; ahead: number | null }[];
}

/** A queue that moved, read once for all who follow it; null when it is not of today. */
export async function movedQueue(
  tx: Tx,
  tenantId: string,
  queueId: string,
  now: Date,
): Promise<MovedQueue | null> {
  const o = (await occurrencesById(tx, [queueId])).get(queueId);
  if (!o) return null;
  const { branchId, memberId, queueDate, startsAt, endsAt } = o;
  if (queueDate !== todayIn(await branchZone(tx, branchId), { now: () => now })) return null;
  const day = await loadDay(tx, tenantId, branchId, ALL, now, memberId, queueDate);
  const board = await buildBoard(tx, day);
  const coming = day.rows.filter(
    (r) =>
      day.queueOf.get(r.id) === queueId &&
      !isWaiting(r) &&
      (r.status === 'booked' || r.status === 'confirmed' || r.status === 'waiting'),
  );
  return {
    until: endsAt,
    isRunning: startsAt <= now || Boolean(board.cards.get(queueId)?.inRoom),
    coming: coming.map((row) => ({
      row,
      number: board.entries.get(row.id)?.ticketNumber ?? row.queueNumber,
      ahead: aheadOf({ day, board, occurrence: { queueId } }, row),
    })),
  };
}

/** The patients ahead: those waiting in the order now, or the numbers before one not arrived. */
export function aheadOf(
  {
    day,
    board,
    occurrence,
  }: Pick<TurnDay, 'day' | 'board'> & { occurrence: Pick<DayOccurrence, 'queueId'> },
  row: AppointmentRow,
): number | null {
  const entry = board.entries.get(row.id);
  if (entry?.status === 'waiting') return entry.ahead;
  const yours = entry?.ticketNumber ?? null;
  if (yours === null || (entry?.status !== 'booked' && entry?.status !== 'confirmed')) return null;
  return [...board.entries.values()].filter(
    (e) =>
      day.queueOf.get(e.appointmentId) === occurrence.queueId &&
      e.ticketNumber !== null &&
      e.ticketNumber < yours &&
      NOT_SEEN.has(e.status),
  ).length;
}

/** Null for an appointment of another day. */
export async function myTurn(
  tx: Tx,
  tenantId: string,
  row: AppointmentRow,
  now: Date,
): Promise<TurnNow | null> {
  const of = await turnDay(tx, tenantId, row, now);
  if (!of) return null;
  const { board, occurrence: o } = of;
  const card = board.cards.get(o.queueId);
  const entry = board.entries.get(row.id);
  const stored = (await entriesByAppointment(tx, [row.id])).get(row.id);
  const status = entry?.status ?? row.status;
  const calls = status === 'in_room' ? await callsOf(tx, row.id) : [];
  const state = await stateNow(tx, { tenantId, row, status, calls, now }, of);
  const before = state === 'before_arrival';
  // A queue that stands still keeps its order.
  const comes = before || state === 'waiting' || state === 'stopped';
  const ahead = comes ? aheadOf(of, row) : null;
  const delay = card?.delay ?? null;
  return {
    state,
    now: card?.inRoom?.ticketNumber ?? null,
    yours: entry?.ticketNumber ?? row.queueNumber,
    ahead,
    aheadEstimated: ahead !== null && status !== 'waiting',
    startsAt: (row.queueExpectedAt ?? row.startsAt).toISOString(),
    expectedAt:
      state === 'waiting'
        ? (entry?.expectedAt ?? null)
        : before
          ? (row.queueExpectedAt?.toISOString() ?? null)
          : null,
    delayMinutes: delay ? (delay.started ? 0 : (delay.minutes ?? 0)) : null,
    room: await whereTo(tx, row, card?.doctor.name ?? ''),
    shiftStartsAt: o.start.toISOString(),
    delayReason: delay?.reason ?? null,
    arrival: stored?.arrivedAt
      ? (stored.arrivedBy ?? 'staff')
      : stored?.arrivalUndoneAt
        ? 'undone'
        : null,
    calls: calls.map((at) => ({ at: at.toISOString() })),
    updatedAt: now.toISOString(),
  };
}

async function stateNow(
  tx: Tx,
  of: {
    tenantId: string;
    row: AppointmentRow;
    status: AppointmentStatus;
    calls: readonly Date[];
    now: Date;
  },
  { zone, occurrence: o }: TurnDay,
): Promise<MyTurn['state']> {
  const { tenantId, row, status, calls, now } = of;
  if (status === 'in_room') {
    const last = calls.at(-1);
    const until = last ? last.getTime() + PATIENT_DAY_RULES.calledMinutes * MINUTE : 0;
    return now.getTime() < until ? 'called' : 'in_room';
  }
  if (status !== 'booked' && status !== 'confirmed' && status !== 'waiting') return STATES[status];
  const { memberId, branchId } = row;
  const occurrences = await occurrencesOn(tx, tenantId, memberId, branchId, zone, o.date);
  const shifts = occurrences.flatMap((s) => s.hours);
  const planned = await shiftsOf(tx, memberId, branchId, zone, [o.date], true);
  const isListed = occurrences.some((s) => s.queueId === o.queueId);
  return turnHours(row, { shifts, planned, isListed }, now).off ?? STATES[status];
}

/** The call and its recalls, oldest first. */
async function callsOf(tx: Tx, appointmentId: string): Promise<Date[]> {
  const rows = await tx
    .select({ at: queueCall.at })
    .from(queueCall)
    .where(and(eq(queueCall.appointmentId, appointmentId), isNull(queueCall.undoneAt)))
    .orderBy(asc(queueCall.at));
  return rows.map((r) => new Date(r.at));
}

/** The room calls go to, else the doctor's name (A-10's destination). */
export async function whereTo(tx: Tx, row: AppointmentRow, doctorName: string): Promise<string> {
  const zone = await branchZone(tx, row.branchId);
  const date = todayIn(zone, { now: () => row.startsAt });
  const rooms = await branchRooms(tx, row.branchId, date);
  const room = pickRoom(rooms, row.memberId, row.roomId);
  const names = await roomRefs(tx, room ? [room.id] : []);
  return (room && names.get(room.id)?.name) ?? doctorName;
}

/** «متى أنطلق؟»: to be there ten minutes early; null once the patient is there. */
export function leaveAtOf(
  turn: Pick<TurnNow, 'state' | 'expectedAt' | 'startsAt' | 'delayMinutes'>,
  travelMinutes: number | null,
): Date | null {
  if (travelMinutes === null || turn.state !== 'before_arrival') return null;
  const due = Date.parse(turn.expectedAt ?? turn.startsAt) + (turn.delayMinutes ?? 0) * MINUTE;
  return new Date(due - (travelMinutes + PATIENT_BOOKING_RULES.arriveMinutes) * MINUTE);
}
