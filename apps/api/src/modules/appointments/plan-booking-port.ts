// What a booking for treatments of a dental plan asks of the plans (spec B-02a criterion 23; slice
// B-02-04), as `follow-up-port.ts` of the visits: the plans' module provides it (a global provider) and
// this module never imports it. Both calls run in the booking's transaction: a refusal books nothing.
import type { Tx } from '@shifa/db';
import type { FollowUpWho } from './follow-up-port.ts';

export const PLAN_BOOKING_PORT = Symbol('PLAN_BOOKING_PORT');

export interface PlanBookingPort {
  /**
   * Holds the treatments' plans. 400 for another patient's treatment, 403 for a member who does not
   * see their plans, 409 for one not accepted (any more) or booked already.
   */
  assertBookable(
    tx: Tx,
    who: FollowUpWho,
    of: { itemIds: readonly string[]; patientId: string },
  ): Promise<void>;
  /** Records the appointment as the treatments'. */
  booked(
    tx: Tx,
    who: FollowUpWho,
    booking: { itemIds: readonly string[]; appointmentId: string },
  ): Promise<void>;
}
