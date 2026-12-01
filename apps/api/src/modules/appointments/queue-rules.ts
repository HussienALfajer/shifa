// The queue's pure rules (spec A-05 criteria 2–5, 36, 39; slice A-05-02), kept here beside the
// move table so the appointment's reads (detail, cards) and the queue module share them; the queue
// module re-exports them (queue/day-rules.ts, queue/order.ts).
// * The day: a move is for an appointment of today only (`not_today` otherwise, in the branch's
//   zone); arrival from booked or confirmed is open from the shift's day start to its end + 1 h
//   (`outside_arrival_window` after); the undo of a no-show and a manual no-show stay open all
//   that day; the automatic no-show is due at the end + 1 h.
// * The base order of the waiting: in a slot shift by appointment time, except a patient who
//   arrived more than 10 minutes after their time, placed by arrival (and marked late); in a queue
//   shift by number; ties by ticket number. A-05-03 adds the walk-in rule, emergencies and moves.
import { type AppointmentStatus, QUEUE_RULES, type QueueDayRefusal } from '@shifa/contracts';
import type { QueueAction } from './lifecycle.ts';

const GRACE_MS = QUEUE_RULES.arrivalGraceMinutes * 60_000;
const LATE_MS = QUEUE_RULES.lateAfterMinutes * 60_000;

export interface DayRuleInput {
  status: AppointmentStatus;
  action: QueueAction;
  /** The occurrence's date in the branch's zone. */
  occurrenceDate: string;
  /** Today in the branch's zone. */
  today: string;
  /** The occurrence's end. */
  end: Date;
  now: Date;
}

/** When an occurrence's remaining bookings become no-shows by themselves (criterion 4). */
export function noShowDueAt(end: Date): Date {
  return new Date(end.getTime() + GRACE_MS);
}

/** Why the day closes `action` on the appointment, or null. */
export function dayRefusal(input: DayRuleInput): QueueDayRefusal | null {
  if (input.occurrenceDate !== input.today) return 'not_today';
  const arriving =
    input.action === 'arrive' && (input.status === 'booked' || input.status === 'confirmed');
  if (arriving && input.now.getTime() > noShowDueAt(input.end).getTime()) {
    return 'outside_arrival_window';
  }
  return null;
}

export interface Waiting {
  id: string;
  ticketNumber: number | null;
  /** The slot's start; null in a queue shift. */
  slotStart: Date | null;
  arrivedAt: Date;
}

/** Whether a slot arrival came more than 10 minutes after the slot. */
export function isLate(slotStart: Date | null, arrivedAt: Date): boolean {
  return slotStart !== null && arrivedAt.getTime() - slotStart.getTime() > LATE_MS;
}

/** Minutes late (rounded down), or null when not late. */
export function lateMinutes(slotStart: Date | null, arrivedAt: Date | null): number | null {
  if (arrivedAt === null || slotStart === null || !isLate(slotStart, arrivedAt)) return null;
  return Math.floor((arrivedAt.getTime() - slotStart.getTime()) / 60_000);
}

/** The entries in calling order, each with its late flag. */
export function waitingOrder<T extends Waiting>(entries: readonly T[]): (T & { late: boolean })[] {
  const keyed = entries.map((e) => {
    const late = isLate(e.slotStart, e.arrivedAt);
    const at = e.slotStart === null ? null : (late ? e.arrivedAt : e.slotStart).getTime();
    return { entry: { ...e, late }, at };
  });
  return keyed
    .sort((a, b) => {
      if (a.at !== null && b.at !== null && a.at !== b.at) return a.at - b.at;
      return (
        (a.entry.ticketNumber ?? Number.MAX_SAFE_INTEGER) -
        (b.entry.ticketNumber ?? Number.MAX_SAFE_INTEGER)
      );
    })
    .map((k) => k.entry);
}
