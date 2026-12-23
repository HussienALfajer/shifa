// What the staff token asks of the clinical module (slice A-07-02): which of the open visits a
// screen names the member may read now, so the token subscribes to those channels and no other. The
// clinical module signals through this module, so it provides this port (a global provider) and
// this module never imports it.
import type { Tx } from '@shifa/db';
import type { Principal, RequestScope } from '../../access/index.ts';

export const VISIT_CHANNELS_PORT = Symbol('VISIT_CHANNELS_PORT');

export interface VisitChannelsPort {
  /** The ids among `visitIds` the member may read, in their order; the others are left out. */
  readable(
    tx: Tx,
    scope: RequestScope,
    principal: Principal,
    visitIds: readonly string[],
  ): Promise<string[]>;
}
