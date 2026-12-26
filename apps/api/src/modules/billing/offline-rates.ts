// The rates an offline command used (spec A-06 criterion 28, gap 39; slice A-06-08): each rate the
// device sent (`ratesSeen[]`) must be one of the branch's rate rows, with the values the device
// stored, that the device could hold: given by its last snapshot, in force now, or entered since
// that snapshot (the changes feed sent it); else rejected `rate_unknown` (a device brings neither
// its own rate nor one older than it was last given). A seen rate no longer in force now is kept,
// with notice `rate_superseded`. The table the command is worked with holds the seen rates only:
// a currency the device had no rate for has none.
import { OFFLINE_COMMAND_RULES, type OfflineRateSeen } from '@shifa/contracts';
import { billingDeviceCounter, type Tx } from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { eq } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import type { BranchMoney } from './invoices-store.ts';
import { OfflineRejection } from './offline-rejection.ts';
import { chooseRate, type RateRow } from './rate-rules.ts';
import { rowsForBranch } from './rates-store.ts';

export interface SeenRates {
  /** The branch's money with the seen rates in place of today's. */
  money: BranchMoney;
  /** Of them, those no longer in force, with the rate in force now. */
  replaced: ReplacedRate[];
}

export interface ReplacedRate {
  seen: string;
  current: string | null;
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

/**
 * The device's last snapshot with billing, as far as an offline command may still lean on it: no
 * further back than a command may be (`maxAgeDays`) and the day before it, when the snapshot it
 * was made on was taken. `at`: since when what the device could learn counts. A device with no
 * such snapshot could learn nothing: since now, no rate and no session, so it can name only the
 * member's open session and what is in force (security review S1).
 */
export async function snapshotOf(
  tx: Tx,
  deviceId: string,
  now: Date,
): Promise<{ at: Date; rateIds: string[]; sessionId: string | null }> {
  const [row] = await tx
    .select({
      at: billingDeviceCounter.snapshotAt,
      rateIds: billingDeviceCounter.snapshotRateIds,
      sessionId: billingDeviceCounter.snapshotSessionId,
    })
    .from(billingDeviceCounter)
    .where(eq(billingDeviceCounter.deviceId, deviceId));
  const oldest = new Date(now.getTime() - (OFFLINE_COMMAND_RULES.maxAgeDays + 1) * 86_400_000);
  if (!row?.at || row.at < oldest) return { at: now, rateIds: [], sessionId: null };
  return { at: row.at, rateIds: row.rateIds, sessionId: row.sessionId };
}

/** Since when the device's snapshot counts (see `snapshotOf`). */
export async function snapshotAtOf(tx: Tx, deviceId: string, now: Date): Promise<Date> {
  return (await snapshotOf(tx, deviceId, now)).at;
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
  const snap = await snapshotOf(tx, input.deviceId, now);
  const since = snap.at;
  const rows = await rowsForBranch(tx, m.base, branchId, EPOCH);
  const rates: BranchMoney['rates'] = {};
  const replaced: ReplacedRate[] = [];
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
    const current = inForceAt(rows, row.currency, branchId, now)?.id ?? null;
    const held =
      snap.rateIds.includes(row.id) ||
      current === row.id ||
      row.createdAt.getTime() > since.getTime();
    if (!held) throw new OfflineRejection('rate_unknown');
    if (current !== row.id) replaced.push({ seen: row.id, current });
    rates[row.currency] = {
      id: row.id,
      receive: row.receive,
      give: row.give ?? row.receive,
      effectiveAt: row.effectiveAt,
    };
  }
  return { money: { ...m, rates }, replaced };
}
