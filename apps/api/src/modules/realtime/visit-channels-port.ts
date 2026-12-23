// What the staff token asks of the clinical module (slice A-07-02): which of the open visits and
// charts (A-07-09) a screen names the member may read now, so the token subscribes to those
// channels and no other. The clinical module signals through this module, so it provides this port
// (a global provider) and this module never imports it.
import type { Tx } from '@shifa/db';
import type { Principal, RequestScope } from '../../access/index.ts';

export const VISIT_CHANNELS_PORT = Symbol('VISIT_CHANNELS_PORT');

/** The open screens' ids. */
export interface OpenRecords {
  visitIds: readonly string[];
  chartIds: readonly string[];
}

export interface VisitChannelsPort {
  /**
   * The ids the member may read, visits first; the others are left out. A merged chart's id gives
   * the kept chart's.
   */
  readable(tx: Tx, scope: RequestScope, principal: Principal, open: OpenRecords): Promise<string[]>;
}
