// Reads of the billing setup (spec A-06 criteria 1–4, 32, 52; slice A-06-02), in the caller's
// clinic transaction: the cascade's billing values, a clinic's active branches with their enabled
// currencies, the expense categories, the setup row (version, first posting, last save) and the
// name of who saved last; the currencies held by cash sessions that are not closed and each
// category's expense count (A-06-05). No name, label or amount leaves through a log or an error.
import type {
  BillingBranchCurrencies,
  BillingCashUnit,
  BillingCurrency,
  BillingExpenseCategory,
  BillingSettings,
} from '@shifa/contracts';
import {
  billingSetup,
  branch,
  cashMovement,
  cashSession,
  cashSessionCurrency,
  currencySetting,
  expenseCategory,
  membership,
  type Tx,
} from '@shifa/db';
import { CURRENCIES, type Currency, NOTES } from '@shifa/money';
import { and, asc, count, eq, isNull, ne, sql } from 'drizzle-orm';
import { BILLING_KEYS, clinicValues } from '../settings/index.ts';
import { isPastBranchDay } from './session-rules.ts';

export const CASH_UNIT_KEYS: Readonly<Record<Currency, string>> = {
  SYP: BILLING_KEYS.cashUnitSyp,
  TRY: BILLING_KEYS.cashUnitTry,
  USD: BILLING_KEYS.cashUnitUsd,
};

const ALL_KEYS = Object.values(BILLING_KEYS);

/** The cascade's billing values of the clinic, typed. */
export interface BillingValues {
  base: Currency;
  sypDisplay: boolean;
  staleHours: number;
  confirmChangePct: string;
  overrideMaxPct: string;
  discountLimitPct: string;
  closeThresholdUnits: number;
  offerDays: number;
  cashUnits: Record<Currency, string>;
}

export async function billingValues(tx: Tx, tenantId: string): Promise<BillingValues> {
  const v = await clinicValues(tx, tenantId, ALL_KEYS);
  const text = (key: string) => String(v.get(key));
  // Once the first posting locked it, the base is the one stored then, whatever the cascade says.
  const [setup] = await tx
    .select({ lockedBase: billingSetup.lockedBase })
    .from(billingSetup)
    .where(eq(billingSetup.tenantId, tenantId));
  return {
    base: setup?.lockedBase ?? (text(BILLING_KEYS.base) as Currency),
    sypDisplay: v.get(BILLING_KEYS.sypDisplay) === true,
    staleHours: v.get(BILLING_KEYS.staleHours) as number,
    confirmChangePct: text(BILLING_KEYS.confirmChangePct),
    overrideMaxPct: text(BILLING_KEYS.overrideMaxPct),
    discountLimitPct: text(BILLING_KEYS.discountLimitPct),
    closeThresholdUnits: v.get(BILLING_KEYS.closeThresholdUnits) as number,
    offerDays: v.get(BILLING_KEYS.offerDays) as number,
    cashUnits: {
      SYP: text(CASH_UNIT_KEYS.SYP),
      TRY: text(CASH_UNIT_KEYS.TRY),
      USD: text(CASH_UNIT_KEYS.USD),
    },
  };
}

export function cashUnitsOf(values: BillingValues): BillingCashUnit[] {
  return CURRENCIES.map((currency) => ({
    currency,
    unit: values.cashUnits[currency],
    notes: [...NOTES[currency]],
  }));
}

/** The clinic's active branches, oldest first: id and time zone. */
export async function activeBranches(tx: Tx): Promise<{ id: string; timeZone: string }[]> {
  return tx
    .select({ id: branch.id, timeZone: branch.timeZone })
    .from(branch)
    .where(isNull(branch.archivedAt))
    .orderBy(asc(branch.createdAt), asc(branch.id));
}

/** The enabled currencies of each of `branchIds` (no row: enabled), in the catalogue's order. */
export async function enabledByBranch(
  tx: Tx,
  branchIds: readonly string[],
): Promise<Map<string, BillingCurrency[]>> {
  const off = await tx
    .select({ branchId: currencySetting.branchId, currency: currencySetting.currency })
    .from(currencySetting)
    .where(eq(currencySetting.enabled, false));
  const out = new Map<string, BillingCurrency[]>();
  for (const id of branchIds) {
    const disabled = new Set(off.filter((r) => r.branchId === id).map((r) => r.currency));
    out.set(
      id,
      CURRENCIES.filter((c) => !disabled.has(c)),
    );
  }
  return out;
}

export async function expenseCategories(tx: Tx): Promise<BillingExpenseCategory[]> {
  const rows = await tx
    .select()
    .from(expenseCategory)
    .orderBy(asc(expenseCategory.position), asc(expenseCategory.createdAt));
  const uses = await expenseUseCounts(tx);
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    archived: r.archivedAt !== null,
    useCount: uses.get(r.id) ?? 0,
  }));
}

