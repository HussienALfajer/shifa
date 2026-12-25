// What a leave, a closure or an extra shift of today does to the turns that patients follow (spec
// A-11b criterion 16, OD-297): the queue module knows the turns and reads the shifts from here, so it
// provides this port (a global provider) and is never imported. Both run in the caller's transaction.
import type { Tx } from '@shifa/db';
import type { MovingScope } from './bookings-port.ts';

export const TURNS_PORT = Symbol('TURNS_PORT');

/** A turn of today: its queue, and whether its doctor is away from it. */
export interface TurnPlace {
  queueId: string;
  isStopped: boolean;
  /** When a leave that is known ends within its shift. */
  backAt: Date | null;
}

export interface TurnsPort {
  /** Today's turns in the scope by appointment; none in a clinic nobody follows. */
  places(tx: Tx, tenantId: string, scope: MovingScope): Promise<Map<string, TurnPlace>>;
  /** Tells the phones what changed since `before`, and those whose turn goes on again. */
  changed(
    tx: Tx,
    tenantId: string,
    scope: MovingScope,
    before: ReadonlyMap<string, TurnPlace>,
  ): Promise<void>;
}
