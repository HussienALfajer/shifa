// What the settings writes ask of the appointments (spec A-04 criteria 2, 5, 22–24, 29, 30, 36;
// slice A-04-05 part 2): the bookings that need moving and the counts that read appointments. The
// appointments module reads the scheduling module (free time, booking), so the scheduling and
// branches modules reach the appointments through this port, provided by the appointments module
// (a global provider), never by importing it. Every method runs in the caller's transaction.
import type { PreviewAppointment } from '@shifa/contracts';
import type { Tx } from '@shifa/db';

export const BOOKINGS_PORT = Symbol('BOOKINGS_PORT');

/** A booking that needs moving, as the settings count it. */
export interface MovingBooking {
  id: string;
  memberId: string;
  start: Date;
  /** The exception, room or type the cause comes from (null: the doctor or the hours). */
  causeRef: string | null;
}

export interface MovingScope {
  /** One branch, or every branch of the clinic (a leave holds in every branch). */
  branchId: string | null;
  /** One doctor's, or every doctor's. */
  memberId: string | null;
  /** The zone to resolve the hours in (a zone preview's proposed one); default the branch's. */
  zone?: string;
}

export interface TypeUse {
  usedCount: number;
  lastUsedAt: Date | null;
  futureCount: number;
}

export interface BookingsPort {
  /** The bookings that need moving in the scope, now. */
  needsMoving(tx: Tx, scope: MovingScope): Promise<MovingBooking[]>;
  /** The bookings as a preview names them, in their order. */
  describe(tx: Tx, ids: readonly string[]): Promise<PreviewAppointment[]>;
  /** Each type's use (not cancelled): all, the last start before now, the future ones. */
  typeUse(tx: Tx, typeIds: readonly string[]): Promise<Map<string, TypeUse>>;
  /** Each room's active bookings today (`from` to `to`) and in the future. */
  roomUse(
    tx: Tx,
    roomIds: readonly string[],
    today: { from: Date; to: Date },
  ): Promise<Map<string, { todayCount: number; futureCount: number }>>;
  /** The branch's future active bookings. */
  futureInBranch(tx: Tx, branchId: string): Promise<number>;
}

/** The ids in `after` and not in `before` (a save's moved bookings). */
export const added = (before: readonly MovingBooking[], after: readonly MovingBooking[]) => {
  const was = new Set(before.map((b) => b.id));
  return after.filter((b) => !was.has(b.id));
};
