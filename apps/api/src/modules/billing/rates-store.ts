// Reads and writes of exchange rates (spec A-06 criteria 5–8, 34, 50; slice A-06-03) in the
// caller's clinic transaction. Only rates against the base in force are read (gap 57). The rate in
// force needs today's rows of a branch and its clinic, and the latest row of each scope before the
// branch day (a rate kept beside «لا سعر اليوم»), so a long history is never read whole. Rows come
// in entry order (`id`, a uuidv7). No rate value, note or reason leaves through a log or an error.
import type { BillingRate, RatesNow } from '@shifa/contracts';
import { exchangeRate, membership, type Tx } from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { and, count, desc, eq, gte, inArray, isNull, lt, lte, or } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { dayBounds, todayIn } from '../scheduling/index.ts';
import { chooseRate, type RateRow } from './rate-rules.ts';
import type { BillingValues } from './settings-store.ts';

export type RateRecord = typeof exchangeRate.$inferSelect;
export type StoredRate = RateRow & { record: RateRecord };

/** A NUMERIC as the wire carries it: without trailing zeros ("145.50" → "145.5"). */
const canonical = (value: string | null): string | null =>
  value === null ? null : dec(value).toString();

function toRow(record: RateRecord): StoredRate {
  return {
    id: record.id,
    currency: record.currency,
    branchId: record.branchId,
    receive: canonical(record.receive),
    give: canonical(record.give),
    effectiveAt: record.effectiveAt,
    createdAt: record.createdAt,
    endsBranchOverride: record.endsBranchOverride,
    record,
  };
}

/** The names of `userIds` as the clinic typed them. */
async function namesOf(tx: Tx, userIds: readonly string[]): Promise<Map<string, string>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ userId: membership.userId, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.userId, ids));
  return new Map(rows.flatMap((r) => (r.userId === null ? [] : [[r.userId, r.name] as const])));
}

/** The wire shape of each of `rows`, in their order. */
export async function toWire(tx: Tx, rows: readonly StoredRate[]): Promise<BillingRate[]> {
  const names = await namesOf(
    tx,
    rows.map((r) => r.record.createdBy),
  );
  return rows.map(({ record, receive, give }) => ({
    id: record.id,
    currency: record.currency,
    base: record.baseCurrency,
    receive,
    give,
    effectiveAt: record.effectiveAt.toISOString(),
    scope: record.branchId === null ? 'clinic' : 'branch',
    branchId: record.branchId,
    authorName: names.get(record.createdBy) ?? null,
    source: 'manual',
    note: record.note,
    reason: record.reason,
    changePct: record.changePct === null ? null : dec(record.changePct).toFixed(2),
    endsBranchOverride: record.endsBranchOverride,
    enteredAt: record.createdAt.toISOString(),
  }));
}

/** Rows of `branchId` and its clinic that may decide the rate in force from `dayStart` on. */
export async function rowsForBranch(
  tx: Tx,
  base: Currency,
  branchId: string,
  dayStart: Date,
): Promise<StoredRate[]> {
  const scope = and(
    eq(exchangeRate.baseCurrency, base),
    or(isNull(exchangeRate.branchId), eq(exchangeRate.branchId, branchId)),
  );
  const today = await tx
    .select()
    .from(exchangeRate)
    .where(and(scope, gte(exchangeRate.effectiveAt, dayStart)));
  const before = await tx
    .selectDistinctOn([exchangeRate.currency, exchangeRate.branchId])
    .from(exchangeRate)
    .where(and(scope, lt(exchangeRate.effectiveAt, dayStart)))
    .orderBy(
      exchangeRate.currency,
      exchangeRate.branchId,
      desc(exchangeRate.effectiveAt),
      desc(exchangeRate.id),
    );
  return [...before, ...today].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map(toRow);
}

/** The latest row of one scope and currency by effective time and entry; `rates` only skips ends. */
export async function latestInScope(
  tx: Tx,
  where: { base: Currency; currency: Currency; branchId: string | null; at?: Date },
  rates = false,
): Promise<StoredRate | null> {
  const [row] = await tx
    .select()
    .from(exchangeRate)
    .where(
      and(
        eq(exchangeRate.baseCurrency, where.base),
        eq(exchangeRate.currency, where.currency),
        where.branchId === null
          ? isNull(exchangeRate.branchId)
          : eq(exchangeRate.branchId, where.branchId),
        where.at ? lte(exchangeRate.effectiveAt, where.at) : undefined,
        rates ? eq(exchangeRate.endsBranchOverride, false) : undefined,
      ),
    )
    .orderBy(desc(exchangeRate.effectiveAt), desc(exchangeRate.id))
    .limit(1);
  return row ? toRow(row) : null;
}

