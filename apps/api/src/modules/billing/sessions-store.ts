// Reads of cash sessions (slice A-06-05), in the caller's clinic transaction: the rows, each
// currency's facts (float, movement sums and counts, the count), the expected balance, and the
// `Session` and `SessionMovement` views. A view is `full` (an approver in the session's branch, or
// the own cashier once the count is saved) or `blind` (the own cashier before the count: no
// expected balance, no difference, and counts instead of the amounts of sales and refunds;
// gap 30, OD-197). The state «لم يُغلق» is derived from the branch's zone, never stored.
// `expectedCash` and `sessionPastDay` are exported for A-06-06 (`drawerShort[]`,
// `session_past_day`).
import type {
  Money,
  Session,
  SessionCurrency,
  SessionMovement,
  SessionState,
} from '@shifa/contracts';
import {
  branch,
  type CashMovementKindName,
  cashMovement,
  cashSession,
  cashSessionCurrency,
  membership,
  receipt,
  type Tx,
} from '@shifa/db';
import { CURRENCIES, type Currency } from '@shifa/money';
import { and, asc, count, desc, eq, inArray, isNull, lte, ne, or, sum } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { photosOf } from './expense-photos.ts';
import { receiptNumber } from './receipts-store.ts';
import { expectedOf, isPastBranchDay } from './session-rules.ts';
import { type LateCash, lateOf, type SessionLate } from './sessions-late.ts';

export type SessionRow = typeof cashSession.$inferSelect;
export type CurrencyRow = typeof cashSessionCurrency.$inferSelect;
export type ViewMode = 'full' | 'blind';

export const money = (currency: Currency, minor: bigint): Money => ({
  currency,
  minor: minor.toString(),
});

export async function findSession(tx: Tx, id: string): Promise<SessionRow | null> {
  const [row] = await tx.select().from(cashSession).where(eq(cashSession.id, id));
  return row ?? null;
}

/** The session, locked until the transaction ends (its writes run one at a time). */
export async function lockSession(tx: Tx, id: string): Promise<SessionRow | null> {
  const [row] = await tx.select().from(cashSession).where(eq(cashSession.id, id)).for('update');
  return row ?? null;
}

/** The member's session in the branch that is not closed (at most one: a unique index). */
export async function unclosedSession(
  tx: Tx,
  memberId: string,
  branchId: string,
): Promise<SessionRow | null> {
  const [row] = await tx
    .select()
    .from(cashSession)
    .where(
      and(
        eq(cashSession.memberId, memberId),
        eq(cashSession.branchId, branchId),
        ne(cashSession.state, 'closed'),
      ),
    );
  return row ?? null;
}

/** The member's latest closed session in the branch. */
export async function lastClosed(
  tx: Tx,
  memberId: string,
  branchId: string,
): Promise<SessionRow | null> {
  const [row] = await tx
    .select()
    .from(cashSession)
    .where(
      and(
        eq(cashSession.memberId, memberId),
        eq(cashSession.branchId, branchId),
        eq(cashSession.state, 'closed'),
      ),
    )
    .orderBy(desc(cashSession.closedAt), desc(cashSession.id))
    .limit(1);
  return row ?? null;
}

/** The branch's zone (an archived branch too: its sessions stay readable). */
export async function zoneOf(tx: Tx, branchId: string): Promise<string> {
  const [row] = await tx
    .select({ zone: branch.timeZone })
    .from(branch)
    .where(eq(branch.id, branchId));
  return row?.zone ?? 'Asia/Damascus';
}

/** Open or counting on an earlier branch day (gap 41). */
export function sessionPastDay(row: SessionRow, zone: string, clock: Clock): boolean {
  return (
    (row.state === 'open' || row.state === 'counting') &&
    isPastBranchDay(row.branchDay, clock.now(), zone)
  );
}

export function stateOf(row: SessionRow, zone: string, clock: Clock): SessionState {
  return sessionPastDay(row, zone, clock) ? 'not_closed' : row.state;
}

