// The holds' rows (spec A-11a criteria 17, 25, 33; ADR-0063; slice A-11a-04). A hold is written and used
// in its clinic's transaction, and read, prolonged and left as its device, by the keyed hash of the
// device's cookie. It names no person.
import { HOLD_RULES } from '@shifa/contracts';
import { bookingHold, type PatientDb, type Tx } from '@shifa/db';
import { and, eq, gt, isNull, lt, ne, sql } from 'drizzle-orm';
import type { HoldRow } from '../appointments/index.ts';

const MINUTE = 60_000;
const DAY = 86_400_000;
/**
 * Holds of one doctor and day by devices that proved no phone, at most: a program without cookies
 * cannot empty a calendar.
 */
export const UNPROVEN_PER_DAY = 8;
/** Of these, one network's at most: nobody alone keeps a day closed to first-time patients. */
export const UNPROVEN_PER_NETWORK = 4;
/** Times one account holds in a clinic, on however many devices it says it is. */
export const HELD_PER_ACCOUNT = 3;

export const isLive = (hold: HoldRow, now: Date): boolean =>
  hold.releasedAt === null && hold.until > now;

/** The last moment a hold may reach. */
export const lastOf = (hold: Pick<HoldRow, 'heldAt'>): Date =>
  new Date(hold.heldAt.getTime() + HOLD_RULES.totalMinutes * MINUTE);

/** One hold of a doctor at a time, so two devices cannot hold one time; until the end of `tx`. */
export async function lockHolds(tx: Tx, clinicId: string, memberId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('shifa.hold:' || ${clinicId} || ':' || ${memberId}, 0))`,
  );
}

/**
 * Whether who asks holds as much as they may beside this device's own: an account in the clinic; a
 * network, and all devices without a proven phone together, of the doctor's day.
 */
export async function isCrowded(
  tx: Tx,
  of: {
    memberId: string;
    day: string;
    deviceHmac: string;
    askerHmac: string;
    proven: boolean;
    now: Date;
  },
): Promise<boolean> {
  const held = await tx
    .select({ asker: bookingHold.askerHmac })
    .from(bookingHold)
    .where(
      and(
        of.proven
          ? eq(bookingHold.askerHmac, of.askerHmac)
          : and(
              eq(bookingHold.memberId, of.memberId),
              eq(bookingHold.day, of.day),
              eq(bookingHold.proven, false),
            ),
        ne(bookingHold.deviceHmac, of.deviceHmac),
        isNull(bookingHold.releasedAt),
        gt(bookingHold.until, of.now),
      ),
    );
  if (of.proven) return held.length >= HELD_PER_ACCOUNT;
  const own = held.filter((h) => h.asker === of.askerHmac).length;
  return held.length >= UNPROVEN_PER_DAY || own >= UNPROVEN_PER_NETWORK;
}

/** Writes the hold for its first minutes; the clinic's holds of days ago go. */
export async function addHold(
  tx: Tx,
  now: Date,
  of: Omit<typeof bookingHold.$inferInsert, 'heldAt' | 'until'>,
): Promise<HoldRow> {
  await tx.delete(bookingHold).where(lt(bookingHold.until, new Date(now.getTime() - DAY)));
  const [row] = await tx
    .insert(bookingHold)
    .values({ ...of, heldAt: now, until: new Date(now.getTime() + HOLD_RULES.minutes * MINUTE) })
    .returning();
  if (!row) throw new Error('hold not written');
  return row;
}

/** The hold as the booking uses it, held until the end of the clinic's `tx`. */
export async function lockHold(tx: Tx, id: string): Promise<HoldRow | undefined> {
  const [row] = await tx.select().from(bookingHold).where(eq(bookingHold.id, id)).for('update');
  return row;
}

export async function useHold(tx: Tx, id: string, usedBy: string, now: Date): Promise<void> {
  await tx.update(bookingHold).set({ releasedAt: now, usedBy }).where(eq(bookingHold.id, id));
}

/** The device's own hold, whatever became of it; undefined for another's. */
export function holdOfDevice(
  db: PatientDb,
  deviceHmac: string,
  id: string,
): Promise<HoldRow | undefined> {
  return db.withDevice(deviceHmac, async (tx) => {
    const [row] = await tx.select().from(bookingHold).where(eq(bookingHold.id, id));
    return row;
  });
}

/** Lets go of `id`, or of every hold of the device but `except`. */
export async function releaseHolds(
  db: PatientDb,
  deviceHmac: string,
  of: { id: string } | { except: string },
  now: Date,
): Promise<void> {
  const which = 'id' in of ? eq(bookingHold.id, of.id) : ne(bookingHold.id, of.except);
  await db.withDevice(deviceHmac, (tx) =>
    tx
      .update(bookingHold)
      .set({ releasedAt: now })
      .where(and(which, isNull(bookingHold.releasedAt))),
  );
}

/** Holds on until `until`, never past the fifteen minutes in all; undefined once it is over. */
export function prolongHold(
  db: PatientDb,
  hold: HoldRow,
  until: Date,
  now: Date,
): Promise<HoldRow | undefined> {
  const to = new Date(
    Math.max(hold.until.getTime(), Math.min(until.getTime(), lastOf(hold).getTime())),
  );
  return db.withDevice(hold.deviceHmac, async (tx) => {
    const [row] = await tx
      .update(bookingHold)
      .set({ until: to })
      .where(
        and(
          eq(bookingHold.id, hold.id),
          isNull(bookingHold.releasedAt),
          gt(bookingHold.until, now),
        ),
      )
      .returning();
    return row;
  });
}

/** The device has proven a phone: its holds count as the account's from now on (`askerHmac`). */
export async function proveHolds(
  db: PatientDb,
  deviceHmac: string,
  askerHmac: string,
): Promise<void> {
  await db.withDevice(deviceHmac, (tx) =>
    tx.update(bookingHold).set({ proven: true, askerHmac }).where(isNull(bookingHold.releasedAt)),
  );
}
