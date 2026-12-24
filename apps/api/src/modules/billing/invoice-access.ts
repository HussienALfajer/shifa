// Who may see and change invoices (spec A-06 Permissions; slice A-06-04b): `billing.view` in the
// invoice's branch to read it, `billing.charge` there to change it. A member whose roles granting
// `billing.view` in the branch are only the doctor's reads and charges their own patients only:
// charts whose treating doctors list them (A-03's "my patients"), whatever "my patients only" is
// set to. Anything a member may not see answers 404, as if it did not exist.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { chartsTreatedBy } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { deviceLabelOf } from './sessions-writes.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** A member's reach over a branch's invoices. */
export interface Reach {
  /** Own patients only (a doctor). */
  limited: boolean;
  /** Their membership in the clinic, or null. */
  me: string | null;
  charges: boolean;
}

/** The reach in `branchId`, or null without `billing.view` there. */
export async function reachIn(tx: Tx, who: Who, branchId: string): Promise<Reach | null> {
  const { here } = who.permissions.rolesGranting(who.principal, 'billing.view', branchId);
  if (here.length === 0) return null;
  const limited = who.principal.support === undefined && here.every((r) => r === 'doctor');
  return {
    limited,
    me: await memberOfUser(tx, who.scope.userId),
    charges: who.permissions.holdsIn(who.principal, 'billing.charge', branchId),
  };
}

/** The charts among `ids` the reach may see. */
export async function visibleCharts(
  tx: Tx,
  reach: Reach,
  ids: readonly string[],
): Promise<Set<string>> {
  if (!reach.limited) return new Set(ids);
  return chartsTreatedBy(tx, reach.me, ids);
}

/**
 * Whether the member may open the invoices and receipts of `rows` (A-12-02: a report's links):
 * asked per branch and chart; with no chart, whether they read that branch's billing at all.
 */
export async function visibleInvoiceCharts(
  tx: Tx,
  who: Who,
  rows: readonly { branchId: string; patientId: string | null }[],
): Promise<(branchId: string, patientId: string | null) => boolean> {
  const seen = new Map<string, Set<string>>();
  for (const branchId of new Set(rows.map((r) => r.branchId))) {
    const reach = await reachIn(tx, who, branchId);
    if (!reach) continue;
    const ids = rows.flatMap((r) => (r.branchId === branchId && r.patientId ? [r.patientId] : []));
    seen.set(branchId, await visibleCharts(tx, reach, ids));
  }
  return (branchId, patientId) => {
    const charts = seen.get(branchId);
    return charts !== undefined && (patientId === null || charts.has(patientId));
  };
}

/** 404 unless the reach may see the chart. */
export async function assertChart(tx: Tx, reach: Reach, patientId: string): Promise<void> {
  if (!(await visibleCharts(tx, reach, [patientId])).has(patientId)) {
    throw new NotFoundException();
  }
}

/** The reach to read an invoice of `branchId` and `patientId` (404 when it may not). */
export async function readReach(
  tx: Tx,
  who: Who,
  invoice: { branchId: string; patientId: string },
): Promise<Reach> {
  const reach = await reachIn(tx, who, invoice.branchId);
  if (!reach) throw new NotFoundException();
  await assertChart(tx, reach, invoice.patientId);
  return reach;
}

/** The reach to change it: read, then `billing.charge` in its branch (403 otherwise). */
export async function writeReach(
  tx: Tx,
  who: Who,
  invoice: { branchId: string; patientId: string },
): Promise<Reach> {
  const reach = await readReach(tx, who, invoice);
  if (!reach.charges) throw new ApiError(403, 'forbidden');
  return reach;
}

/**
 * OD-180 (A-06-08): a reception member (a role granting `queue.offline` in the clinic) takes
 * money and issues invoices from a registered reception device, so a write can be repeated by
 * the device's outbox; 403 `device_required` from a session with none. Accountants and doctors
 * are not reception devices; a support session writes nothing.
 */
export async function assertBillingDevice(tx: Tx, who: Who): Promise<void> {
  if (who.principal.support) return;
  if (who.permissions.rolesGrantingInClinic(who.principal, 'queue.offline').length === 0) return;
  if ((await deviceLabelOf(tx, who.principal.sessionId)) !== null) return;
  throw new ApiError(403, 'device_required');
}

/** The reach to open an invoice in `branchId` (403 `branch_not_held` held elsewhere). */
export async function openReach(tx: Tx, who: Who, branchId: string): Promise<Reach> {
  const reach = await reachIn(tx, who, branchId);
  if (!reach?.charges) {
    const { elsewhere } = who.permissions.rolesGranting(who.principal, 'billing.view', branchId);
    throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
  }
  return reach;
}
