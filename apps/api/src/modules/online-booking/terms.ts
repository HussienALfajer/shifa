// The times an online booking is answered and changed by (spec A-11a criteria 14, 22, 37, 64; slice
// A-11a-04). Plain arithmetic on instants, so an hour is an hour whatever the clocks do.
import { PATIENT_BOOKING_RULES } from '@shifa/contracts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const { decideHours, decideBeforeHours, queueDecideMinutes, arriveMinutes } = PATIENT_BOOKING_RULES;

const soonest = (...times: number[]): Date => new Date(Math.min(...times));

/** Until when the clinic answers a request; one that is over already cannot be asked. */
export function decideBy(
  of:
    | { startsAt: Date; keeps?: Date | undefined }
    /** A number: its expected time, and the end of its shift. */
    | { expectedAt: Date; shiftEnd: Date },
  now: Date,
): Date {
  const latest = now.getTime() + decideHours * HOUR;
  const before = (at: Date) => at.getTime() - decideBeforeHours * HOUR;
  if ('expectedAt' in of) {
    const least = now.getTime() + queueDecideMinutes * MINUTE;
    const by = Math.max(least, Math.min(latest, before(of.expectedAt)));
    return soonest(by, of.shiftEnd.getTime());
  }
  // A move is answered while the time it keeps can still be kept.
  return soonest(latest, before(of.startsAt), of.keeps ? before(of.keeps) : latest);
}

/** Until when a time is changed online: to the minute, this moment included. */
export const changeUntil = (startsAt: Date, deadlineHours: number): Date =>
  new Date(startsAt.getTime() - deadlineHours * HOUR);

/** «احضر قبل 10 دقائق». */
export const arriveBefore = (startsAt: Date): Date =>
  new Date(startsAt.getTime() - arriveMinutes * MINUTE);