/** Sums of one currency's movements: amounts taken out are positive, adjustments signed. */
interface Totals {
  sales: bigint;
  refunds: bigint;
  saleCount: number;
  refundCount: number;
  expenses: bigint;
  safeDeposits: bigint;
  floatAdjustments: bigint;
  /** Paid to doctors, net of what a reversal gave back (A-12-03). */
  doctorPayouts: bigint;
  /** Every cash movement, signed (what the drawer moved). */
  cash: bigint;
}

const zero = (): Totals => ({
  sales: 0n,
  refunds: 0n,
  saleCount: 0,
  refundCount: 0,
  expenses: 0n,
  safeDeposits: 0n,
  floatAdjustments: 0n,
  doctorPayouts: 0n,
  cash: 0n,
});

export interface SessionFacts {
  currencies: CurrencyRow[];
  totals: Map<Currency, Totals>;
  receiptCount: number;
  /** Σ of the receipts' rounding lines in the base currency, signed (A-06-06). */
  rounding: bigint;
  /** Non-cash lines (SYP), signed. */
  nonCash: bigint;
}

/**
 * The rows a session's figures hold (joined to it): a late one (A-06-08, OD-208) stays outside the
 * count it came after, where the day shows it apart, and is inside once the session is counted
 * again: its cash was in the drawer (audit BIL-9).
 */
const inCount = (rows: typeof cashMovement | typeof receipt) =>
  or(
    eq(rows.late, false),
    isNull(cashSession.countedAt),
    lte(rows.createdAt, cashSession.countedAt),
  );

/** Each session's currencies and movement sums. */
export async function factsOf(tx: Tx, ids: readonly string[]): Promise<Map<string, SessionFacts>> {
  const out = new Map<string, SessionFacts>();
  if (ids.length === 0) return out;
  for (const id of ids) {
    out.set(id, { currencies: [], totals: new Map(), receiptCount: 0, rounding: 0n, nonCash: 0n });
  }
  const currencies = await tx
    .select()
    .from(cashSessionCurrency)
    .where(inArray(cashSessionCurrency.sessionId, [...ids]));
  for (const c of currencies) out.get(c.sessionId)?.currencies.push(c);
  for (const f of out.values()) {
    f.currencies.sort((a, b) => CURRENCIES.indexOf(a.currency) - CURRENCIES.indexOf(b.currency));
  }
  const sums = await tx
    .select({
      sessionId: cashMovement.sessionId,
      currency: cashMovement.currency,
      kind: cashMovement.kind,
      nonCash: cashMovement.nonCash,
      total: sum(cashMovement.amountMinor),
      n: count(),
    })
    .from(cashMovement)
    .innerJoin(cashSession, eq(cashSession.id, cashMovement.sessionId))
    .where(and(inArray(cashMovement.sessionId, [...ids]), inCount(cashMovement)))
    .groupBy(
      cashMovement.sessionId,
      cashMovement.currency,
      cashMovement.kind,
      cashMovement.nonCash,
    );
  for (const r of sums) {
    const facts = out.get(r.sessionId);
    if (!facts) continue;
    const t = facts.totals.get(r.currency) ?? zero();
    facts.totals.set(r.currency, t);
    add(t, facts, r.kind, r.nonCash, BigInt(r.total ?? '0'), r.n);
  }
  const receipts = await tx
    .select({
      sessionId: receipt.sessionId,
      n: count(),
      rounding: sum(receipt.roundingBaseMinor),
    })
    .from(receipt)
    .innerJoin(cashSession, eq(cashSession.id, receipt.sessionId))
    .where(and(inArray(receipt.sessionId, [...ids]), inCount(receipt)))
    .groupBy(receipt.sessionId);
  for (const r of receipts) {
    if (r.sessionId === null) continue;
    const facts = out.get(r.sessionId);
    if (!facts) continue;
    facts.receiptCount = r.n;
    facts.rounding = BigInt(r.rounding ?? '0');
  }
  return out;
}