/** The active categories in their order, id and label only (a cashier's expense; A-06-12). */
export async function activeExpenseCategories(tx: Tx): Promise<{ id: string; label: string }[]> {
  return tx
    .select({ id: expenseCategory.id, label: expenseCategory.label })
    .from(expenseCategory)
    .where(isNull(expenseCategory.archivedAt))
    .orderBy(asc(expenseCategory.position), asc(expenseCategory.createdAt));
}

export type SetupRow = typeof billingSetup.$inferSelect;

/** The clinic's setup row, created on first need and locked until the transaction ends. */
export async function lockSetup(tx: Tx, tenantId: string): Promise<SetupRow> {
  await tx.insert(billingSetup).values({ tenantId }).onConflictDoNothing();
  const [row] = await tx
    .select()
    .from(billingSetup)
    .where(eq(billingSetup.tenantId, tenantId))
    .for('update');
  if (!row) throw new Error('billing setup row not visible in its own clinic');
  return row;
}

export async function readSetup(tx: Tx, tenantId: string): Promise<SetupRow | null> {
  const [row] = await tx.select().from(billingSetup).where(eq(billingSetup.tenantId, tenantId));
  return row ?? null;
}

/** The member's name as the clinic typed it, for the user who saved; null if not a member. */
export async function nameOfUser(tx: Tx, userId: string | null): Promise<string | null> {
  if (userId === null) return null;
  const [row] = await tx
    .select({ name: membership.displayName })
    .from(membership)
    .where(eq(membership.userId, userId));
  return row?.name ?? null;
}

/** The whole settings view (contract row Read). */
export async function settingsView(tx: Tx, tenantId: string, now: Date): Promise<BillingSettings> {
  const values = await billingValues(tx, tenantId);
  const branches = await activeBranches(tx);
  const enabled = await enabledByBranch(
    tx,
    branches.map((b) => b.id),
  );
  const setup = await readSetup(tx, tenantId);
  const locked = await lockedCurrencies(tx, now);
  const rows: BillingBranchCurrencies[] = branches.map((b) => ({
    branchId: b.id,
    enabled: enabled.get(b.id) ?? [...CURRENCIES],
    // The currencies its cash sessions that are not closed hold (gap 55).
    lockedOn: CURRENCIES.filter((c) => locked.get(b.id)?.has(c)),
  }));
  return {
    branches: rows,
    cashUnits: cashUnitsOf(values),
    rounding: 'nearest_patient_favour',
    base: {
      currency: values.base,
      locked: (setup?.firstPostingAt ?? null) !== null,
      firstPostingAt: setup?.firstPostingAt?.toISOString() ?? null,
    },
    sypDisplay: values.sypDisplay,
    staleHours: values.staleHours,
    confirmChangePct: values.confirmChangePct,
    overrideMaxPct: values.overrideMaxPct,
    discountLimitPct: values.discountLimitPct,
    closeThresholdUnits: values.closeThresholdUnits,
    offerDays: values.offerDays,
    expenseCategories: await expenseCategories(tx),
    updatedAt: setup?.updatedAt?.toISOString() ?? null,
    updatedByName: await nameOfUser(tx, setup?.updatedBy ?? null),
    version: setup?.version ?? 0,
  };
}

/**
 * Currencies held by sessions that are not closed, per branch (gap 55). A session left open past
 * its day («لم يُغلق») takes no movement any more and keeps its own currencies for its count, so
 * it holds none here.
 */
export async function lockedCurrencies(
  tx: Tx,
  now: Date,
): Promise<Map<string, Map<Currency, string[]>>> {
  const rows = await tx
    .select({
      branchId: cashSession.branchId,
      sessionId: cashSession.id,
      state: cashSession.state,
      branchDay: cashSession.branchDay,
      zone: branch.timeZone,
      currency: cashSessionCurrency.currency,
    })
    .from(cashSessionCurrency)
    .innerJoin(
      cashSession,
      and(
        eq(cashSession.tenantId, cashSessionCurrency.tenantId),
        eq(cashSession.id, cashSessionCurrency.sessionId),
      ),
    )
    .innerJoin(branch, eq(branch.id, cashSession.branchId))
    .where(ne(cashSession.state, 'closed'))
    .orderBy(asc(cashSession.openedAt), asc(cashSession.id));
  const out = new Map<string, Map<Currency, string[]>>();
  for (const r of rows) {
    const leftOpen = r.state === 'open' || r.state === 'counting';
    if (leftOpen && isPastBranchDay(r.branchDay, now, r.zone)) continue;
    const byCurrency = out.get(r.branchId) ?? new Map<Currency, string[]>();
    out.set(r.branchId, byCurrency);
    byCurrency.set(r.currency, [...(byCurrency.get(r.currency) ?? []), r.sessionId]);
  }
  return out;
}

/** How many expenses each category holds (gap 58). */
export async function expenseUseCounts(tx: Tx): Promise<Map<string, number>> {
  const rows = await tx
    .select({ id: cashMovement.expenseCategoryId, n: count() })
    .from(cashMovement)
    .where(sql`${cashMovement.expenseCategoryId} is not null`)
    .groupBy(cashMovement.expenseCategoryId);
  return new Map(rows.flatMap((r) => (r.id ? [[r.id, r.n] as const] : [])));
}
