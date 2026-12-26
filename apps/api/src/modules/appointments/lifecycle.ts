// The one table of an appointment's allowed moves (spec A-04 criteria 15, 34; slice A-04-05; spec
// A-05 criterion 2, slice A-05-02). A-04's changes: booked → confirmed, rescheduled or cancelled;
// confirmed → rescheduled or cancelled (confirming again is a `conflict`); cancelled → nothing
// (`appointment_cancelled`); once its time has passed, an appointment may only be cancelled
// (`appointment_past`, spec gap 11); the day's states take none of them (`conflict`). The queue's
// moves: booked/confirmed → waiting (arrive) or no-show; waiting → in room (call) or no-show (the
// patient left without being seen, OD-312; the queue refuses it once their visit is written); in
// room → done (finish) or waiting (back to waiting); done → in room (reopen, the same day); no-show → waiting
// (arrive, the undo); anything else `invalid_transition`. The day rules (today, the arrival
// window) live in the queue module. Used by the changes (409) and by the detail's `allowed`.
import type { AppointmentStatus } from '@shifa/contracts';

export type LifecycleAction = 'confirm' | 'reschedule' | 'cancel';
export type Refusal = 'appointment_cancelled' | 'appointment_past' | 'conflict';

const MOVES: Readonly<Record<AppointmentStatus, readonly LifecycleAction[]>> = {
  booked: ['confirm', 'reschedule', 'cancel'],
  confirmed: ['reschedule', 'cancel'],
  waiting: [],
  in_room: [],
  done: [],
  no_show: [],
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

/** The queue's moves (spec A-05 criterion 2). */
export const QUEUE_ACTIONS = [
  'arrive',
  'no_show',
  'call',
  'finish',
  'back_to_waiting',
  'reopen',
] as const;
export type QueueAction = (typeof QUEUE_ACTIONS)[number];

/** From → the queue moves allowed → the status after. */
const QUEUE_MOVES: Readonly<
  Record<AppointmentStatus, Readonly<Partial<Record<QueueAction, AppointmentStatus>>>>
> = {
  booked: { arrive: 'waiting', no_show: 'no_show' },
  confirmed: { arrive: 'waiting', no_show: 'no_show' },
  waiting: { call: 'in_room', no_show: 'no_show' },
  in_room: { finish: 'done', back_to_waiting: 'waiting' },
  done: { reopen: 'in_room' },
  no_show: { arrive: 'waiting' },
  cancelled: {},
};

/** `invalid_transition` unless the table allows `action` from `status`. */
export function queueRefusal(
  status: AppointmentStatus,
  action: QueueAction,
): 'invalid_transition' | null {
  return QUEUE_MOVES[status][action] === undefined ? 'invalid_transition' : null;
}

/** The status `action` leads to from `status` (only for an allowed move). */
export function queueTarget(status: AppointmentStatus, action: QueueAction): AppointmentStatus {
  const to = QUEUE_MOVES[status][action];
  if (to === undefined) throw new Error('queue move not allowed');
  return to;
}

/** A slot has passed at its start; a queue booking when its shift occurrence has ended. */
export function hasPassed(
  row: { startsAt: Date; endsAt: Date; queueNumber: number | null },
  now: Date,
): boolean {
  const at = row.queueNumber === null ? row.startsAt : row.endsAt;
  return at.getTime() <= now.getTime();
}
