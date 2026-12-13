// The patient's credit (spec A-06 criterion 18; A-06-01 gaps 16, 17, 23, 27; OD-206; slice
// A-06-07): an append-only ledger in the clinic's base currency (`patient_credit_entry`). The
// balance is the sum of a chart's rows; a merge moves it to the kept chart (merge step), so the
// balance is always the kept chart's own rows. A write that spends credit first takes a
// per-chart transaction lock (rows of an append-only table cannot be locked FOR UPDATE), so two
// writers never spend the same credit; the database trigger takes the same lock before it refuses
// a balance below zero, so a writer that forgets the lock still cannot overspend.

import type { Money } from '@shifa/contracts';
import { type CreditSource, patientCreditEntry, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, inArray, lte, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';

/** Holds chart `patientId`'s credit until the transaction ends. */
export async function lockCredit(tx: Tx, tenantId: string, patientId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${tenantId}), hashtext(${`credit:${patientId}`}))`,
  );
}

/** Σ of the charts' credit rows, base minor units. */
export async function creditBalance(tx: Tx, patientIds: readonly string[]): Promise<bigint> {
  if (patientIds.length === 0) return 0n;
  const [row] = await tx
    .select({ total: sql<string | null>`sum(${patientCreditEntry.amountMinor})` })
    .from(patientCreditEntry)
    .where(inArray(patientCreditEntry.patientId, [...patientIds]));
  return BigInt(row?.total ?? '0');
}

/** The charts' credit rows, oldest first. */
export function creditRows(tx: Tx, patientIds: readonly string[]) {
  return tx
    .select()
    .from(patientCreditEntry)
    .where(inArray(patientCreditEntry.patientId, [...patientIds]))
    .orderBy(asc(patientCreditEntry.createdAt), asc(patientCreditEntry.id));
}

export type CreditRow = typeof patientCreditEntry.$inferSelect;

/**
 * When the credit held now was first taken: the time of the first row after the last time the
 * balance stood at zero, or null when there is none.
 */
export function creditSince(rows: readonly CreditRow[]): Date | null {
  let total = 0n;
  let since: Date | null = null;
  for (const r of rows) {
    if (total === 0n && r.amountMinor > 0n) since = r.createdAt;
    total += r.amountMinor;
    if (total === 0n) since = null;
  }
  return total > 0n ? since : null;
}

export interface CreditEntry {
  patientId: string;
  branchId: string;
  source: CreditSource;
  /** Signed: + gained, − spent. */
  amount: bigint;
  base: Currency;
  receiptId: string | null;
  invoiceId: string | null;
  from?: { currency: Currency; minor: bigint; rate: string | null } | null;
  at: Date;
}

export async function writeCredit(tx: Tx, scope: RequestScope, e: CreditEntry): Promise<void> {
  await tx.insert(patientCreditEntry).values({
    tenantId: scope.tenantId,
    patientId: e.patientId,
    branchId: e.branchId,
    source: e.source,
    amountMinor: e.amount,
    baseCurrency: e.base,
    receiptId: e.receiptId,
    invoiceId: e.invoiceId,
    sourceCurrency: e.from?.currency ?? null,
    sourceMinor: e.from?.minor ?? null,
    rate: e.from?.rate ?? null,
    createdBy: scope.userId,
    createdAt: e.at,
  });
}

/**
 * The chart's credit just after receipt `row` (the receipt print, criterion 47): the rows written
 * up to its time; null when none is held.
 */
export async function creditAsOf(
  tx: Tx,
  row: { patientId: string; createdAt: Date; baseCurrency: Currency },
): Promise<Money | null> {
  const [sum] = await tx
    .select({ total: sql<string | null>`sum(${patientCreditEntry.amountMinor})` })
    .from(patientCreditEntry)
    .where(
      and(
        inArray(patientCreditEntry.patientId, [row.patientId]),
        lte(patientCreditEntry.createdAt, row.createdAt),
      ),
    );
  const total = BigInt(sum?.total ?? '0');
  return total > 0n ? { currency: row.baseCurrency, minor: total.toString() } : null;
}
