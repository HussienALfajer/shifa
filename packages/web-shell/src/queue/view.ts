// What a QueueCard shows of the API's card (slice A-05-11; drawing `A05Board`): pure, so each
// state of the board is a function of the answer and the clock. Times in the branch's zone
// (`wallClock`); marks as the component's typed kinds; the long wait (I5) counted from the
// server's clock moved on by the time since the answer (a wrong device clock never shows).
import type { QueueBookedEntry, QueueCardProps, QueueMark, QueueWaitingEntry } from '@shifa/ui';
import { wallClock } from '../appointments/time.ts';
import { fileLabel, ticketLabel } from '../offline/mint.ts';
import type { QueueCard, QueueEntry } from './data.ts';
import { DELAY_REASON_WORD, EMERGENCY_WORD, type QueueText } from './text.ts';

const MINUTE = 60_000;

/**
 * Offline (A-05-13; criterion 41, I11): the rows a pending command touched («بانتظار المزامنة»),
 * and the ticket and file numbers minted on this device («م17» with «رقم مؤقت», «م-0012»).
 */
export interface OfflineMarks {
  pending: ReadonlySet<string>;
  tickets: ReadonlyMap<string, number>;
  files: ReadonlyMap<string, number>;
}

const NO_MARKS: OfflineMarks = { pending: new Set(), tickets: new Map(), files: new Map() };

export interface ViewClock {
  timeZone: string;
  /** The server's `now` moved on by the time since the answer, in ms. */
  now: number;
}

const minutesSince = (from: string, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(from)) / MINUTE));

/** The card without its presses: what the board passes to QueueCard. */
export type CardView = Pick<
  QueueCardProps,
  | 'doctor'
  | 'shift'
  | 'room'
  | 'waitingCount'
  | 'badge'
  | 'delay'
  | 'inRoom'
  | 'roomEmpty'
  | 'waiting'
  | 'waitingEmpty'
  | 'booked'
  | 'bookedTitle'
  | 'done'
  | 'noShow'
  | 'footnote'
  | 'ended'
  | 'roomValue'
>;

/** Arrived by the code on the waiting-room screen, and still waiting (A-11b-06). */
const selfArrived = (entry: QueueEntry): entry is QueueEntry & { arrivedAt: string } =>
  entry.arrivedBy === 'patient' && entry.status === 'waiting' && entry.arrivedAt !== null;

function marksOf(
  entry: QueueEntry,
  clock: ViewClock,
  text: QueueText,
  offline: OfflineMarks,
): QueueMark[] {
  const marks: QueueMark[] = [];
  if (offline.pending.has(entry.appointmentId)) marks.push({ kind: 'pending-sync' });
  if (selfArrived(entry)) {
    marks.push({ kind: 'self-arrived', at: wallClock(entry.arrivedAt, clock.timeZone) });
  }
  for (const mark of entry.marks) {
    if (mark === 'emergency') {
      const reason = entry.emergencyReason;
      marks.push({ kind: 'urgent', reason: reason ? text(EMERGENCY_WORD[reason]) : undefined });
    } else if (mark === 'walk_in') marks.push({ kind: 'walk-in' });
    else if (mark === 'over_capacity') marks.push({ kind: 'over-capacity' });
    else if (mark === 'late_arrival') marks.push({ kind: 'late' });
  }
  // A-09-06: the patient's answer to the reminder, while it waits for a person.
  if (entry.reply === 'cancel_requested') marks.push({ kind: 'cancel-requested' });
  else if (entry.reply === 'unclear') marks.push({ kind: 'unclear-reply' });
  else if (entry.status === 'confirmed' && entry.confirmedVia === 'patient') {
    marks.push({ kind: 'confirmed-whatsapp' });
  }
  // A-11a-05: booked by the patient, waiting for the clinic, its chart like another one.
  if (entry.source === 'web' || entry.source === 'app') {
    marks.push({ kind: 'online', source: entry.source });
  }
  if (entry.approval !== null) marks.push({ kind: 'awaiting-approval' });
  if (entry.similar === true) marks.push({ kind: 'similar' });
  if (entry.patient.noShowCount > 0) {
    marks.push({ kind: 'no-shows', count: entry.patient.noShowCount });
  }
  return marks;
}

