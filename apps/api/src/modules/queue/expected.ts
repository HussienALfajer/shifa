// Expected times (spec A-05 criteria 11, 12; SCH-24, SCH-25; slice A-05-04), pure: computed on
// every read, never stored as a promise. The doctor's pace is the average room time (in the room
// to done) of their last 20 visits done in the last 30 days; a patient without one counts their
// type's duration. A waiting patient is expected at the base plus the lengths of those ahead:
// the base is now, or the occurrence's start when that is later, or the end of the visit in the
// room by the pace when that is later still; a delay in minutes is added; «بدأ» (the doctor
// started) counts from now, even before the start.
import { QUEUE_CALL_RULES } from '@shifa/contracts';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export interface DoneVisit {
  inRoomSince: Date;
  doneAt: Date;
}

/** The average room time in minutes of the last 20 visits done in 30 days, or null. */
export function paceMinutes(visits: readonly DoneVisit[], now: Date): number | null {
  const from = now.getTime() - QUEUE_CALL_RULES.paceDays * DAY;
  // A visit under a minute (a double press, a call undone at once) is no visit.
  const recent = visits
    .filter(
      (v) =>
        v.doneAt.getTime() >= from &&
        v.doneAt.getTime() <= now.getTime() &&
        v.doneAt.getTime() - v.inRoomSince.getTime() >= MIN,
    )
    .sort((a, b) => b.doneAt.getTime() - a.doneAt.getTime())
    .slice(0, QUEUE_CALL_RULES.paceVisits);
  if (recent.length === 0) return null;
  const total = recent.reduce(
    (sum, v) => sum + Math.max(0, v.doneAt.getTime() - v.inRoomSince.getTime()),
    0,
  );
  return total / recent.length / MIN;
}

/** One visit's expected length: the doctor's pace, else the type's duration. */
export function visitMinutes(pace: number | null, typeMinutes: number): number {
  return pace ?? typeMinutes;
}

export interface ExpectedInput {
  now: Date;
  /** The occurrence's start. */
  start: Date;
  delay: { minutes: number | null; started: boolean } | null;
  /** The visit in the room: since when and its expected length. */
  inRoom: { since: Date; minutes: number } | null;
  /** The waiting in order, each with its expected length. */
  waiting: readonly { id: string; minutes: number }[];
}

/** Each waiting patient's expected time, by id. */
export function expectedTimes(input: ExpectedInput): Map<string, Date> {
  const now = input.now.getTime();
  const started = input.delay?.started === true;
  let base = started ? now : Math.max(now, input.start.getTime());
  if (input.inRoom) {
    base = Math.max(base, input.inRoom.since.getTime() + input.inRoom.minutes * MIN);
  }
  base += (input.delay?.minutes ?? 0) * MIN;
  const out = new Map<string, Date>();
  for (const w of input.waiting) {
    out.set(w.id, new Date(Math.round(base)));
    base += w.minutes * MIN;
  }
  return out;
}
