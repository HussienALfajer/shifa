// «سجل الموعد» in words (slice A-04-07 part 3; `A04Detail`): each line of the history, newest
// first, with who and when in the branch zone; a confirmation with its channel (improvement 16), a
// cancellation with its reason, a move from its old time or its old queue number (spec gap 12).
import type { HistoryEntry } from '../data.ts';
import { type AppointmentText, CHANNEL_WORD, joined, REASON_WORD, shortDay } from '../text.ts';
import { dayIn, fullDate, wallClock } from '../time.ts';

export interface HistoryLine {
  what: string;
  when: string;
}

const ONLINE = { web: 'actorWeb', app: 'actorApp' } as const;

export function historyLine(text: AppointmentText, h: HistoryEntry, zone: string): HistoryLine {
  // A-11a-04: what the patient did online: «المريض · ويب».
  const patient = h.source === null ? null : joined(text('actorPatient'), text(ONLINE[h.source]));
  const actor = patient ?? h.actorName ?? text('actorUnknown');
  const when = `${fullDate(dayIn(h.at, zone))} ${wallClock(h.at, zone)}`;
  switch (h.action) {
    case 'created':
      return { what: text('hCreated', { actor }), when };
    case 'overbooked':
      return { what: text('hOverbooked', { actor }), when };
    // A-09-04: the patient's own answers to a reminder.
    case 'cancel_requested':
      return { what: text('hCancelRequested'), when };
    case 'unclear_reply':
      return { what: text('hUnclearReply'), when };
    case 'request_kept':
      return { what: text('hRequestKept', { actor }), when };
    case 'confirmed':
      if (h.actorKind === 'patient') return { what: text('hConfirmedByPatient'), when };
      return {
        what: text('hConfirmed', {
          actor,
          channel: h.channel === null ? '' : text(CHANNEL_WORD[h.channel]),
        }),
        when,
      };
    case 'cancelled':
      return {
        what: text('hCancelled', {
          actor,
          reason: h.reason === null ? '' : text(REASON_WORD[h.reason]),
        }),
        when,
      };
    case 'rescheduled':
      if (h.fromQueueNumber !== null && h.queueNumber !== null) {
        return {
          what: text('hQueueMoved', { from: h.fromQueueNumber, to: h.queueNumber, actor }),
          when,
        };
      }
      return {
        what: text('hRescheduled', {
          from:
            h.from === null
              ? ''
              : `${shortDay(text, dayIn(h.from, zone))} ${wallClock(h.from, zone)}`,
          actor,
        }),
        when,
      };
    case 'request_accepted':
      return { what: text('hRequestAccepted', { actor }), when };
    case 'move_requested':
      return { what: text('hMoveRequested', { actor }), when };
    case 'moved_chart':
      return { what: text('hMovedChart', { actor }), when };
    // A-05-02: arrival and the no-show (by hand, or the system's an hour after the shift);
    // A-05-14: the queue's moves with the ticket number.
    case 'arrived':
      return {
        what:
          h.ticketNumber === null
            ? text('hArrived', { actor })
            : text('hArrivedNumber', { actor, number: h.ticketNumber }),
        when,
      };
    // A-11b-04: reception took back what the patient recorded.
    case 'arrival_undone':
      return { what: text('hArrivalUndone', { actor }), when };
    case 'no_show':
      return {
        what: h.actorKind === 'system' ? text('hNoShowSystem') : text('hNoShow', { actor }),
        when,
      };
    case 'no_show_undone':
      return { what: text('hNoShowUndone', { actor }), when };
    case 'called':
      return {
        what:
          h.ticketNumber === null
            ? text('hCalled', { actor })
            : text('hCalledNumber', { actor, number: h.ticketNumber }),
        when,
      };
    case 'recalled':
      return { what: text('hRecalled', { actor }), when };
    case 'done':
      return { what: text('hDone', { actor }), when };
    case 'done_undone':
      return { what: text('hDoneUndone', { actor }), when };
    case 'back_to_waiting':
      return { what: text('hBackToWaiting', { actor }), when };
    case 'emergency':
      return { what: text('hEmergency', { actor }), when };
    case 'moved_in_queue':
      return { what: text('hMovedInQueue', { actor }), when };
  }
}

/**
 * The line under a change (`A05Arrival`'s «الوقت · من · الجهاز»): when, «النظام» for the
 * system's own, the device it was pressed on and the device's own clock when the server sends it
 * (only when it differs from the server's), with its date when that is another day.
 */
export function historyWhen(text: AppointmentText, h: HistoryEntry, zone: string): string {
  let device = '';
  if (h.deviceTime !== null) {
    const day = dayIn(h.deviceTime, zone);
    const time = wallClock(h.deviceTime, zone);
    device = text('deviceTime', {
      time: day === dayIn(h.at, zone) ? time : `${fullDate(day)} ${time}`,
    });
  }
  return joined(
    historyLine(text, h, zone).when,
    h.actorKind === 'system' ? text('actorSystem') : '',
    h.deviceLabel ?? '',
    device,
  );
}
