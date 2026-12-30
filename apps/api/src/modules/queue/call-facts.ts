// What the calls add to «الدور اليوم» (spec A-05 criteria 9–12, 31, 32, 35; slice A-05-04; the
// screen contract's `QueueCard` fields `room`, `delay`, `lastCall` and `QueueEntry` fields
// `calledAt`, `inRoomSince`, `recallCount`, `expectedAt`; the day summary's `avgWaitMinutes`):
// * the room: the appointment's of the patient in the room, else the doctor's room for the day,
//   else their default room in the branch, else none (criterion 10; G3, G17);
// * the delay now (the newest row unless cleared) with who recorded it (G15);
// * the last call or recall not undone, with the device's label, and whether it was heard while its
//   patient is in the room (A-10-03);
// * each waiting patient's expected time (the appointments module's reader, over every arrived
//   entry of the occurrence, so a "my patients only" reader sees the same times);
// * today's average wait: arrival to the call, of those called.
import type { QueueCall, QueueDelay, QueueRoom } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  deviceLabels,
  entriesByAppointment,
  expectedByAppointment,
  expectedTimes,
  findAppointment,
  namesByUser,
  pacesByMember,
  visitMinutes,
} from '../appointments/index.ts';
import { delaysTold } from '../messaging/index.ts';
import { roomRefs, typeRefs } from '../scheduling/index.ts';
import type { Board } from './board.ts';
import { callState } from './call-state.ts';
import {
  type CallRow,
  type DelayRow,
  dayRooms,
  defaultRooms,
  lastCalls,
  latestDelays,
} from './call-store.ts';
import type { Day, DayOccurrence } from './day.ts';
import { confirmOf, resultsOf } from './voice-heard.ts';
import { loadVoice, phraseOf } from './voice-state.ts';

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);

/** The rooms a branch's doctors have for a day: of the day, and the default. */
export interface BranchRooms {
  day: Map<string, string>;
  fallback: Map<string, string>;
}

export async function branchRooms(tx: Tx, branchId: string, date: string): Promise<BranchRooms> {
  return { day: await dayRooms(tx, branchId, date), fallback: await defaultRooms(tx, branchId) };
}

/** The room of a call or card: the appointment's, the day's, the default, or none. */
export function pickRoom(
  rooms: BranchRooms,
  memberId: string,
  appointmentRoomId: string | null,
): { id: string; source: QueueRoom['source'] } | null {
  if (appointmentRoomId) return { id: appointmentRoomId, source: 'appointment' };
  const day = rooms.day.get(memberId);
  if (day) return { id: day, source: 'day' };
  const fallback = rooms.fallback.get(memberId);
  return fallback ? { id: fallback, source: 'default' } : null;
}

/** A delay row as the card shows it (null when cleared). */
export function delayOf(
  row: DelayRow | undefined,
  names: ReadonlyMap<string, string>,
  told: QueueDelay['told'] = null,
): QueueDelay | null {
  if (!row || row.kind === 'cleared') return null;
  return {
    minutes: row.minutes,
    started: row.kind === 'started',
    reason: row.reason,
    recordedByName: names.get(row.recordedBy) ?? null,
    recordedAt: new Date(row.at).toISOString(),
    told,
  };
}

/** A call row as the contract's `Call`: the room's name, else the doctor's. */
export async function callOf(tx: Tx, row: CallRow, doctorName: string): Promise<QueueCall> {
  const rooms = await roomRefs(tx, row.roomId ? [row.roomId] : []);
  const devices = await deviceLabels(tx, [row.deviceId]);
  return {
    callId: row.id,
    queueId: row.queueId,
    ticketNumber: row.ticketNumber,
    label: (row.roomId ? rooms.get(row.roomId)?.name : undefined) ?? doctorName,
    at: new Date(row.at).toISOString(),
    recall: row.kind === 'recall',
    byDeviceLabel: row.deviceId ? (devices.get(row.deviceId) ?? null) : null,
  };
}

/**
 * A walk-in's view of an occurrence (walk-in options, A-05-03 + A-05-04): the room calls would
 * go to, the delay in minutes (0 once «بدأ»), and when a walk-in placed after `ahead` waiting
 * patients would be expected.
 */
