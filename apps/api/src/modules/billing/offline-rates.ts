// The rates an offline command used (spec A-06 criterion 28, gap 39; slice A-06-08): each rate the
// device sent (`ratesSeen[]`) must be one of the branch's rate rows, with the values the device
// stored, that the device could hold: given by its last snapshot, in force now, or entered since
// that snapshot (the changes feed sent it); else rejected `rate_unknown` (a device brings neither
// its own rate nor one older than it was last given). A seen rate no longer in force now is kept,
// with notice `rate_superseded`. The table the command is worked with holds the seen rates only:
// a currency the device had no rate for has none.
import type { OfflineRateSeen } from '@shifa/contracts';
import { billingDeviceCounter, type Tx } from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { eq } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import type { BranchMoney } from './invoices-store.ts';
import { OfflineRejection } from './payments-offline.ts';
import { chooseRate, type RateRow } from './rate-rules.ts';
import { rowsForBranch } from './rates-store.ts';

export interface SeenRates {
  /** The branch's money with the seen rates in place of today's. */
  money: BranchMoney;
  superseded: boolean;
}

const EPOCH = new Date(0);

/** The row in force for `currency` at `t`, as the rows entered by then had it. */
function inForceAt(rows: readonly RateRow[], currency: Currency, branchId: string, t: Date) {
  const known = rows.filter((r) => r.createdAt.getTime() <= t.getTime());
  const chosen = chooseRate(known, {
    currency,
    branchId,
    now: t,
    dayStart: EPOCH,
    staleHours: Number.MAX_SAFE_INTEGER,
  });
  return chosen.current;
}

/** When the device last took a snapshot with billing (null: never), and the rate rows it gave. */
export async function snapshotOf(
  tx: Tx,
  deviceId: string,
): Promise<{ at: Date | null; rateIds: string[] }> {
  const [row] = await tx
    .select({ at: billingDeviceCounter.snapshotAt, rateIds: billingDeviceCounter.snapshotRateIds })
    .from(billingDeviceCounter)
    .where(eq(billingDeviceCounter.deviceId, deviceId));
  return { at: row?.at ?? null, rateIds: row?.rateIds ?? [] };
}

/** When the device last took a snapshot with billing (null: never). */
export async function snapshotAtOf(tx: Tx, deviceId: string): Promise<Date | null> {
  return (await snapshotOf(tx, deviceId)).at;
}

export async function seenRates(
  tx: Tx,
  input: {
    money: BranchMoney;
    branchId: string;
    deviceId: string;
    seen: readonly OfflineRateSeen[];
  },
  clock: Clock,
): Promise<SeenRates> {
  const { money: m, branchId } = input;
  const now = clock.now();
  const snap = await snapshotOf(tx, input.deviceId);
  const since = snap.at ?? now;
  const rows = await rowsForBranch(tx, m.base, branchId, EPOCH);
  const rates: BranchMoney['rates'] = {};
  let superseded = false;
  for (const s of input.seen) {
    const row = rows.find((r) => r.id === s.rateId);
    if (
      !row?.receive ||
      row.currency === m.base ||
      rates[row.currency] !== undefined ||
      !dec(row.receive).equals(dec(s.receive)) ||
      !dec(row.give ?? row.receive).equals(dec(s.give))
    ) {
      throw new OfflineRejection('rate_unknown');
    }
    // Given by the last snapshot, in force now, or entered since the snapshot (a change sent it).
    const held =
      snap.rateIds.includes(row.id) ||
      inForceAt(rows, row.currency, branchId, now)?.id === row.id ||
      row.createdAt.getTime() > since.getTime();
    if (!held) throw new OfflineRejection('rate_unknown');
    if (inForceAt(rows, row.currency, branchId, now)?.id !== row.id) superseded = true;
    rates[row.currency] = {
      id: row.id,
      receive: row.receive,
      give: row.give ?? row.receive,
      effectiveAt: row.effectiveAt,
    };
  }
  return { money: { ...m, rates }, superseded };
}
