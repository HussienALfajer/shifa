// The one table of an appointment's allowed moves (spec A-04 criteria 15, 34; slice A-04-05; A-05
// adds arrival to done here). Booked → confirmed, rescheduled or cancelled; confirmed →
// rescheduled or cancelled (confirming again is a `conflict`); cancelled → nothing
// (`appointment_cancelled`). Once its time has passed, an appointment may only be cancelled
// (`appointment_past`, spec gap 11). Used by the changes (409) and by the detail's `allowed`.
import type { AppointmentStatus } from '@shifa/contracts';

export type LifecycleAction = 'confirm' | 'reschedule' | 'cancel';
export type Refusal = 'appointment_cancelled' | 'appointment_past' | 'conflict';

const MOVES: Readonly<Record<AppointmentStatus, readonly LifecycleAction[]>> = {
  booked: ['confirm', 'reschedule', 'cancel'],
  confirmed: ['reschedule', 'cancel'],
  cancelled: [],
};

/** Moves still open once the time has passed. */
const AFTER_TIME: readonly LifecycleAction[] = ['cancel'];

/** Why `action` is refused on an appointment of `status` (`passed`: its time has gone), or null. */
export function refusalOf(
  status: AppointmentStatus,
  action: LifecycleAction,
  passed: boolean,
): Refusal | null {
  if (status === 'cancelled') return 'appointment_cancelled';
  if (passed && !AFTER_TIME.includes(action)) return 'appointment_past';
  return MOVES[status].includes(action) ? null : 'conflict';
}

/** Each move the table allows now. */
export function allowedMoves(
  status: AppointmentStatus,
  passed: boolean,
): Record<LifecycleAction, boolean> {
  return {
    confirm: refusalOf(status, 'confirm', passed) === null,
    reschedule: refusalOf(status, 'reschedule', passed) === null,
    cancel: refusalOf(status, 'cancel', passed) === null,
  };
}

/** A slot has passed at its start; a queue booking when its shift occurrence has ended. */
export function hasPassed(
  row: { startsAt: Date; endsAt: Date; queueNumber: number | null },
  now: Date,
): boolean {
  const at = row.queueNumber === null ? row.startsAt : row.endsAt;
  return at.getTime() <= now.getTime();
}
