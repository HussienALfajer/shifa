// Who reaches which queue (spec A-05 Permissions; slice A-05-02). Reads carry `queue.view` in the
// branch: none there answers 404 (as a branch the member does not hold); only the doctor role
// there, or "my patients only" limiting the member (A-03 criterion 11), → the member's own queue
// (`own`); any other role (owner, receptionist, assistant, accountant; a support session's owner)
// → every doctor's. Writes carry `queue.manage` in the appointment's branch: none there answers
// 403 (`branch_not_held` when held in another branch, else `forbidden`); `own` reaches only the
// member's own appointments (another doctor's answers 404, OD-155). A-05-04: the calls carry
// `queue.call` the same way.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { chartVisibility } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** `own`: the member's own queue (`me`, their membership), `all`: every doctor's. */
export interface Reach {
  reach: 'all' | 'own';
  me: string | null;
  /** The charts among ids the member may see, or null when every chart is visible. */
  visible: ((ids: readonly string[]) => Promise<Set<string>>) | null;
}

/** The member's role names in `branchId`. */
export function rolesIn(principal: Principal, branchId: string): string[] {
  return principal.roles
    .filter(
      (r) =>
        r.role !== 'platform_admin' &&
        r.tenantId === principal.tenantId &&
        (r.branchId === null || r.branchId === branchId),
    )
    .map((r) => r.role);
}

async function reachOf(tx: Tx, who: Who, branchId: string, here: readonly string[]) {
  const charts = await chartVisibility(tx, who.scope, rolesIn(who.principal, branchId));
  const own = here.every((role) => role === 'doctor') || charts.limited;
  const me = await memberOfUser(tx, who.scope.userId);
  return {
    reach: own ? ('own' as const) : ('all' as const),
    me,
    visible: charts.limited ? charts.visible : null,
  };
}

/** The read reach in `branchId`, or 404. */
export async function viewReach(tx: Tx, who: Who, branchId: string): Promise<Reach> {
  const { here } = who.permissions.rolesGranting(who.principal, 'queue.view', branchId);
  if (here.length === 0) throw new NotFoundException();
  return reachOf(tx, who, branchId, here);
}

/**
 * The write reach over an appointment of `memberId` in `branchId`: 403 or 404 when none. The
 * reach returned is the member's read reach there too, for the answer (review M1).
 */
export async function assertManage(
  tx: Tx,
  who: Who,
  branchId: string,
  memberId: string,
  patientId: string | null,
  /** A-05-04: «التالي» and the calls carry `queue.call`. */
  key: QueueWriteKey = 'queue.manage',
): Promise<Reach> {
  const { here, elsewhere } = who.permissions.rolesGranting(who.principal, key, branchId);
  if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
  const reach = await reachOf(tx, who, branchId, here);
  if (reach.reach === 'own' && reach.me !== memberId) throw new NotFoundException();
  if (patientId !== null && reach.visible && !(await reach.visible([patientId])).has(patientId)) {
    throw new NotFoundException();
  }
  return reach;
}

/**
 * OD-180 (A-05-13): a reception write needs a registered device bound to the session (403
 * `device_required`), so every move names the desk that made it. A doctor acting on their own
 * queue («دوري» on a phone; their only role in the branch) is exempt.
 */
export function assertDevice(
  who: Who,
  branchId: string,
  key: QueueWriteKey,
  device: { id: string } | null | undefined,
): void {
  if (device) return;
  const { here } = who.permissions.rolesGranting(who.principal, key, branchId);
  if (here.length > 0 && here.every((role) => role === 'doctor')) return;
  throw new ApiError(403, 'device_required');
}

/** The permissions a queue write carries. */
export type QueueWriteKey = 'queue.manage' | 'queue.call';

/** Whether the member may move appointments in `branchId` at all (search's «حضر»). */
export function managesIn(who: Who, branchId: string): boolean {
  if (who.principal.support) return false;
  return who.permissions.rolesGranting(who.principal, 'queue.manage', branchId).here.length > 0;
}
