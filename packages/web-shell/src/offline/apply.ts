// One local handler per offline command type (slice A-05-13; spec A-05 criteria 5–9, 22; the
// screen contract's offline command table): how a queued command changes the offline day until
// its result lands. Each changes the cards of `DayState` (copies) and does nothing when its target
// is not where it expects it (the server decides at sync: a conflict, never a guess here).
// * arrival and the undo of a no-show: into the waiting (`arrivalPlace`), the provisional number
//   kept; a walk-in: by the doctor's rule (`walkInPlace`), a chart registered offline with it;
// * «التالي» and a named call: the patient in the room done, the named one called (none named:
//   only the visit ends, «إنهاء الحالي»); recall counts; back to waiting goes first; reopen brings a
//   visit done back to the room; emergency goes to the top; a move as pressed; the no-show;
// * delay (expected times shifted by its minutes), clearing it, and the room for the day.

import {
  arrivalPlace,
  cardWaiting,
  type DayState,
  type Entry,
  entryOf,
  insertWaiting,
  LATE_MINUTES,
  MINUTE,
  ms,
  patientOf,
  putBack,
  removeWaiting,
  shiftFrom,
  take,
  touch,
  walkInPlace,
} from './place.ts';
import type { OfflineCommand, StoredCard } from './store.ts';

export type { DayState } from './place.ts';
export { entryOf } from './place.ts';

type Payload = OfflineCommand['payload'];

const RECALL_GAP_MS = 10_000;

function arrive(state: DayState, c: OfflineCommand, p: Payload) {
  const id = p.appointmentId;
  const found = id ? take(state, id) : null;
  if (!id || !found) return;
  const { card, entry, from } = found;
  if (from === 'inRoom' || from === 'waiting' || entry.status === 'cancelled') {
    putBack(state, found);
    return;
  }
  const wasNoShow = from === 'exits' || entry.status === 'no_show';
  if (wasNoShow) card.counts = { ...card.counts, noShow: Math.max(0, card.counts.noShow - 1) };
  else card.notArrivedCount = Math.max(0, card.notArrivedCount - 1);
  const made = ms(c.deviceTime);
  // Marked a no-show while waiting: undone, they came when they came.
  const arrivedAt = (wasNoShow ? entry.arrivedAt : null) ?? c.deviceTime;
  const late =
    card.occurrence.mode === 'slot' &&
    entry.slotStart !== null &&
    !entry.marks.includes('late_arrival') &&
    ms(arrivedAt) - ms(entry.slotStart) > LATE_MINUTES * MINUTE;
  const arrived: Entry = {
    ...entry,
    status: 'waiting',
    arrivedAt,
    ticketNumber: p.provisionalTicketNumber ?? entry.ticketNumber,
    noShowBy: null,
    noShowAt: null,
    marks: late ? [...entry.marks, 'late_arrival'] : entry.marks,
  };
  insertWaiting(state, card, arrivalPlace(card, arrived), arrived, made);
  if (p.provisionalTicketNumber !== undefined) {
    state.provisionalTickets.set(id, p.provisionalTicketNumber);
  }
  touch(state, id, card.queueId);
}

function noShow(state: DayState, c: OfflineCommand, p: Payload) {
  const id = p.appointmentId;
  const found = id ? take(state, id) : null;
  if (!id || !found) return;
  const { card, entry, from } = found;
  // Waiting only when the press was on a waiting row, as the server (a patient who left).
  const left = from === 'waiting' && p.arrived === true;
  if (!left && from !== 'notArrived' && from !== 'none') {
    putBack(state, found);
    return;
  }
  if (!left) card.notArrivedCount = Math.max(0, card.notArrivedCount - 1);
  const gone = left ? { expectedAt: null, ahead: null } : {};
  const noShowAt = c.deviceTime;
  card.exits.push({ ...entry, ...gone, status: 'no_show', noShowBy: 'manual', noShowAt });
  card.counts = { ...card.counts, noShow: card.counts.noShow + 1 };
  touch(state, id, card.queueId);
}

function register(state: DayState, c: OfflineCommand, p: Payload) {
  const chart = p.patient;
  if (!chart) return;
  const names = [chart.givenName, chart.fatherName, chart.familyName].filter(
    (n): n is string => typeof n === 'string' && n !== '',
  );
  state.registered.set(c.commandId, {
    id: chart.id,
    displayName: names.join(' '),
    fileNumber: p.provisionalFileNumber ?? 0,
    ageYears: chart.age?.unit === 'years' ? chart.age.value : 0,
    noShowCount: 0,
  });
  if (p.provisionalFileNumber !== undefined) {
    state.provisionalFiles.set(chart.id, p.provisionalFileNumber);
  }
}