/** «حضر 10:12 · موعده 10:00», with «ترتيب يدوي» and «بعد التالي: فات رقمه» in words. */
function arrivalOf(
  entry: QueueEntry,
  clock: ViewClock,
  text: QueueText,
  offline: OfflineMarks,
): string {
  const bits: string[] = [];
  if (offline.tickets.has(entry.appointmentId)) bits.push(text('provisionalNumber'));
  if (entry.arrivedAt && !selfArrived(entry))
    bits.push(text('arrivedAt', { time: wallClock(entry.arrivedAt, clock.timeZone) }));
  if (entry.slotStart)
    bits.push(text('slotAt', { time: wallClock(entry.slotStart, clock.timeZone) }));
  if (entry.marks.includes('passed_number')) bits.push(text('passedNumber'));
  if (entry.marks.includes('manual_order')) bits.push(text('manualOrder'));
  return bits.join(' · ');
}

/** «م17» for a number minted here, else the server's. */
function numberOf(entry: QueueEntry, offline: OfflineMarks): string | number | null {
  const minted = offline.tickets.get(entry.appointmentId);
  return minted === undefined ? entry.ticketNumber : ticketLabel(minted);
}

/** «ملف م-0012» for a chart registered here, else «ملف 1042». */
function fileOf(entry: QueueEntry, text: QueueText, offline: OfflineMarks): string {
  const minted = offline.files.get(entry.patient.id);
  return text('fileNumber', {
    number: minted === undefined ? entry.patient.fileNumber : fileLabel(minted),
  });
}

function waitingOf(
  entry: QueueEntry,
  clock: ViewClock,
  text: QueueText,
  offline: OfflineMarks,
): QueueWaitingEntry {
  return {
    id: entry.appointmentId,
    number: numberOf(entry, offline) ?? '—',
    name: entry.patient.displayName,
    file: fileOf(entry, text, offline),
    type: entry.type.name,
    arrival: arrivalOf(entry, clock, text, offline),
    eta: entry.expectedAt ? wallClock(entry.expectedAt, clock.timeZone) : undefined,
    waitedMinutes: entry.arrivedAt ? minutesSince(entry.arrivedAt, clock.now) : undefined,
    marks: marksOf(entry, clock, text, offline),
  };
}

const BOOKED_MARKS: ReadonlySet<QueueMark['kind']> = new Set([
  'no-shows',
  'cancel-requested',
  'unclear-reply',
  'confirmed-whatsapp',
  'online',
  'awaiting-approval',
  'similar',
]);

function bookedOf(
  entry: QueueEntry,
  clock: ViewClock,
  text: QueueText,
  offline: OfflineMarks,
): QueueBookedEntry {
  const noShow = entry.status === 'no_show';
  return {
    id: entry.appointmentId,
    time: entry.slotStart ? wallClock(entry.slotStart, clock.timeZone) : '—',
    number: entry.slotStart ? undefined : (numberOf(entry, offline) ?? undefined),
    name: entry.patient.displayName,
    file: fileOf(entry, text, offline),
    type: entry.type.name,
    noShow: noShow
      ? {
          auto:
            entry.noShowBy === 'system' && entry.noShowAt
              ? wallClock(entry.noShowAt, clock.timeZone)
              : undefined,
        }
      : undefined,
    marks: marksOf(entry, clock, text, offline).filter(
      (m) => m.kind === 'pending-sync' || (!noShow && BOOKED_MARKS.has(m.kind)),
    ),
  };
}

/** «أُرسلت 2 من 10», «1 بيدك», «1 للاتصال»: how the delay's messages stand (A-09-06). */
export function toldOf(card: QueueCard, text: QueueText): string[] {
  const told = card.delay?.told;
  if (!told) return [];
  return [
    ...(told.total > 0 ? [text('delayToldSent', { sent: told.sent, total: told.total })] : []),
    ...(told.manual > 0 ? [text('delayToldManual', { count: told.manual })] : []),
    ...(told.call > 0 ? [text('delayToldCall', { count: told.call })] : []),
  ];
}