function add(
  t: Totals,
  facts: SessionFacts,
  kind: CashMovementKindName,
  nonCash: boolean,
  total: bigint,
  n: number,
): void {
  if (kind === 'sale') t.saleCount += n;
  if (kind === 'refund') t.refundCount += n;
  if (nonCash) {
    facts.nonCash += total;
    return;
  }
  t.cash += total;
  // Change given back on a receipt (A-06-06) is negative and nets the currency's sales.
  if (kind === 'sale' || kind === 'change') t.sales += total;
  else if (kind === 'refund') t.refunds -= total;
  else if (kind === 'expense') t.expenses -= total;
  else if (kind === 'safe_deposit') t.safeDeposits -= total;
  else if (kind === 'doctor_payout') t.doctorPayouts -= total;
  else t.floatAdjustments += total;
}

/** What the drawer should hold per currency now: the float plus the cash movements. */
export function expectedIn(facts: SessionFacts): Map<Currency, bigint> {
  const out = new Map<Currency, bigint>();
  for (const c of facts.currencies) {
    const t = facts.totals.get(c.currency) ?? zero();
    out.set(c.currency, expectedOf(c.floatMinor, [{ amountMinor: t.cash, nonCash: false }]));
  }
  return out;
}

/** The expected cash of one session per currency (A-06-06: whether the drawer covers change). */
export async function expectedCash(tx: Tx, sessionId: string): Promise<Map<Currency, bigint>> {
  const facts = (await factsOf(tx, [sessionId])).get(sessionId);
  return facts ? expectedIn(facts) : new Map();
}

/** Names of members by membership id, and of users (approvers, authors) by user id. */
async function namesOf(
  tx: Tx,
  memberIds: readonly string[],
  userIds: readonly string[],
): Promise<{ members: Map<string, string>; users: Map<string, string> }> {
  const members = new Map<string, string>();
  const users = new Map<string, string>();
  if (memberIds.length > 0) {
    const rows = await tx
      .select({ id: membership.id, name: membership.displayName })
      .from(membership)
      .where(inArray(membership.id, [...memberIds]));
    for (const r of rows) members.set(r.id, r.name);
  }
  if (userIds.length > 0) {
    const rows = await tx
      .select({ id: membership.userId, name: membership.displayName })
      .from(membership)
      .where(inArray(membership.userId, [...userIds]));
    for (const r of rows) if (r.id !== null) users.set(r.id, r.name);
  }
  return { members, users };
}

export interface ViewContext {
  clock: Clock;
  /** The clinic's base currency (the rounding total's). */
  base: Currency;
  /** The view of each session for the reader. */
  modeOf: (row: SessionRow) => ViewMode;
}

/** The `Session` views of `rows`, in their order. */
export async function sessionViews(
  tx: Tx,
  rows: readonly SessionRow[],
  ctx: ViewContext,
): Promise<Session[]> {
  const facts = await factsOf(
    tx,
    rows.map((r) => r.id),
  );
  const late = await lateOf(
    tx,
    rows.map((r) => r.id),
  );
  const names = await namesOf(
    tx,
    rows.map((r) => r.memberId),
    rows.flatMap((r) => (r.approvedBy ? [r.approvedBy] : [])),
  );
  const zones = new Map<string, string>();
  for (const r of rows) {
    if (!zones.has(r.branchId)) zones.set(r.branchId, await zoneOf(tx, r.branchId));
  }
  return rows.map((row) => {
    const f: SessionFacts = facts.get(row.id) ?? {
      currencies: [],
      totals: new Map<Currency, Totals>(),
      receiptCount: 0,
      rounding: 0n,
      nonCash: 0n,
    };
    const full = ctx.modeOf(row) === 'full';
    const expected = expectedIn(f);
    return {
      id: row.id,
      member: { memberId: row.memberId, name: names.members.get(row.memberId) ?? null },
      branchId: row.branchId,
      deviceLabel: row.deviceLabel,
      openedAt: row.openedAt.toISOString(),
      branchDay: row.branchDay,
      closedAt: row.closedAt?.toISOString() ?? null,
      countedAt: row.countedAt?.toISOString() ?? null,
      state: stateOf(row, zones.get(row.branchId) ?? 'Asia/Damascus', ctx.clock),
      perCurrency: f.currencies.map((c) =>
        currencyView(c, f.totals.get(c.currency) ?? zero(), expected.get(c.currency) ?? 0n, {
          full,
          late: late.get(row.id)?.get(c.currency),
        }),
      ),
      ...(full ? { nonCash: money('SYP', f.nonCash) } : {}),
      roundingTotal: money(ctx.base, f.rounding),
      receiptCount: f.receiptCount,
      approval:
        row.approvedAt && row.approvalNote !== null
          ? {
              byName: (row.approvedBy && names.users.get(row.approvedBy)) ?? null,
              at: row.approvedAt.toISOString(),
              note: row.approvalNote,
            }
          : null,
      remindedAt: row.remindedAt?.toISOString() ?? null,
      version: row.version,
    };
  });
}