function walkIn(state: DayState, c: OfflineCommand, p: Payload) {
  if (!p.doctorMemberId || !p.patientRef || !p.typeId) return;
  const made = ms(c.deviceTime);
  const cards = [...state.cards.values()].filter((x) => x.doctor.memberId === p.doctorMemberId);
  const card =
    cards.find((x) => made >= ms(x.occurrence.start) && made < ms(x.occurrence.end)) ??
    cards.filter((x) => made >= ms(x.occurrence.start)).at(-1) ??
    cards[0];
  const known = state.patients.get(p.patientRef);
  const patient = state.registered.get(p.patientRef) ?? (known ? patientOf(known) : undefined);
  if (!card || !patient) return;
  const entry: Entry = {
    appointmentId: c.commandId,
    ticketNumber: p.provisionalTicketNumber ?? null,
    status: 'waiting',
    source: 'walk_in',
    approval: null,
    patient,
    type: { id: p.typeId, name: state.types.get(p.typeId)?.name ?? '' },
    slotStart: null,
    arrivedAt: c.deviceTime,
    arrivedBy: 'staff',
    calledAt: null,
    inRoomSince: null,
    expectedAt: null,
    ahead: null,
    marks: ['walk_in'],
    emergencyReason: null,
    recallCount: 0,
    noShowBy: null,
    noShowAt: null,
    reply: null,
    confirmedVia: null,
  };
  insertWaiting(state, card, walkInPlace(state, card), entry, made);
  card.occurrence = { ...card.occurrence, taken: card.occurrence.taken + 1 };
  if (p.provisionalTicketNumber !== undefined) {
    state.provisionalTickets.set(c.commandId, p.provisionalTicketNumber);
  }
  touch(state, c.commandId, card.queueId);
}

/** A call made offline has its command's id, as the server gives it when it lands. */
function lastCall(
  state: DayState,
  c: OfflineCommand,
  card: StoredCard,
  ticket: number | null,
): StoredCard['lastCall'] {
  return {
    callId: c.commandId,
    number: ticket ?? 0,
    at: c.deviceTime,
    deviceLabel: null,
    phraseKey: (card.room && state.rooms.get(card.room.id)?.phraseKey) ?? null,
    confirm: null,
  };
}

/** The patient in the room leaves (done), and `named` (waiting) is called in. */
function callIn(state: DayState, c: OfflineCommand, card: StoredCard, named: string | null) {
  if (card.inRoom) {
    card.inRoom = null;
    card.counts = { ...card.counts, done: card.counts.done + 1 };
  }
  const i = card.waiting.findIndex((e) => e.appointmentId === named);
  const entry = i >= 0 ? removeWaiting(state, card, i) : null;
  if (!entry) return;
  card.inRoom = {
    ...entry,
    status: 'in_room',
    calledAt: c.deviceTime,
    inRoomSince: c.deviceTime,
    expectedAt: null,
    ahead: null,
    recallCount: 0,
  };
  card.lastCall = lastCall(state, c, card, entry.ticketNumber);
  touch(state, entry.appointmentId);
}

function next(state: DayState, c: OfflineCommand, p: Payload) {
  const card = p.queueId ? state.cards.get(p.queueId) : undefined;
  if (!card) return;
  // As A-05-09 (OD-176): it applies only while the room holds the patient it finishes.
  if ((card.inRoom?.appointmentId ?? null) !== (p.doneAppointmentId ?? null)) return;
  touch(state, card.queueId, p.doneAppointmentId);
  callIn(state, c, card, p.appointmentId ?? null);
}

function call(state: DayState, c: OfflineCommand, p: Payload) {
  const card = cardWaiting(state, p.appointmentId);
  if (!card || !p.appointmentId) return;
  touch(state, card.queueId, card.inRoom?.appointmentId);
  callIn(state, c, card, p.appointmentId);
}

function recall(state: DayState, c: OfflineCommand, p: Payload) {
  const card = p.queueId ? state.cards.get(p.queueId) : undefined;
  if (!card?.inRoom) return;
  // As the server (criterion 35, G24): no recall within 10 s of the last call, by device time.
  if (card.lastCall && ms(c.deviceTime) - ms(card.lastCall.at) < RECALL_GAP_MS) return;
  card.inRoom = { ...card.inRoom, recallCount: card.inRoom.recallCount + 1 };
  card.lastCall = lastCall(state, c, card, card.inRoom.ticketNumber);
  touch(state, card.queueId, card.inRoom.appointmentId);
}

const manual = (e: Entry): Entry['marks'] =>
  e.marks.includes('manual_order') ? e.marks : [...e.marks, 'manual_order'];

function backToWaiting(state: DayState, c: OfflineCommand, p: Payload) {
  const card = [...state.cards.values()].find((x) => x.inRoom?.appointmentId === p.appointmentId);
  if (!card?.inRoom) return;
  const entry: Entry = {
    ...card.inRoom,
    status: 'waiting',
    calledAt: null,
    inRoomSince: null,
    marks: manual(card.inRoom),
  };
  card.inRoom = null;
  insertWaiting(state, card, 0, entry, ms(c.deviceTime));
  touch(state, card.queueId, entry.appointmentId);
}

