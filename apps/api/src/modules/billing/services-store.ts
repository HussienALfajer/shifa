// Reads of the price list (slice A-06-04a): services with their branch prices and types as the
// contract's `Service`, a branch's view (`BranchService`, its own price where it has one), the
// price history and the uniqueness lookups. Amounts leave as minor-unit strings, never numbers.
// A clinic's list is small (tens to a few hundred services), so it is read whole and filtered
// and paged here, with names compared as the API folds them (`placeKey()`).
import {
  type BranchService,
  type Money,
  placeKey,
  type Service,
  type ServiceChange,
  ServiceDental,
} from '@shifa/contracts';
import { membership, service, serviceBranchPrice, servicePriceEvent, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { typesOfServices } from '../scheduling/index.ts';
import { usedCounts } from './service-use.ts';
import { activeBranches } from './settings-store.ts';

export type ServiceRow = typeof service.$inferSelect;
export type BranchPriceRow = typeof serviceBranchPrice.$inferSelect;

/** What it treats on the teeth, as it was written (B-02-02); null: no dental treatment. */
export const dentalOf = (row: Pick<ServiceRow, 'dental'>): ServiceDental | null =>
  row.dental === null ? null : ServiceDental.parse(row.dental);

export const money = (currency: Currency, minor: bigint): Money => ({
  currency,
  minor: minor.toString(),
});

const byName = (a: { name: string; id: string }, b: { name: string; id: string }) =>
  a.name.localeCompare(b.name, 'ar') || a.id.localeCompare(b.id);

/** Members' names by user id, as the clinic typed them. */
async function namesOf(tx: Tx, userIds: readonly string[]): Promise<Map<string, string>> {
  if (userIds.length === 0) return new Map();
  const rows = await tx
    .select({ userId: membership.userId, name: membership.displayName })
    .from(membership)
    .where(and(isNotNull(membership.userId), inArray(membership.userId, [...new Set(userIds)])));
  return new Map(rows.flatMap((r) => (r.userId ? [[r.userId, r.name] as const] : [])));
}

export async function serviceRows(tx: Tx): Promise<ServiceRow[]> {
  return (await tx.select().from(service)).sort(
    (a, b) => Number(b.active) - Number(a.active) || byName(a, b),
  );
}

export async function findService(tx: Tx, id: string): Promise<ServiceRow | null> {
  const [row] = await tx.select().from(service).where(eq(service.id, id));
  return row ?? null;
}

export async function branchPricesOf(
  tx: Tx,
  serviceIds: readonly string[],
): Promise<BranchPriceRow[]> {
  if (serviceIds.length === 0) return [];
  return tx
    .select()
    .from(serviceBranchPrice)
    .where(inArray(serviceBranchPrice.serviceId, [...serviceIds]))
    .orderBy(asc(serviceBranchPrice.branchId));
}

/** The contract's `Service` for each row, in their order. */
export async function serviceViews(tx: Tx, rows: readonly ServiceRow[]): Promise<Service[]> {
  const ids = rows.map((r) => r.id);
  const prices = await branchPricesOf(tx, ids);
  const types = await typesOfServices(tx, ids);
  const names = await namesOf(
    tx,
    rows.map((r) => r.updatedBy),
  );
  // An archived branch's price stays stored but is not shown: the form lists active branches.
  const open = new Set((await activeBranches(tx)).map((b) => b.id));
  const used = await usedCounts(tx, ids);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code,
    currency: r.currency,
    price: r.priceMinor === null ? null : money(r.currency, r.priceMinor),
    dental: dentalOf(r),
    branchPrices: prices
      .filter((p) => p.serviceId === r.id && open.has(p.branchId))
      .map((p) => ({ branchId: p.branchId, price: money(p.currency, p.priceMinor) })),
    appointmentTypeIds: types.get(r.id) ?? [],
    active: r.active,
    usedCount: used.get(r.id) ?? 0,
    updatedAt: r.updatedAt.toISOString(),
    updatedByName: names.get(r.updatedBy) ?? null,
    version: r.version,
  }));
}

export async function serviceView(tx: Tx, row: ServiceRow): Promise<Service> {
  const [view] = await serviceViews(tx, [row]);
  if (!view) throw new Error('service view missing');
  return view;
}

/** Whether a service matches the list's text: part of the folded name, or the code's start. */
export function matches(row: ServiceRow, text: string | undefined): boolean {
  const term = text === undefined ? '' : placeKey(text);
  if (text === undefined || term === '') return true;
  const start = text.trim().toLowerCase();
  return placeKey(row.name).includes(term) || (row.code?.toLowerCase().startsWith(start) ?? false);
}

/** The active services as one branch charges them, by name; without those that wait for a price. */
export async function branchServices(tx: Tx, branchId: string): Promise<BranchService[]> {
  const rows = (await tx.select().from(service).where(eq(service.active, true)))
    .flatMap((r) => (r.priceMinor === null ? [] : [{ ...r, priceMinor: r.priceMinor }]))
    .sort(byName);
  const ids = rows.map((r) => r.id);
  const own = new Map(
    (await branchPricesOf(tx, ids))
      .filter((p) => p.branchId === branchId)
      .map((p) => [p.serviceId, p]),
  );
  const types = await typesOfServices(tx, ids);
  return rows.map((r) => {
    const mine = own.get(r.id);
    return {
      id: r.id,
      name: r.name,
      code: r.code,
      currency: r.currency,
      price: money(r.currency, mine ? mine.priceMinor : r.priceMinor),
      priceSource: mine ? 'branch' : 'clinic',
      appointmentTypeIds: types.get(r.id) ?? [],
    };
  });
}

/** A service's changes, newest first (improvement 20). */
export async function historyOf(tx: Tx, serviceId: string): Promise<ServiceChange[]> {
  const rows = await tx
    .select()
    .from(servicePriceEvent)
    .where(eq(servicePriceEvent.serviceId, serviceId))
    .orderBy(desc(servicePriceEvent.createdAt), desc(servicePriceEvent.id));
  const names = await namesOf(
    tx,
    rows.map((r) => r.createdBy),
  );
  const amount = (currency: Currency | null, minor: bigint | null) =>
    currency === null || minor === null ? null : money(currency, minor);
  return rows.map((r) => ({
    at: r.createdAt.toISOString(),
    byName: names.get(r.createdBy) ?? null,
    kind: r.kind,
    branchId: r.branchId,
    from: amount(r.fromCurrency, r.fromMinor),
    to: amount(r.toCurrency, r.toMinor),
  }));
}

/** The active service other than `self` holding the folded name, if any. */
export async function activeByName(
  tx: Tx,
  nameKey: string,
  self: string | null,
): Promise<ServiceRow | null> {
  const rows = await tx
    .select()
    .from(service)
    .where(and(eq(service.nameKey, nameKey), eq(service.active, true)));
  return rows.find((r) => r.id !== self) ?? null;
}

/** The service other than `self` holding the code, whatever its case or state, if any. */
export async function byCode(
  tx: Tx,
  code: string,
  self: string | null,
): Promise<ServiceRow | null> {
  const rows = await tx
    .select()
    .from(service)
    .where(sql`lower(${service.code}) = ${code.toLowerCase()}`);
  return rows.find((r) => r.id !== self) ?? null;
}
