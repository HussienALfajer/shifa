// «سجل الموعد» in words (slice A-04-07 part 3; `A04Detail`): each line of the history, newest
// first, with who and when in the branch zone; a confirmation with its channel (improvement 16), a
// cancellation with its reason, a move from its old time or its old queue number (spec gap 12).
import type { HistoryEntry } from '../data.ts';
import { type AppointmentText, CHANNEL_WORD, REASON_WORD, shortDay } from '../text.ts';
import { dayIn, fullDate, wallClock } from '../time.ts';

export interface HistoryLine {
  what: string;
  when: string;
}

export function historyLine(text: AppointmentText, h: HistoryEntry, zone: string): HistoryLine {
  const actor = h.actorName ?? text('actorUnknown');
  const when = `${fullDate(dayIn(h.at, zone))} ${wallClock(h.at, zone)}`;
  switch (h.action) {
    case 'created':
      return { what: text('hCreated', { actor }), when };
    case 'overbooked':
      return { what: text('hOverbooked', { actor }), when };
    case 'confirmed':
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
    case 'moved_chart':
      return { what: text('hMovedChart', { actor }), when };
    default:
      return { what: actor, when };
  }
}
