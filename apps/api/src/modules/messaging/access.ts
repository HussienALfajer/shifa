// Who sees and sends patients' messages in a branch (spec A-09, Permissions; slice A-09-04).
// `messages.send` acts on what waits for a member, `messages.view` reads how messages stand; both
// by the roles in the message's own branch. A chart the member may not see hides its messages
// ("my patients only"), and without `billing.view` an installment's message does not exist.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { chartVisibility } from '../patients/index.ts';

/** The member behind a request, with what they may do. */
export interface MessagingWho {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** The member's role names in `branchId` (clinic-wide ones too). */
export const rolesIn = (principal: Principal, branchId: string | null): string[] =>
  principal.roles
    .filter(
      (r) =>
        r.role !== 'platform_admin' &&
        r.tenantId === principal.tenantId &&
        (r.branchId === null || r.branchId === branchId),
    )
    .map((r) => r.role);

/** A support session reads no name, phone or text of a patient. */
export const isSupport = (who: MessagingWho): boolean => who.principal.support !== undefined;

/** 403 unless the member sends messages in `branchId`. */
export function assertSends(who: MessagingWho, branchId: string): void {
  const reach = who.permissions.rolesGranting(who.principal, 'messages.send', branchId);
  if (reach.here.length > 0) return;
  throw new ApiError(403, reach.elsewhere ? 'branch_not_held' : 'forbidden');
}

export const seesBilling = (who: MessagingWho, branchId: string): boolean =>
  who.permissions.holdsIn(who.principal, 'billing.view', branchId);

/** Whether the member may see messages of `row`: its chart, and money where it is of money. */
export async function visibleTo<T extends { patientId: string; branchId: string; event?: string }>(
  tx: Tx,
  who: MessagingWho,
  rows: readonly T[],
): Promise<T[]> {
  const seen: T[] = [];
  for (const branchId of new Set(rows.map((r) => r.branchId))) {
    const billing = seesBilling(who, branchId);
    const of = rows.filter(
      (r) => r.branchId === branchId && (billing || r.event !== 'installment'),
    );
    if (of.length === 0) continue;
    const { visible } = await chartVisibility(tx, who.scope, rolesIn(who.principal, branchId));
    const charts = await visible(of.map((r) => r.patientId));
    seen.push(...of.filter((r) => charts.has(r.patientId)));
  }
  return seen;
}

/** 404 unless `visibleTo` keeps it. */
export async function assertVisible(
  tx: Tx,
  who: MessagingWho,
  row: { patientId: string; branchId: string; event?: string },
): Promise<void> {
  if ((await visibleTo(tx, who, [row])).length === 0) throw new NotFoundException();
}
