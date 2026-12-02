// What A-04's writes ask of the queue (slice A-05-05): a booking, confirmation, cancellation or
// reschedule of an appointment of today moves its occurrence's version, so the board's version
// moves and a realtime signal follows. The queue module reads this module, so it provides this
// port (a global provider) and this module never imports it. Runs in the caller's transaction,
// after the appointment row is written (its lock already held).
import type { Tx } from '@shifa/db';
import type { AppointmentRow } from './appointment-store.ts';

export const TODAY_CHANGES_PORT = Symbol('TODAY_CHANGES_PORT');

export interface TodayChangesPort {
  /**
   * The appointment changed: `rows` are its states before and after (one row for a booking).
   * Each one of today in its branch moves its occurrence's version once.
   */
  changed(tx: Tx, tenantId: string, rows: readonly AppointmentRow[]): Promise<void>;
}
