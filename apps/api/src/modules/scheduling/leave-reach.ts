// Who may set a doctor's leave (spec A-04, security review M1), for the exceptions' writes.
import { NotFoundException } from '@nestjs/common';
import { branch, roleAssignment, type Tx } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { managesAny, ownsAnywhere, type ScheduleAccess } from './schedule-access.ts';
import { memberOfUser } from './schedule-store.ts';

/**
 * A leave holds in every branch, so it is the doctor's own, or set by a manager of every active
 * branch where the doctor works: a clinic-wide doctor's by a clinic-wide manager (security
 * review M1). A manager of only some of them: 403 `branch_not_held`; anyone else: 404.
 */
export async function assertLeaveReach(
  tx: Tx,
  scope: RequestScope,
  access: ScheduleAccess,
  memberId: string,
): Promise<void> {
  if (ownsAnywhere(access) && (await memberOfUser(tx, scope.userId)) === memberId) return;
  if (access.all === null) return;
  const roles = await tx
    .select({ branchId: roleAssignment.branchId })
    .from(roleAssignment)
    .leftJoin(branch, eq(branch.id, roleAssignment.branchId))
    .where(
      and(
        eq(roleAssignment.membershipId, memberId),
        eq(roleAssignment.role, 'doctor'),
        isNull(branch.archivedAt),
      ),
    );
  const clinicWide = roles.some((r) => r.branchId === null);
  const branches = roles.flatMap((r) => (r.branchId ? [r.branchId] : []));
  const every = !clinicWide && branches.length > 0 && branches.every((b) => access.all?.has(b));
  if (every) return;
  if (clinicWide ? access.all.size > 0 : managesAny(access, branches)) {
    throw new ApiError(403, 'branch_not_held');
  }
  throw new NotFoundException();
}
