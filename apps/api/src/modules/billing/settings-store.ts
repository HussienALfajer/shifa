// Reads of the billing setup (spec A-06 criteria 1–4, 32, 52; slice A-06-02), in the caller's
// clinic transaction: the cascade's billing values, a clinic's active branches with their enabled
// currencies, the expense categories, the setup row (version, first posting, last save) and the
// name of who saved last. No name, label or amount leaves through a log or an error.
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
  currencySetting,
  expenseCategory,
  membership,
  type Tx,
} from '@shifa/db';
import { CURRENCIES, type Currency, NOTES } from '@shifa/money';
import { asc, eq, isNull } from 'drizzle-orm';
import { BILLING_KEYS, clinicValues } from '../settings/index.ts';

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
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    archived: r.archivedAt !== null,
    // A-06-05 counts the expenses filed under each category.
    useCount: 0,
  }));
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
export async function settingsView(tx: Tx, tenantId: string): Promise<BillingSettings> {
  const values = await billingValues(tx, tenantId);
  const branches = await activeBranches(tx);
  const enabled = await enabledByBranch(
    tx,
    branches.map((b) => b.id),
  );
  const setup = await readSetup(tx, tenantId);
  const rows: BillingBranchCurrencies[] = branches.map((b) => ({
    branchId: b.id,
    enabled: enabled.get(b.id) ?? [...CURRENCIES],
    // A-06-05: the currencies its open cash sessions hold.
    lockedOn: [],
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
    expenseCategories: await expenseCategories(tx),
    updatedAt: setup?.updatedAt?.toISOString() ?? null,
    updatedByName: await nameOfUser(tx, setup?.updatedBy ?? null),
    version: setup?.version ?? 0,
  };
}
