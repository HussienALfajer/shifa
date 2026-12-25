// Whether the doctor is there for a turn of today (spec A-11b criterion 16, OD-297). Pure: a leave or a
// closure takes time away from the shift the appointment was booked in. While that time lasts the turn
// is `stopped`, for it may go on; when the shift is over without the doctor, or never began, the day is
// off. A shift that ran to its end stops nobody: whoever still waits is seen.
import type { AppointmentRow } from '../appointments/index.ts';

interface Hours {
  start: Date;
  end: Date;
}

export interface TurnHours {
  /** Null: the doctor is there, or will be when it comes. */
  off: 'stopped' | 'day_off' | null;
  /** When the doctor is back from the leave that is known, for a turn that is not over by then. */
  backAt: Date | null;
}

export type TurnRow = Pick<AppointmentRow, 'startsAt' | 'queueNumber' | 'overbooked'>;

export function turnHours(
  row: TurnRow,
  day: {
    /** The doctor's shifts of the day, and as they were before any leave. */
    shifts: readonly Hours[];
    planned: readonly Hours[];
    /** Its own shift is one of `shifts`, where the plan does not know it any more. */
    isListed: boolean;
  },
  now: Date,
): TurnHours {
  const { shifts, planned, isListed } = day;
  // Of a time the clinic gave outside the hours, nothing was taken away.
  if (row.overbooked) return { off: null, backAt: null };
  const shift = planned.find((s) => s.start <= row.startsAt && row.startsAt < s.end);
  // Nothing of the day is left, and it had not begun: there is nothing to go on with.
  const began = shift?.start ?? row.startsAt;
  const gone = shifts.length > 0 || now >= began ? 'stopped' : 'day_off';
  // The hours themselves were changed after the booking.
  if (!shift) return { off: isListed ? null : gone, backAt: null };
  const parts = shifts.filter((s) => s.start < shift.end && shift.start < s.end);
  const last = parts.at(-1);
  if (now >= shift.end) {
    return { off: last && last.end >= shift.end ? null : 'day_off', backAt: null };
  }
  const back = parts.find((s) => s.start > now && s.start > shift.start && s.start > row.startsAt);
  const at = now > row.startsAt ? now : row.startsAt;
  const isCovered = parts.some((s) => s.start <= at && at < s.end);
  // Numbers begin when the doctor does.
  const isLater = row.queueNumber !== null && now < row.startsAt && last !== undefined;
  return { off: isCovered || isLater ? null : gone, backAt: back?.start ?? null };
}