function currencyView(
  c: CurrencyRow,
  t: Totals,
  live: bigint,
  { full, late }: { full: boolean; late: SessionLate | undefined },
): SessionCurrency {
  const cur = c.currency;
  const counted = c.countedMinor;
  const lateView = (l: LateCash) => ({ taken: money(cur, l.taken), given: money(cur, l.given) });
  return {
    currency: cur,
    float: money(cur, c.floatMinor),
    ...(full
      ? { sales: money(cur, t.sales), refunds: money(cur, t.refunds) }
      : { saleCount: t.saleCount, refundCount: t.refundCount }),
    expenses: money(cur, t.expenses),
    safeDeposits: money(cur, t.safeDeposits),
    floatAdjustments: money(cur, t.floatAdjustments),
    doctorPayouts: money(cur, t.doctorPayouts),
    ...(full ? { expected: money(cur, c.expectedMinor ?? live) } : {}),
    counted: counted === null ? null : money(cur, counted),
    ...(full && counted !== null
      ? {
          difference: money(cur, c.differenceMinor ?? 0n),
          overThreshold: c.overThreshold ?? false,
        }
      : {}),
    ...(full && late?.after ? { late: lateView(late.after) } : {}),
    ...(full && late?.counted ? { lateCounted: lateView(late.counted) } : {}),
  };
}

/** A session's movements, oldest first; sale and refund amounts left out of a blind view. */
export async function movementViews(
  tx: Tx,
  sessionId: string,
  mode: ViewMode,
): Promise<SessionMovement[]> {
  const found = await tx
    .select({
      row: cashMovement,
      receipt: { number: receipt.number, numberYear: receipt.numberYear },
    })
    .from(cashMovement)
    .leftJoin(
      receipt,
      and(eq(receipt.tenantId, cashMovement.tenantId), eq(receipt.id, cashMovement.receiptId)),
    )
    .where(eq(cashMovement.sessionId, sessionId))
    // In the order written (uuidv7 ids follow the database's time, whatever the clock says).
    .orderBy(asc(cashMovement.id));
  const rows = found.map((f) => f.row);
  const { users } = await namesOf(tx, [], [...new Set(rows.map((r) => r.createdBy))]);
  const expenses = rows.filter((r) => r.kind === 'expense');
  const photos = await photosOf(
    tx,
    expenses.map((r) => r.id),
  );
  return found.map(({ row: r, receipt: of }) =>
    movementView(
      r,
      mode,
      users.get(r.createdBy) ?? null,
      photos.get(r.id) ?? null,
      of && receiptNumber(of),
    ),
  );
}

/** One movement; `ref` is the number of its receipt, null for one that has none. */
export function movementView(
  r: typeof cashMovement.$inferSelect,
  mode: ViewMode,
  byName: string | null,
  photoFileId: string | null,
  ref: string | null = null,
): SessionMovement {
  const hidden = mode === 'blind' && (r.kind === 'sale' || r.kind === 'refund');
  return {
    id: r.id,
    at: r.createdAt.toISOString(),
    kind: r.kind,
    currency: r.currency,
    ...(hidden ? {} : { amount: money(r.currency, r.amountMinor) }),
    nonCash: r.nonCash,
    ref,
    categoryId: r.expenseCategoryId,
    note: r.note,
    byName,
    photo: photoFileId === null ? null : { fileId: photoFileId },
  };
}
