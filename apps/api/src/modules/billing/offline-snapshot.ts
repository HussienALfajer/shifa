// The snapshot's billing block (spec A-06 criterion 27; slice A-06-08; contract row "Keep today's
// billing on the device"), built in the snapshot's transaction for A-05's offline snapshot. Only
// for a member holding `billing.charge` in the branch (null otherwise, and in a support session):
// the branch's rates with the time they were taken, today's active branch prices, the billing
// context, the own session without its expected balance, what its drawer holds (`drawerCash`,
// sent by this route only; gap 30), today's patients' open invoices and credit, and this device's
// next provisional numbers. Taking a snapshot moves the device's `snapshot_at`: rates the device
// sends later are trusted only if current at or after it (`offline-rates.ts`).
import type { OfflineBilling, OfflineSession } from '@shifa/contracts';
import { billingDeviceCounter, invoice, patientCreditEntry, type Tx } from '@shifa/db';
import { CURRENCIES, type Currency } from '@shifa/money';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { contextIn } from './context.service.ts';
import type { Who } from './invoice-access.ts';
import { invoiceView, money, moneyOf } from './invoices-store.ts';
import { branchDay, ratesNow } from './rates-store.ts';
import { branchServices } from './services-store.ts';
import {
  expectedIn,
  factsOf,
  type SessionRow,
  stateOf,
  unclosedSession,
} from './sessions-store.ts';
import { billingValues, enabledByBranch } from './settings-store.ts';

/** The invoice states a device keeps (a draft, issued, partly paid). */
export const OPEN_STATES = ['draft', 'issued', 'partly_paid'] as const;

/** Whether the member may take money offline in `branchId`. */
export function chargesIn(who: Who, branchId: string): boolean {
  return (
    who.principal.support === undefined &&
    who.permissions.holdsIn(who.principal, 'billing.charge', branchId)
  );
}

/** The branch's rates now, as the device keeps them (`syncedAt`: now). */
export async function offlineRates(
  tx: Tx,
  tenantId: string,
  branchId: string,
  zone: string,
  clock: Clock,
): Promise<OfflineBilling['rates']> {
  const values = await billingValues(tx, tenantId);
  const enabled = (await enabledByBranch(tx, [branchId])).get(branchId) ?? [];
  const now = await ratesNow(tx, {
    branchId,
    zone,
    enabled,
    values,
    now: clock.now(),
    day: branchDay(zone, clock),
  });
  return { ...now, syncedAt: clock.now().toISOString() };
}

/** The own session's view for the device (never its expected balance). */
export async function offlineSession(
  tx: Tx,
  row: SessionRow,
  zone: string,
  clock: Clock,
): Promise<OfflineSession> {
  const facts = (await factsOf(tx, [row.id])).get(row.id);
  return {
    id: row.id,
    state: stateOf(row, zone, clock),
    branchId: row.branchId,
    branchDay: row.branchDay,
    openedAt: row.openedAt.toISOString(),
    currencies: (facts?.currencies ?? []).map((c) => c.currency),
  };
}

/** Each chart's credit, base minor units (a chart with none: 0). */
async function creditOf(tx: Tx, patientIds: readonly string[]): Promise<Map<string, bigint>> {
  const out = new Map(patientIds.map((id) => [id, 0n]));
  if (patientIds.length === 0) return out;
  const rows = await tx
    .select({
      patientId: patientCreditEntry.patientId,
      total: sql<string | null>`sum(${patientCreditEntry.amountMinor})`,
    })
    .from(patientCreditEntry)
    .where(inArray(patientCreditEntry.patientId, [...patientIds]))
    .groupBy(patientCreditEntry.patientId);
  for (const r of rows) out.set(r.patientId, BigInt(r.total ?? '0'));
  return out;
}

/**
 * The device's next provisional numbers; marks its snapshot now, with the rate rows it gave (an
 * offline payment may use them, offline-rates.ts). Without a device (a member not on a
 * reception device), numbers start at 1 and nothing is kept.
 */
async function countersOf(
  tx: Tx,
  tenantId: string,
  deviceId: string | null,
  now: Date,
  rates: OfflineBilling['rates'],
  snapshotSessionId: string | null,
): Promise<OfflineBilling['counters']> {
  if (deviceId === null) return { nextInvoice: 1, nextReceipt: 1 };
  // In force now, and later today (a `next` rate the device takes when its time comes).
  const snapshotRateIds = [
    ...rates.rates.flatMap((r) => (r.current ? [r.current.id] : [])),
    ...rates.next.map((r) => r.id),
  ];
  const [row] = await tx
    .insert(billingDeviceCounter)
    .values({
      tenantId,
      deviceId,
      snapshotAt: now,
      snapshotRateIds,
      snapshotSessionId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [billingDeviceCounter.tenantId, billingDeviceCounter.deviceId],
      set: { snapshotAt: now, snapshotRateIds, snapshotSessionId, updatedAt: now },
    })
    .returning();
  return { nextInvoice: row?.nextInvoice ?? 1, nextReceipt: row?.nextReceipt ?? 1 };
}

export interface BillingSnapshotInput {
  branchId: string;
  /** Today's charts the snapshot holds. */
  patientIds: readonly string[];
  deviceId: string | null;
}

/** The billing block, or null when the member may not take money in the branch. */
export async function offlineBilling(
  tx: Tx,
  who: Who,
  input: BillingSnapshotInput,
  clock: Clock,
): Promise<OfflineBilling | null> {
  const { branchId, patientIds } = input;
  if (!chargesIn(who, branchId)) return null;
  const { tenantId, userId } = who.scope;
  const context = await contextIn(tx, tenantId, userId, branchId, clock);
  if (!context) return null;
  const zone = context.timeZone;
  const me = await memberOfUser(tx, userId);
  const own = me === null ? null : await unclosedSession(tx, me, branchId);
  const session = own ? await offlineSession(tx, own, zone, clock) : null;
  const facts = own ? (await factsOf(tx, [own.id])).get(own.id) : undefined;
  const expected = facts ? expectedIn(facts) : new Map<Currency, bigint>();
  const drawerCash = CURRENCIES.filter((c) => session?.currencies.includes(c)).map((c) =>
    money(c, expected.get(c) ?? 0n),
  );
  const m = await moneyOf(tx, tenantId, branchId, clock);
  const open = patientIds.length
    ? await tx
        .select()
        .from(invoice)
        .where(
          and(
            eq(invoice.branchId, branchId),
            inArray(invoice.patientId, [...patientIds]),
            inArray(invoice.state, [...OPEN_STATES]),
          ),
        )
        .orderBy(asc(invoice.createdAt), asc(invoice.id))
    : [];
  const openInvoices = [];
  for (const row of open) openInvoices.push(await invoiceView(tx, row, m));
  const credit = await creditOf(tx, patientIds);
  const rates = await offlineRates(tx, tenantId, branchId, zone, clock);
  return {
    rates,
    services: await branchServices(tx, branchId),
    context,
    session,
    drawerCash,
    openInvoices,
    patientCredit: patientIds.map((patientId) => ({
      patientId,
      credit: money(m.base, credit.get(patientId) ?? 0n),
    })),
    counters: await countersOf(tx, tenantId, input.deviceId, clock.now(), rates, own?.id ?? null),
  };
}
