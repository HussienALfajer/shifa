// What a QueueCard shows of the API's card (slice A-05-11; drawing `A05Board`): pure, so each
// state of the board is a function of the answer and the clock. Times in the branch's zone
// (`wallClock`); marks as the component's typed kinds; the long wait (I5) counted from the
// server's clock moved on by the time since the answer (a wrong device clock never shows).
import type { QueueBookedEntry, QueueCardProps, QueueMark, QueueWaitingEntry } from '@shifa/ui';
import { wallClock } from '../appointments/time.ts';
import type { QueueCard, QueueEntry } from './data.ts';
import { DELAY_REASON_WORD, EMERGENCY_WORD, type QueueText } from './text.ts';

const MINUTE = 60_000;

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

function marksOf(entry: QueueEntry, text: QueueText): QueueMark[] {
  const marks: QueueMark[] = [];
  for (const mark of entry.marks) {
    if (mark === 'emergency') {
      const reason = entry.emergencyReason;
      marks.push({ kind: 'urgent', reason: reason ? text(EMERGENCY_WORD[reason]) : undefined });
    } else if (mark === 'walk_in') marks.push({ kind: 'walk-in' });
    else if (mark === 'over_capacity') marks.push({ kind: 'over-capacity' });
    else if (mark === 'late_arrival') marks.push({ kind: 'late' });
  }
  if (entry.patient.noShowCount > 0) {
    marks.push({ kind: 'no-shows', count: entry.patient.noShowCount });
  }
  return marks;
}

/** «حضر 10:12 · موعده 10:00», with «ترتيب يدوي» and «بعد التالي: فات رقمه» in words. */
function arrivalOf(entry: QueueEntry, clock: ViewClock, text: QueueText): string {
  const bits: string[] = [];
  if (entry.arrivedAt)
    bits.push(text('arrivedAt', { time: wallClock(entry.arrivedAt, clock.timeZone) }));
  if (entry.slotStart)
    bits.push(text('slotAt', { time: wallClock(entry.slotStart, clock.timeZone) }));
  if (entry.marks.includes('passed_number')) bits.push(text('passedNumber'));
  if (entry.marks.includes('manual_order')) bits.push(text('manualOrder'));
  return bits.join(' · ');
}

function waitingOf(entry: QueueEntry, clock: ViewClock, text: QueueText): QueueWaitingEntry {
  return {
    id: entry.appointmentId,
    number: entry.ticketNumber ?? '—',
    name: entry.patient.displayName,
    file: text('fileNumber', { number: entry.patient.fileNumber }),
    type: entry.type.name,
    arrival: arrivalOf(entry, clock, text),
    eta: entry.expectedAt ? wallClock(entry.expectedAt, clock.timeZone) : undefined,
    waitedMinutes: entry.arrivedAt ? minutesSince(entry.arrivedAt, clock.now) : undefined,
    marks: marksOf(entry, text),
  };
}

function bookedOf(entry: QueueEntry, clock: ViewClock, text: QueueText): QueueBookedEntry {
  const noShow = entry.status === 'no_show';
  return {
    id: entry.appointmentId,
    time: entry.slotStart ? wallClock(entry.slotStart, clock.timeZone) : '—',
    number: entry.slotStart ? undefined : (entry.ticketNumber ?? undefined),
    name: entry.patient.displayName,
    file: text('fileNumber', { number: entry.patient.fileNumber }),
    type: entry.type.name,
    noShow: noShow
      ? {
          auto:
            entry.noShowBy === 'system' && entry.noShowAt
              ? wallClock(entry.noShowAt, clock.timeZone)
              : undefined,
        }
      : undefined,
    marks: noShow ? [] : marksOf(entry, text).filter((m) => m.kind === 'no-shows'),
  };
}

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
  return parts.join(' · ');
}

/**
 * An ended card keeps its calls while someone is in the room or waiting (an occurrence with
 * patients stays callable all its day; A-05-10 backlog «QueueCard after the shift end»).
 */
export const isEnded = (card: QueueCard) =>
  card.state === 'ended' && card.inRoom === null && card.waiting.length === 0;

/** A shift's end: the next midnight reads `24:00`, as the working hours write it. */
const endClock = (end: string, zone: string) => {
  const clock = wallClock(end, zone);
  return clock === '00:00' ? '24:00' : clock;
};

export function cardView(card: QueueCard, clock: ViewClock, text: QueueText): CardView {
  const zone = clock.timeZone;
  const occurrence = card.occurrence;
  const shown = card.notArrived.length;
  const inRoom = card.inRoom;
  return {
    doctor: card.doctor.name,
    shift: `${wallClock(occurrence.start, zone)}–${endClock(occurrence.end, zone)} · ${text(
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
          number: inRoom.ticketNumber ?? '—',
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
    waiting: card.waiting.map((e) => waitingOf(e, clock, text)),
    waitingEmpty: text('waitingEmpty'),
    booked: [...card.notArrived, ...card.exits].map((e) => bookedOf(e, clock, text)),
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
