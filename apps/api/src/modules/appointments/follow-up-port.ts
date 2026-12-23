// What a booking made from a visit asks of the clinical module (A-07 criterion 18; slice A-07-06).
// The clinical module reads this one, so it provides this port (a global provider) and this module
// never imports it. Both calls run in the booking's transaction: a refusal books nothing.
import type { Tx } from '@shifa/db';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';

export const FOLLOW_UP_PORT = Symbol('FOLLOW_UP_PORT');

export interface FollowUpWho {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

export interface FollowUpPort {
  /** 404 for a visit the member may not read, 403 for another doctor's, 400 for another chart's. */
  assertBookable(
    tx: Tx,
    who: FollowUpWho,
    visit: { visitId: string; patientId: string },
  ): Promise<void>;
  /** Records the appointment as the visit's follow-up. */
  booked(
    tx: Tx,
    who: FollowUpWho,
    booking: { visitId: string; appointmentId: string },
    requestId: string,
  ): Promise<void>;
}
