// What A-04's writes ask of the queue (slice A-05-05): a booking, confirmation, cancellation or
// reschedule of an appointment of today moves its occurrence's version, so the board's version
// moves and a realtime signal follows. The queue module reads this module, so it provides this
// port (a global provider) and this module never imports it.
// Called after the A-04 transaction committed, in a transaction of its own that locks only the
// occurrence: queue writes lock the occurrence before the counter and the appointment, A-04 writes
// the other way round, so bumping inside the A-04 transaction could deadlock with a queue write
// (review B1). It never fails the committed write: a failure is logged and the board catches up
// at the next signal or poll.
import type { RequestScope } from '../../access/index.ts';
import type { AppointmentRow } from './appointment-store.ts';

export const TODAY_CHANGES_PORT = Symbol('TODAY_CHANGES_PORT');

export interface TodayChangesPort {
  /**
   * The appointment changed: `rows` are its states before and after (one row for a booking).
   * Each one of today in its branch moves its occurrence's version once.
   */
  changed(scope: RequestScope, rows: readonly AppointmentRow[]): Promise<void>;
}
