// The account's appointments of today in one clinic (spec A-11b criteria 15, 20, 47; slice A-11b-04), each
// by the clock of its branch.
import { branch, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { minesOf } from '../online-booking/index.ts';
import { wallClockOf } from '../scheduling/index.ts';

export type TodaysMine = Awaited<ReturnType<typeof minesOf>>[number];

export const dateIn = (at: Date, zone: string): string => wallClockOf(at, zone).date;

/** Of `ids`, found as this account's; what was cancelled is left out. */
export async function todaysOf(
  tx: Tx,
  accountId: string,
  ids: readonly string[],
  now: Date,
): Promise<TodaysMine[]> {
  const mines = await minesOf(tx, accountId, ids, now);
  if (mines.length === 0) return [];
  const branches = await tx
    .select({ id: branch.id, zone: branch.timeZone })
    .from(branch)
    .where(inArray(branch.id, [...new Set(mines.map((m) => m.row.branchId))]));
  const zones = new Map(branches.map((b) => [b.id, b.zone]));
  return mines.filter(({ row }) => {
    const zone = zones.get(row.branchId);
    return (
      zone !== undefined &&
      row.status !== 'cancelled' &&
      dateIn(row.startsAt, zone) === dateIn(now, zone)
    );
  });
}
