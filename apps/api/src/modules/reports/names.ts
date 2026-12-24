// The clinic's own names in a report's answer (slice A-12-02): members, services, categories,
// numbers of invoices and receipts. They travel in bodies only.
import { cashMovementPhoto, expenseCategory, invoice, receipt, service, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { memberNames, numberText, receiptNumber } from '../billing/index.ts';
import type { Grouping } from './events.ts';
import type { ReportScope } from './report-scope.ts';

const once = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id) => id !== null)),
];

export const branchNames = (s: ReportScope): Map<string, string> =>
  new Map(s.branches.map((b) => [b.id, b.name]));

export async function categoryNames(
  tx: Tx,
  ids: readonly (string | null)[],
): Promise<Map<string, string>> {
  if (once(ids).length === 0) return new Map();
  const rows = await tx
    .select({ id: expenseCategory.id, name: expenseCategory.label })
    .from(expenseCategory)
    .where(inArray(expenseCategory.id, once(ids)));
  return new Map(rows.map((r) => [r.id, r.name]));
}

export async function doctorNames(
  tx: Tx,
  ids: readonly (string | null)[],
): Promise<Map<string, string>> {
  return memberNames(tx, once(ids));
}

/** The names of a report's groups; a day, a source or a currency says it itself. */
export async function groupLabels(
  tx: Tx,
  s: ReportScope,
  by: Grouping,
  keys: readonly string[],
): Promise<Map<string, string>> {
  if (keys.length === 0) return new Map();
  if (by === 'doctor') return doctorNames(tx, keys);
  if (by === 'branch') return branchNames(s);
  if (by === 'category') return categoryNames(tx, keys);
  if (by !== 'service') return new Map();
  const rows = await tx
    .select({ id: service.id, name: service.name })
    .from(service)
    .where(inArray(service.id, [...keys]));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** `2026-000184` of each invoice (none before its number). */
export async function invoiceNumbers(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: invoice.id, number: invoice.number, numberYear: invoice.numberYear })
    .from(invoice)
    .where(inArray(invoice.id, once(ids)));
  return new Map(rows.map((r) => [r.id, numberText(r) ?? '']));
}

export async function receiptNumbers(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: receipt.id, number: receipt.number, numberYear: receipt.numberYear })
    .from(receipt)
    .where(inArray(receipt.id, once(ids)));
  return new Map(rows.map((r) => [r.id, receiptNumber(r) ?? '']));
}

/** Which of these expenses have a photo of their paper. */
export async function withPhotos(tx: Tx, movementIds: readonly string[]): Promise<Set<string>> {
  if (movementIds.length === 0) return new Set();
  const rows = await tx
    .select({ id: cashMovementPhoto.movementId })
    .from(cashMovementPhoto)
    .where(inArray(cashMovementPhoto.movementId, [...movementIds]));
  return new Set(rows.map((r) => r.id));
}
