// Whose calendar a member books in a branch (spec A-04 Permissions, criterion 18; OD-155; slice
// A-04-04): the one scope check of booking, reused by A-04-05's changes and reads. The routes carry
// `appointments.manage`; here the member's roles that grant it in the request's branch decide:
// none there → 403 (`branch_not_held` when a role grants it in another branch, else `forbidden`);
// only the doctor role there → their own calendar (another doctor's answers 404, as if it did not
// exist); any other role (owner, receptionist, assistant; a support session's synthesised owner)
// → every doctor of the branch.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { PermissionCheck, Principal } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';

export type BookingReach = 'all' | 'own';

/** The member's reach in `branchId`, or the 403 they get there. */
export function bookingReach(
  permissions: PermissionCheck,
  principal: Principal,
  branchId: string,
): BookingReach {
  const { here, elsewhere } = permissions.rolesGranting(principal, 'appointments.manage', branchId);
  if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
  return here.every((role) => role === 'doctor') ? 'own' : 'all';
}

/** 404 unless the reach covers `doctorId`'s calendar. */
export async function assertCalendar(
  tx: Tx,
  reach: BookingReach,
  userId: string,
  doctorId: string,
): Promise<void> {
  if (reach === 'all') return;
  if ((await memberOfUser(tx, userId)) !== doctorId) throw new NotFoundException();
}