/** One page of a scope's history, newest first, and how many rows the scope holds. */
export async function historyPage(
  tx: Tx,
  where: { base: Currency; currency: Currency; branchId: string | null },
  page: { offset: number; limit: number },
): Promise<{ rows: StoredRate[]; total: number }> {
  const filter = and(
    eq(exchangeRate.baseCurrency, where.base),
    eq(exchangeRate.currency, where.currency),
    where.branchId === null
      ? isNull(exchangeRate.branchId)
      : eq(exchangeRate.branchId, where.branchId),
  );
  const rows = await tx
    .select()
    .from(exchangeRate)
    .where(filter)
    .orderBy(desc(exchangeRate.effectiveAt), desc(exchangeRate.id))
    .offset(page.offset)
    .limit(page.limit);
  const [total] = await tx.select({ n: count() }).from(exchangeRate).where(filter);
  return { rows: rows.map(toRow), total: total?.n ?? 0 };
}

/** The branch day of `zone` at the clock's now. */
export function branchDay(zone: string, clock: Clock): { start: Date; end: Date } {
  return dayBounds(todayIn(zone, clock), zone);
}

export interface NowInput {
  branchId: string;
  zone: string;
  enabled: readonly Currency[];
  values: BillingValues;
  now: Date;
  day: { start: Date; end: Date };
}

/** The rate each enabled currency of the branch stands on now, and the rows it was chosen from. */
export async function chosenNow(tx: Tx, input: NowInput) {
  const { values, now } = input;
  const rows = await rowsForBranch(tx, values.base, input.branchId, input.day.start);
  const currencies = input.enabled.filter((c) => c !== values.base);
  const chosen = currencies.map((currency) => ({
    currency,
    ...chooseRate(rows, {
      currency,
      branchId: input.branchId,
      now,
      dayStart: input.day.start,
      staleHours: values.staleHours,
    }),
  }));
  return { rows, currencies, chosen };
}

type ChosenNow = Awaited<ReturnType<typeof chosenNow>>['chosen'][number];

/** The branch's own rate is what is in force, or was before today. */
export const onOwnRate = (c: ChosenNow): boolean =>
  [c.current, c.lastRateBeforeToday].some((r) => r !== null && r.branchId !== null);

/** `RatesNow` of one branch (contract row «أسعار اليوم»). */
export async function ratesNow(tx: Tx, input: NowInput): Promise<RatesNow> {
  const { values, now } = input;
  const { rows, currencies, chosen } = await chosenNow(tx, input);
  const used = chosen.flatMap((c) =>
    [c.current, c.clinicRate, c.lastRateBeforeToday].filter((r) => r !== null),
  );
  // A currency whose branch rate is in force takes no later clinic rate in this branch.
  const ownRate = new Set(chosen.filter(onOwnRate).map((c) => c.currency));
  const next = rows
    .filter(
      (r) =>
        currencies.includes(r.currency) &&
        !(r.branchId === null && ownRate.has(r.currency)) &&
        !r.endsBranchOverride &&
        r.effectiveAt > now &&
        r.effectiveAt < input.day.end &&
        (r.branchId === null || r.branchId === input.branchId),
    )
    .sort((a, b) => a.effectiveAt.getTime() - b.effectiveAt.getTime() || (a.id < b.id ? -1 : 1));
  const wire = new Map((await toWire(tx, [...used, ...next])).map((r) => [r.id, r]));
  const of = (row: StoredRate | null) => (row === null ? null : (wire.get(row.id) ?? null));
  return {
    branchId: input.branchId,
    base: values.base,
    enabled: [...input.enabled],
    rates: chosen.map((c) => ({
      currency: c.currency,
      state: c.state,
      current: of(c.current),
      clinicRate: of(c.clinicRate),
      lastRateBeforeToday: of(c.lastRateBeforeToday),
    })),
    next: next.flatMap((r) => {
      const w = of(r);
      return w ? [w] : [];
    }),
    staleHours: values.staleHours,
    serverTime: now.toISOString(),
  };
}
