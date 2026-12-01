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
  roomId: string | null;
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
  /**
   * The bookings as a preview names them, in their order; a chart the asker may not see ("my
   * patients only", `roles` in the clinic) is not named.
   */
  describe(
    tx: Tx,
    ids: readonly string[],
    asker: { tenantId: string; userId: string; roles: readonly string[] },
  ): Promise<PreviewAppointment[]>;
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

/** A preview's way out of its savepoint, carrying what it computed. */
class Rollback<T> extends Error {
  constructor(readonly value: T) {
    super('preview rolled back');
  }
}

/**
 * Runs `fn` in a savepoint that is always rolled back (a preview: the save's own checks and
 * writes, then what they would change; nothing stays), and returns what it computed.
 */
export async function dryRun<T>(tx: Tx, fn: (sp: Tx) => Promise<T>): Promise<T> {
  try {
    // The savepoint runs on the same connection and transaction (as inTenantContext of @shifa/db).
    await tx.transaction(async (sp) => {
      throw new Rollback(await fn(sp as unknown as Tx));
    });
  } catch (err) {
    if (err instanceof Rollback) return err.value as T;
    throw err;
  }
  throw new Error('dry run did not roll back');
}

/** The bookings each cause (an exception, a room, a type) holds in the list. */
export function affectedBy(items: readonly MovingBooking[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of items) if (b.causeRef) out.set(b.causeRef, (out.get(b.causeRef) ?? 0) + 1);
  return out;
}

/**
 * Where an exception can move bookings: a leave every branch of its doctor, an extra shift its
 * doctor's in its branch, a closure every doctor's in its branch.
 */
export function exceptionScope(
  kind: 'leave' | 'extra' | 'closure',
  memberId: string | null,
  branchId: string,
): MovingScope {
  if (kind === 'leave') return { branchId: null, memberId };
  if (kind === 'extra') return { branchId, memberId };
  return { branchId, memberId: null };
}

/** The doctor an exception request names (none for a closure). */
export const memberOf = (input: { kind: string; memberId?: string | null }): string | null =>
  input.kind === 'closure' ? null : (input.memberId ?? null);

/** The ids in `after` and not in `before` (a save's moved bookings). */
export const added = (before: readonly MovingBooking[], after: readonly MovingBooking[]) => {
  const was = new Set(before.map((b) => b.id));
  return after.filter((b) => !was.has(b.id));
};
