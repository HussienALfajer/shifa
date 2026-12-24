// The names in a report's answer (slice A-12-02): members, services, categories, patients, numbers
// of invoices and receipts. They travel in bodies only.
import { cashMovementPhoto, expenseCategory, invoice, receipt, service, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { clinicRoles } from '../appointments/index.ts';
import { memberNames, numberText, receiptNumber } from '../billing/index.ts';
import { bookedCharts, chartVisibility } from '../patients/index.ts';
import type { Grouping } from './events.ts';
import type { ReportScope, Who } from './report-scope.ts';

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

/**
 * The patients' names as the reader may see them, and those they may see: with "my patients only" a
 * hidden chart has no name here (as in the calendar) and its phone is not asked for.
 */
export async function patientNames(
  tx: Tx,
  who: Who,
  ids: readonly (string | null)[],
): Promise<{ names: Map<string, string>; seen: ReadonlySet<string> }> {
  const charts = await chartVisibility(tx, who.scope, clinicRoles(who.principal));
  const seen = charts.limited ? await charts.visible(once(ids)) : new Set(once(ids));
  const found = await bookedCharts(tx, [...seen]);
  return { names: new Map([...found].map(([id, c]) => [id, c.displayName])), seen };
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
