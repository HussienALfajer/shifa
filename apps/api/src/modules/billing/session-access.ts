// Who reaches cash sessions (spec A-06 Permissions, criteria 22, 46, 49; slice A-06-05):
// * the own session: `billing.cash.session` in its branch, and the session is the member's;
// * approving, sending back, reminding and the branch day: `billing.cash.approve` in the branch
//   (never one's own difference: 403 `own_session`);
// * the Z report: the own session, or `billing.cash.approve` in its branch.
// A session a member may not reach answers 404, as if it did not exist. A view is `full` for an
// approver in the branch or the own cashier once counted, `blind` before (gap 30).
import { NotFoundException } from '@nestjs/common';
import type { Session } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import {
  findSession,
  lockSession,
  type SessionRow,
  sessionViews,
  type ViewMode,
} from './sessions-store.ts';
import { activeBranches, billingValues } from './settings-store.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

export function approverIn(who: Who, branchId: string): boolean {
  return who.permissions.holdsIn(who.principal, 'billing.cash.approve', branchId);
}

export function cashierIn(who: Who, branchId: string): boolean {
  return who.permissions.holdsIn(who.principal, 'billing.cash.session', branchId);
}

/** The view of `row` for the reader who is (or is not) its member `me`. */
export function modeFor(who: Who, me: string | null, row: SessionRow): ViewMode {
  if (approverIn(who, row.branchId)) return 'full';
  return row.memberId === me && row.countedAt !== null ? 'full' : 'blind';
}

/** The `Session` views of `rows` for the reader who is (or is not) member `me`. */
export async function viewsFor(
  tx: Tx,
  who: Who,
  me: string | null,
  rows: readonly SessionRow[],
  clock: Clock,
): Promise<Session[]> {
  const { base } = await billingValues(tx, who.scope.tenantId);
  return sessionViews(tx, rows, { clock, base, modeOf: (r) => modeFor(who, me, r) });
}

export async function viewFor(
  tx: Tx,
  who: Who,
  me: string | null,
  row: SessionRow,
  clock: Clock,
): Promise<Session> {
  const [view] = await viewsFor(tx, who, me, [row], clock);
  if (!view) throw new Error('cash session view missing');
  return view;
}

/** 404 for a branch the clinic does not have (or archived); its zone otherwise. */
export async function activeBranch(tx: Tx, branchId: string): Promise<{ timeZone: string }> {
  const found = (await activeBranches(tx)).find((b) => b.id === branchId);
  if (!found) throw new NotFoundException();
  return found;
}

/** `billing.cash.session` in the branch (403 `branch_not_held` when held elsewhere). */
export function assertCashier(who: Who, branchId: string): void {
  if (cashierIn(who, branchId)) return;
  // A sensitive key: held per branch through the member's roles there and their switches.
  const elsewhere = who.principal.roles.some(
    (r) => r.branchId !== null && r.branchId !== branchId && cashierIn(who, r.branchId),
  );
  throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
}

/** The member's own session, locked (404 for anyone else's, or without the key there). */
export async function ownSession(
  tx: Tx,
  who: Who,
): Promise<(id: string) => Promise<{ row: SessionRow; me: string }>> {
  const me = await memberOfUser(tx, who.scope.userId);
  return async (id) => {
    const row = await lockSession(tx, id);
    if (!row || me === null || row.memberId !== me || !cashierIn(who, row.branchId)) {
      throw new NotFoundException();
    }
    return { row, me };
  };
}

/** A session an approver acts on, locked; never their own (403 `own_session`). */
export async function approvedSession(
  tx: Tx,
  who: Who,
  id: string,
  own: 'refuse' | 'allow',
): Promise<{ row: SessionRow; me: string | null }> {
  const row = await lockSession(tx, id);
  if (!row || !approverIn(who, row.branchId)) throw new NotFoundException();
  const me = await memberOfUser(tx, who.scope.userId);
  if (own === 'refuse' && me !== null && row.memberId === me) {
    throw new ApiError(403, 'own_session');
  }
  return { row, me };
}

/** A session the reader may print: their own, or one in a branch they approve in. */
export async function readableSession(
  tx: Tx,
  who: Who,
  id: string,
): Promise<{ row: SessionRow; me: string | null }> {
  const row = await findSession(tx, id);
  if (!row) throw new NotFoundException();
  const me = await memberOfUser(tx, who.scope.userId);
  const own = me !== null && row.memberId === me && cashierIn(who, row.branchId);
  if (!own && !approverIn(who, row.branchId)) throw new NotFoundException();
  return { row, me };
}
