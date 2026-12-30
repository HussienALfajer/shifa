// Billing changes for A-05's "Changes since" (spec A-06 criterion 27; slice A-06-08; backlog
// A-06-04b: invoice writes reach the feed). The change counter names an invoice, a receipt, the
// branch's rates (id: the branch), a service (a price or the service itself) or a cash session;
// each touched entity once, by its first change, as a fresh snapshot shows it:
// * an invoice of the branch for one of today's charts that is still open is an upsert; one that
//   left the open set (paid, voided, moved out of today) is a `delete`;
// * a receipt of the branch for one of today's charts is an upsert (receipts never change);
// * the rates and a service's branch price are upserts (a service no longer active: `delete`);
// * the member's own session is an upsert while it is not closed, a `delete` once closed;
//   another member's session is never named.
// A member without `billing.charge` in the branch gets no billing change (the snapshot's block
// is null for them too).
import type { BranchService, OfflineBillingChange } from '@shifa/contracts';
import { invoice, receipt, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { memberOfUser } from '../scheduling/index.ts';
import type { Who } from './invoice-access.ts';
import { invoiceForDevice, moneyOf } from './invoices-store.ts';
import { chargesIn, OPEN_STATES, offlineRates, offlineSession } from './offline-snapshot.ts';
import { receiptView } from './receipts-store.ts';
import { branchServices } from './services-store.ts';
import { findSession, zoneOf } from './sessions-store.ts';

/** A billing row of the change counter. */
export interface BillingChangeRow {
  entity: 'invoice' | 'receipt' | 'rate' | 'service' | 'session';
  entityId: string;
}

const BILLING = new Set<string>(['invoice', 'receipt', 'rate', 'service', 'session']);

/** Whether a change counter row names a billing entity. */
export function isBillingChange<T extends { entity: string }>(row: T): row is T & BillingChangeRow {
  return BILLING.has(row.entity);
}

export interface BillingChangesInput {
  branchId: string;
  /** Today's charts a fresh snapshot holds. */
  patientIds: ReadonlySet<string>;
}

/** The billing entities the rows touch, in the order of their first change. */
export async function offlineBillingChanges(
  tx: Tx,
  who: Who,
  rows: readonly BillingChangeRow[],
  input: BillingChangesInput,
  clock: Clock,
): Promise<OfflineBillingChange[]> {
  const { branchId, patientIds } = input;
  if (rows.length === 0 || !chargesIn(who, branchId)) return [];
  const order: BillingChangeRow[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const key = `${r.entity}:${r.entityId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    order.push(r);
  }
  const ids = (entity: BillingChangeRow['entity']) =>
    order.filter((r) => r.entity === entity).map((r) => r.entityId);
  const invoices = new Map(
    (ids('invoice').length
      ? await tx
          .select()
          .from(invoice)
          .where(inArray(invoice.id, ids('invoice')))
      : []
    ).map((r) => [r.id, r]),
  );
  const receipts = new Map(
    (ids('receipt').length
      ? await tx
          .select()
          .from(receipt)
          .where(inArray(receipt.id, ids('receipt')))
      : []
    ).map((r) => [r.id, r]),
  );
  const m = await moneyOf(tx, who.scope.tenantId, branchId, clock);
  const services = ids('service').length
    ? new Map((await branchServices(tx, branchId)).map((s) => [s.id, s]))
    : new Map<string, BranchService>();
  const me = await memberOfUser(tx, who.scope.userId);
  const out: OfflineBillingChange[] = [];
  for (const r of order) {
    const id = r.entityId;
    if (r.entity === 'invoice') {
      const row = invoices.get(id);
      if (row?.branchId !== branchId) continue;
      const kept =
        patientIds.has(row.patientId) && (OPEN_STATES as readonly string[]).includes(row.state);
      out.push(
        kept
          ? { entity: 'invoice', id, op: 'upsert', data: await invoiceForDevice(tx, row, m) }
          : { entity: 'invoice', id, op: 'delete', data: null },
      );
    } else if (r.entity === 'receipt') {
      const row = receipts.get(id);
      if (row?.branchId !== branchId || !patientIds.has(row.patientId)) continue;
      out.push({ entity: 'receipt', id, op: 'upsert', data: await receiptView(tx, row) });
    } else if (r.entity === 'rate') {
      if (id !== branchId) continue;
      out.push({
        entity: 'rate',
        id,
        op: 'upsert',
        data: await offlineRates(tx, who.scope.tenantId, branchId, m.zone, clock),
      });
    } else if (r.entity === 'service') {
      const data = services.get(id);
      out.push(
        data
          ? { entity: 'service', id, op: 'upsert', data }
          : { entity: 'service', id, op: 'delete', data: null },
      );
    } else {
      const row = await findSession(tx, id);
      if (row?.memberId !== me || row.branchId !== branchId) continue;
      const zone = await zoneOf(tx, branchId);
      out.push(
        row.state === 'closed'
          ? { entity: 'session', id, op: 'delete', data: null }
          : {
              entity: 'session',
              id,
              op: 'upsert',
              data: await offlineSession(tx, row, zone, clock),
            },
      );
    }
  }
  return out;
}