/** «09:00–13:00» of a card's shift. */
export const hoursOf = (card: QueueCard, zone: string) =>
  `${wallClock(card.occurrence.start, zone)}–${endClock(card.occurrence.end, zone)}`;

function delayOf(card: QueueCard, clock: ViewClock, text: QueueText): string | undefined {
  const delay = card.delay;
  if (!delay) return undefined;
  const parts = [
    delay.started || delay.minutes === null
      ? text('delayStarted')
      : text('delayMinutes', { minutes: delay.minutes }),
  ];
  if (delay.reason) parts.push(text(DELAY_REASON_WORD[delay.reason]));
  const time = wallClock(delay.recordedAt, clock.timeZone);
  parts.push(
    delay.recordedByName
      ? text('delayBy', { name: delay.recordedByName, time })
      : text('delayAt', { time }),
  );
  parts.push(...toldOf(card, text));
  return parts.join(' · ');
}

/**
 * An ended card keeps its calls while someone is in the room or waiting (an occurrence with
 * patients stays callable all its day; A-05-10 backlog «QueueCard after the shift end»).
 */
export const isEnded = (card: QueueCard) =>
  card.state === 'ended' && card.inRoom === null && card.waiting.length === 0;

/** A shift's end: the next midnight reads `24:00`, as the working hours write it. */
export const endClock = (end: string, zone: string) => {
  const clock = wallClock(end, zone);
  return clock === '00:00' ? '24:00' : clock;
};

export function cardView(
  card: QueueCard,
  clock: ViewClock,
  text: QueueText,
  offline: OfflineMarks = NO_MARKS,
): CardView {
  const zone = clock.timeZone;
  const occurrence = card.occurrence;
  const shown = card.notArrived.length;
  const inRoom = card.inRoom;
  return {
    doctor: card.doctor.name,
    shift: `${hoursOf(card, zone)} · ${text(
      occurrence.mode === 'slot' ? 'modeSlot' : 'modeQueue',
    )}`,
    room: card.room?.name ?? text('noRoom'),
    roomValue: card.room?.id,
    waitingCount: card.counts.waiting,
    badge:
      card.state === 'before'
        ? { label: text('badgeBefore', { time: wallClock(occurrence.start, zone) }), tone: 'info' }
        : card.state === 'ended'
          ? { label: text('badgeEnded'), tone: 'neutral' }
          : undefined,
    delay: delayOf(card, clock, text),
    inRoom: inRoom
      ? {
          number: numberOf(inRoom, offline) ?? '—',
          name: inRoom.patient.displayName,
          detail: inRoom.inRoomSince
            ? `${inRoom.type.name} · ${text('inRoomSince', {
                time: wallClock(inRoom.inRoomSince, zone),
                minutes: minutesSince(inRoom.inRoomSince, clock.now),
              })}`
            : inRoom.type.name,
          recallCount: inRoom.recallCount,
        }
      : undefined,
    roomEmpty: text('roomEmpty'),
    waiting: card.waiting.map((e) => waitingOf(e, clock, text, offline)),
    waitingEmpty: text('waitingEmpty'),
    booked: [...card.notArrived, ...card.exits].map((e) => bookedOf(e, clock, text, offline)),
    bookedTitle:
      card.notArrivedCount > shown
        ? text('notYetMore', { count: card.notArrivedCount, shown })
        : text('notYet', { count: card.notArrivedCount }),
    done: card.counts.done,
    noShow: card.counts.noShow,
    footnote: card.lastCall
      ? card.lastCall.deviceLabel
        ? text('lastCallBy', {
            time: wallClock(card.lastCall.at, zone),
            device: card.lastCall.deviceLabel,
          })
        : text('lastCall', { time: wallClock(card.lastCall.at, zone) })
      : undefined,
    ended: isEnded(card),
  };
}
