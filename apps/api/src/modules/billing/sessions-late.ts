// Late cash (A-06-08, OD-208): what the offline sync wrote on a session after its count. It stays
// outside that count and is inside a later one (sessions-store.ts `inCount`, audit BIL-9). The
// session always says how much came late, and accounts see it on the day it arrived as well as on
// the session's own day (security review of the offline fixes, S2, S3).
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import { cashMovement, cashSession, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, eq, gt, gte, inArray, lt, sql, sum } from 'drizzle-orm';

/** Cash taken (net of the change given) and cash given back, both positive minor units. */
export interface LateCash {
  taken: bigint;
  given: bigint;
}

/** A session's late cash of one currency: outside its count, and inside it (counted again). */
export interface SessionLate {
  after?: LateCash;
  counted?: LateCash;
}

/** The late rows outside the count: those written after it (joined to the session). */
export const afterCount = () =>
  and(eq(cashMovement.late, true), gt(cashMovement.createdAt, cashSession.countedAt));

/** Each session's late cash per currency, out of its count and in it; no entry without any. */
export async function lateOf(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, Map<Currency, SessionLate>>> {
  const out = new Map<string, Map<Currency, SessionLate>>();
  if (ids.length === 0) return out;
  // Sent back to the count there is no time yet: the live expected amount holds every row.
  const after = sql<boolean>`coalesce(${cashMovement.createdAt} > ${cashSession.countedAt}, false)`;
  const rows = await tx
    .select({
      sessionId: cashMovement.sessionId,
      currency: cashMovement.currency,
      kind: cashMovement.kind,
      after,
      total: sum(cashMovement.amountMinor),
    })
    .from(cashMovement)
    .innerJoin(cashSession, eq(cashSession.id, cashMovement.sessionId))
    .where(
      and(
        inArray(cashMovement.sessionId, [...ids]),
        eq(cashMovement.late, true),
        eq(cashMovement.nonCash, false),
      ),
    )
    .groupBy(cashMovement.sessionId, cashMovement.currency, cashMovement.kind, after);
  for (const r of rows) {
    const session = out.get(r.sessionId) ?? new Map<Currency, SessionLate>();
    out.set(r.sessionId, session);
    const both = session.get(r.currency) ?? {};
    session.set(r.currency, both);
    const part = r.after ? 'after' : 'counted';
    const late = both[part] ?? { taken: 0n, given: 0n };
    both[part] = late;
    const total = BigInt(r.total ?? '0');
    if (r.kind === 'refund') late.given -= total;
    else late.taken += total;
  }
  return out;
}

/** How long after a count the sync can still reach a session (payments-offline.ts `heldSession`). */
const REACH_MS =
  OFFLINE_COMMAND_RULES.maxAgeDays * 86_400_000 +
  OFFLINE_COMMAND_RULES.queueMaxAgeHours * 3_600_000;

/** The branch's sessions that late cash reached between `start` and `end`, outside their count. */
export async function sessionsReached(
  tx: Tx,
  branchId: string,
  between: { start: Date; end: Date },
): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ id: cashMovement.sessionId })
    .from(cashMovement)
    .innerJoin(cashSession, eq(cashSession.id, cashMovement.sessionId))
    .where(
      and(
        eq(cashSession.branchId, branchId),
        // The index on the count's time: a branch's older sessions are never read.
        gte(cashSession.countedAt, new Date(between.start.getTime() - REACH_MS)),
        afterCount(),
        arrivedIn(between),
      ),
    );
  return rows.map((r) => r.id);
}

const arrivedIn = ({ start, end }: { start: Date; end: Date }) =>
  and(gte(cashMovement.createdAt, start), lt(cashMovement.createdAt, end));

/** Σ of the sessions' late cash outside their count, signed, per currency (arrived `between`). */
export async function lateOutside(
  tx: Tx,
  ids: readonly string[],
  between?: { start: Date; end: Date },
): Promise<Map<Currency, bigint>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ currency: cashMovement.currency, total: sum(cashMovement.amountMinor) })
    .from(cashMovement)
    .innerJoin(cashSession, eq(cashSession.id, cashMovement.sessionId))
    .where(
      and(
        inArray(cashMovement.sessionId, [...ids]),
        afterCount(),
        between ? arrivedIn(between) : undefined,
      ),
    )
    .groupBy(cashMovement.currency);
  return new Map(rows.map((r) => [r.currency, BigInt(r.total ?? '0')]));
}