function reopen(state: DayState, c: OfflineCommand, p: Payload) {
  const id = p.appointmentId;
  const queueId = id ? state.appointments.get(id)?.queueId : null;
  const card = queueId ? state.cards.get(queueId) : undefined;
  const entry = id ? entryOf(state, id) : null;
  if (!card || entry?.status !== 'done') return;
  if (card.inRoom) backToWaiting(state, c, { appointmentId: card.inRoom.appointmentId });
  card.inRoom = { ...entry, status: 'in_room', inRoomSince: c.deviceTime, calledAt: c.deviceTime };
  card.counts = { ...card.counts, done: Math.max(0, card.counts.done - 1) };
  touch(state, card.queueId, id);
}

function emergency(state: DayState, c: OfflineCommand, p: Payload) {
  const card = cardWaiting(state, p.appointmentId);
  const i = card?.waiting.findIndex((e) => e.appointmentId === p.appointmentId) ?? -1;
  const entry = card ? removeWaiting(state, card, i) : null;
  if (!card || !entry) return;
  const urgent: Entry = {
    ...entry,
    marks: entry.marks.includes('emergency') ? entry.marks : ['emergency', ...entry.marks],
    emergencyReason: (p.reason ?? 'other') as Entry['emergencyReason'],
  };
  insertWaiting(state, card, 0, urgent, ms(c.deviceTime));
  touch(state, card.queueId, entry.appointmentId);
}

function move(state: DayState, _c: OfflineCommand, p: Payload) {
  const card = cardWaiting(state, p.appointmentId);
  if (!card) return;
  const list = card.waiting;
  const i = list.findIndex((e) => e.appointmentId === p.appointmentId);
  // The places keep their expected times; the entries move between them.
  const times = list.map((e) => e.expectedAt);
  const [entry] = list.splice(i, 1);
  if (!entry) return;
  let to = i;
  if (p.to === 'up') to = Math.max(0, i - 1);
  else if (p.to === 'down' || p.to === 'skip') to = Math.min(list.length, i + 1);
  else if (p.to === 'after') {
    const j = list.findIndex((e) => e.appointmentId === p.afterAppointmentId);
    to = j < 0 ? i : j + 1;
  }
  list.splice(to, 0, { ...entry, marks: manual(entry) });
  list.forEach((e, k) => {
    e.expectedAt = times[k] ?? e.expectedAt;
  });
  card.waiting.forEach((e, k) => {
    e.ahead = k;
  });
  touch(state, card.queueId, entry.appointmentId);
}

function delay(state: DayState, c: OfflineCommand, p: Payload) {
  const card = p.queueId ? state.cards.get(p.queueId) : undefined;
  if (!card) return;
  const before = card.delay?.minutes ?? 0;
  if (c.type === 'clear_delay') {
    card.delay = null;
    shiftFrom(card, 0, -before * MINUTE);
  } else {
    const minutes = p.started ? 0 : (p.minutes ?? 0);
    card.delay = {
      minutes: p.started ? null : minutes,
      started: p.started === true,
      reason: (p.reason ?? null) as NonNullable<StoredCard['delay']>['reason'],
      recordedByName: null,
      recordedAt: c.deviceTime,
      told: null,
    };
    shiftFrom(card, 0, (minutes - before) * MINUTE);
  }
  touch(state, card.queueId);
}

function room(state: DayState, _c: OfflineCommand, p: Payload) {
  const card = p.queueId ? state.cards.get(p.queueId) : undefined;
  if (!card) return;
  const r = p.roomId ? state.rooms.get(p.roomId) : undefined;
  card.room = r ? { id: r.id, name: r.name, source: 'day' } : null;
  touch(state, card.queueId);
}

const HANDLERS: Record<
  OfflineCommand['type'],
  (state: DayState, c: OfflineCommand, p: Payload) => void
> = {
  register_patient: register,
  add_walk_in: walkIn,
  arrive,
  undo_no_show: arrive,
  no_show: noShow,
  next,
  call,
  recall,
  back_to_waiting: backToWaiting,
  reopen,
  emergency,
  move,
  delay,
  clear_delay: delay,
  room,
  // A-06-08: billing does not change the queue day (the web's billing store comes with A-06-13).
  issue_invoice: noChange,
  pay: noChange,
  deposit: noChange,
  refund: noChange,
};

function noChange(): void {
  // Nothing on the queue day.
}

/** Applies one queued command to the day (a command whose target is gone changes nothing). */
export function applyCommand(state: DayState, c: OfflineCommand): void {
  HANDLERS[c.type](state, c, c.payload);
}
