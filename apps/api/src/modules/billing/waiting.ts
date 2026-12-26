// What waits in the clinic's money, as the home page counts it and the lists show it (spec A-13
// criteria 2, 3, 14; slice A-13-02), in the caller's transaction: each list and its count read here.
import {
  branch,
  cashSession,
  exchangeRate,
  invoice,
  service,
  serviceBranchPrice,
  type Tx,
} from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, eq, exists, gt, gte, inArray, isNull, lt, lte, ne, or } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { dayBounds, todayIn } from '../scheduling/index.ts';
import { reachIn, visibleCharts, type Who } from './invoice-access.ts';
import { branchDay, chosenNow, onOwnRate } from './rates-store.ts';
import { type SessionRow, sessionPastDay, unclosedSession } from './sessions-store.ts';
import { activeBranches, billingValues, enabledByBranch } from './settings-store.ts';

export interface BranchPlace {
  id: string;
  timeZone: string;
}

/** The drawers of `branchIds` whose difference waits for a decision, the oldest count first. */
export async function awaitingSessions(
  tx: Tx,
  branchIds: readonly string[],
): Promise<SessionRow[]> {
  if (branchIds.length === 0) return [];
  return tx
    .select()
    .from(cashSession)
    .where(
      and(
        eq(cashSession.state, 'awaiting_approval'),
        inArray(cashSession.branchId, [...branchIds]),
      ),
    )
    .orderBy(asc(cashSession.countedAt), asc(cashSession.id));
}

/** How many of the branch's drawers are open or being counted, those of an earlier day too. */
export const openSessions = (tx: Tx, branchId: string): Promise<number> =>
  tx.$count(
    cashSession,
    and(eq(cashSession.branchId, branchId), inArray(cashSession.state, ['open', 'counting'])),
  );

/** When the member opened the drawer they left open past its day; null without one. */
export async function ownPastDay(
  tx: Tx,
  memberId: string,
  place: BranchPlace,
  clock: Clock,
): Promise<Date | null> {
  const row = await unclosedSession(tx, memberId, place.id);
  return row && sessionPastDay(row, place.timeZone, clock) ? row.openedAt : null;
}

/** Today's invoices not paid in full, drafts too, that the reader sees; null without the right. */
export async function unpaidTodayRows(tx: Tx, who: Who, place: BranchPlace, clock: Clock) {
  const reach = await reachIn(tx, who, place.id);
  if (!reach) return null;
  const { start, end } = dayBounds(todayIn(place.timeZone, clock), place.timeZone);
  const rows = await tx
    .select()
    .from(invoice)
    .where(
      and(
        eq(invoice.branchId, place.id),
        ne(invoice.state, 'voided'),
        ne(invoice.state, 'paid'),
        gte(invoice.createdAt, start),
        lt(invoice.createdAt, end),
      ),
    )
    .orderBy(asc(invoice.createdAt), asc(invoice.id));
  const seen = await visibleCharts(
    tx,
    reach,
    rows.map((r) => r.patientId),
  );
  return rows.filter((r) => seen.has(r.patientId));
}

/**
 * The rates of `places` that are not of today: a currency on the clinic's rate once, with no branch;
 * a branch's own once in its branch.
 */
export async function staleRates(
  tx: Tx,
  tenantId: string,
  places: readonly BranchPlace[],
  clock: Clock,
): Promise<{ currency: Currency; branchId: string | null }[]> {
  if (places.length === 0) return [];
  const values = await billingValues(tx, tenantId);
  const enabled = await enabledByBranch(
    tx,
    places.map((p) => p.id),
  );
  const found = new Map<string, { currency: Currency; branchId: string | null }>();
  for (const { id, timeZone } of places) {
    const { chosen } = await chosenNow(tx, {
      branchId: id,
      zone: timeZone,
      enabled: enabled.get(id) ?? [],
      values,
      now: clock.now(),
      day: branchDay(timeZone, clock),
    });
    for (const c of chosen) {
      if (c.state === 'fresh') continue;
      const branchId = onOwnRate(c) ? id : null;
      found.set(`${c.currency} ${branchId ?? ''}`, { currency: c.currency, branchId });
    }
  }
  return [...found.values()];
}

/** The currencies some active branch takes that never had a rate of the clinic's. */
export async function currenciesWithoutRate(
  tx: Tx,
  tenantId: string,
  now: Date,
): Promise<Currency[]> {
  const { base } = await billingValues(tx, tenantId);
  const enabled = await enabledByBranch(
    tx,
    (await activeBranches(tx)).map((b) => b.id),
  );
  const rated = await tx
    .selectDistinct({ currency: exchangeRate.currency })
    .from(exchangeRate)
    .where(
      and(
        eq(exchangeRate.baseCurrency, base),
        isNull(exchangeRate.branchId),
        lte(exchangeRate.effectiveAt, now),
      ),
    );
  const done = new Set<Currency>([base, ...rated.map((r) => r.currency)]);
  return [...new Set([...enabled.values()].flat())].filter((c) => !done.has(c)).sort();
}

/** Some active service has a price, of the clinic's or of an active branch. */
export async function hasPricedService(tx: Tx): Promise<boolean> {
  const inBranch = tx
    .select({ id: serviceBranchPrice.serviceId })
    .from(serviceBranchPrice)
    .innerJoin(branch, eq(branch.id, serviceBranchPrice.branchId))
    .where(
      and(
        eq(serviceBranchPrice.serviceId, service.id),
        gt(serviceBranchPrice.priceMinor, 0n),
        isNull(branch.archivedAt),
      ),
    );
  const [row] = await tx
    .select({ id: service.id })
    .from(service)
    .where(and(eq(service.active, true), or(gt(service.priceMinor, 0n), exists(inBranch))))
    .limit(1);
  return row !== undefined;
}