export async function walkInTiming(
  tx: Tx,
  o: DayOccurrence,
  now: Date,
  ahead: number,
): Promise<{ room: QueueRoom | null; delayMinutes: number | null; expectedAt: string }> {
  const rooms = await branchRooms(tx, o.branchId, o.date);
  const room = pickRoom(rooms, o.memberId, null);
  const names = await roomRefs(tx, room ? [room.id] : []);
  const delay = delayOf((await latestDelays(tx, [o.queueId])).get(o.queueId), new Map());
  const state = await callState(tx, o);
  const pace = (await pacesByMember(tx, [o.memberId], now)).get(o.memberId) ?? null;
  const ids = [...(state.inRoom ? [state.inRoom.id] : []), ...state.waiting.map((w) => w.id)];
  const rows = await Promise.all(ids.map((id) => findAppointment(tx, id)));
  const types = await typeRefs(
    tx,
    rows.flatMap((r) => (r ? [r.typeId] : [])),
  );
  const byId = new Map(rows.flatMap((r) => (r ? [[r.id, r] as const] : [])));
  const length = (id: string) => {
    const row = byId.get(id);
    const usual = types.get(row?.typeId ?? '')?.durationMinutes ?? 0;
    return row?.durationMinutes ?? visitMinutes(pace, usual);
  };
  const waiting = state.waiting.slice(0, ahead).map((w) => ({ id: w.id, minutes: length(w.id) }));
  const inRoom = state.inRoom;
  const since = inRoom ? (await entriesByAppointment(tx, [inRoom.id])).get(inRoom.id) : undefined;
  const expected = expectedTimes({
    now,
    start: o.start,
    delay,
    inRoom:
      inRoom && since?.inRoomSince
        ? { since: since.inRoomSince, minutes: length(inRoom.id) }
        : null,
    waiting: [...waiting, { id: '', minutes: 0 }],
  });
  return {
    room: room ? { ...room, name: names.get(room.id)?.name ?? '' } : null,
    delayMinutes: delay ? (delay.minutes ?? 0) : null,
    expectedAt: (expected.get('') ?? now).toISOString(),
  };
}

/** Fills the board's call fields in place (entries are shared with the cards). */
export async function fillCalls(tx: Tx, day: Day, board: Board): Promise<void> {
  const occurrences: DayOccurrence[] = [...day.occurrences.values()].flat();
  const queueIds = occurrences.map((o) => o.queueId);
  const calls = await lastCalls(tx, queueIds);
  board.voice = await loadVoice(tx, day.branchId, day.now);
  const results = await resultsOf(tx, board.voice ? [...calls.values()].map((c) => c.id) : []);
  const devices = await deviceLabels(
    tx,
    [...calls.values()].map((c) => c.deviceId),
  );
  const delays = await latestDelays(tx, queueIds);
  const recorders = await namesByUser(
    tx,
    [...delays.values()].map((d) => d.recordedBy),
  );
  const told = await delaysTold(
    tx,
    [...delays.values()].filter((d) => d.kind === 'minutes').map((d) => d.id),
  );
  const rooms = await branchRooms(tx, day.branchId, day.today);
  const rows = new Map(day.rows.map((r) => [r.id, r]));
  const expected = await expectedByAppointment(tx, queueIds, day.now);

  for (const [id, e] of board.entries) {
    const stored = day.entries.get(id);
    const inRoom = e.status === 'in_room';
    e.calledAt = inRoom || e.status === 'done' ? iso(stored?.calledAt) : null;
    e.inRoomSince = inRoom ? iso(stored?.inRoomSince) : null;
    e.recallCount = inRoom ? (stored?.recallCount ?? 0) : 0;
    e.expectedAt = e.status === 'waiting' ? iso(expected.get(id)) : null;
  }

  const picked = new Map<string, { id: string; source: QueueRoom['source'] } | null>();
  for (const o of occurrences) {
    const card = board.cards.get(o.queueId);
    if (!card) continue;
    const inRoomRow = card.inRoom ? rows.get(card.inRoom.appointmentId) : undefined;
    picked.set(o.queueId, pickRoom(rooms, o.memberId, inRoomRow?.roomId ?? null));
  }
  const names = await roomRefs(
    tx,
    [...picked.values()].flatMap((r) => (r ? [r.id] : [])),
  );

  for (const o of occurrences) {
    const card = board.cards.get(o.queueId);
    if (!card) continue;
    const call = calls.get(o.queueId);
    const { voice } = board;
    // Only of the patient still in the room: a reopened visit was not called just now.
    const asks = voice !== null && card.inRoom?.appointmentId === call?.appointmentId;
    card.lastCall = call
      ? {
          callId: call.id,
          number: call.ticketNumber,
          at: new Date(call.at).toISOString(),
          deviceLabel: call.deviceId ? (devices.get(call.deviceId) ?? null) : null,
          phraseKey: phraseOf(voice, call.roomId),
          confirm: asks
            ? confirmOf(voice, { ...call, memberId: o.memberId }, results.get(call.id) ?? [])
            : null,
        }
      : null;
    const delay = delays.get(o.queueId);
    card.delay = delayOf(delay, recorders, told.get(delay?.id ?? '') ?? null);
    const room = picked.get(o.queueId);
    card.room = room ? { ...room, name: names.get(room.id)?.name ?? '' } : null;
  }

  board.summary.avgWaitMinutes = avgWaitMinutes(day);
}

/** The average time from arrival to the call of those called today; null before the first. */
export function avgWaitMinutes(day: Pick<Day, 'rows' | 'entries'>): number | null {
  const waits = day.rows.flatMap((r) => {
    const stored = day.entries.get(r.id);
    if (!stored?.arrivedAt || !stored.calledAt) return [];
    if (r.status !== 'in_room' && r.status !== 'done') return [];
    return [Math.max(0, stored.calledAt.getTime() - stored.arrivedAt.getTime())];
  });
  if (waits.length === 0) return null;
  return Math.round(waits.reduce((a, b) => a + b, 0) / waits.length / 60_000);
}
