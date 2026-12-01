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

/**
 * Where the member may overbook (`includeTaken` too) in `branchId`: 403 `forbidden` without
 * `appointments.overbook` there (role grants in that branch, then the member's switch); `own` when
 * only the doctor role's default grants it (a doctor overbooks their own calendar; spec A-04
 * Permissions), else as far as their booking reaches.
 */
export function overbookReach(
  permissions: PermissionCheck,
  principal: Principal,
  branchId: string,
  reach: BookingReach,
): BookingReach {
  if (!permissions.holdsIn(principal, 'appointments.overbook', branchId)) {
    throw new ApiError(403, 'forbidden');
  }
  return permissions.heldOnlyAsDoctor(principal, 'appointments.overbook', branchId) ? 'own' : reach;
}

/** 403 unless an overbook reach covers `doctorId`'s calendar (it is bookable: no 404 here). */
export async function assertOverbook(
  tx: Tx,
  reach: BookingReach,
  userId: string,
  doctorId: string,
): Promise<void> {
  if (reach === 'all') return;
  if ((await memberOfUser(tx, userId)) !== doctorId) throw new ApiError(403, 'forbidden');
}

/**
 * Whose appointments a member reads (A-04-05; `appointments.view`): `own` when only the doctor role
 * grants it anywhere in the clinic (OD-155), else every doctor's in every branch (a branch-scoped
 * member reads other branches' read-only, criterion 38). 403 `forbidden` without it.
 */
export function viewReach(permissions: PermissionCheck, principal: Principal): BookingReach {
  const roles = permissions.rolesGrantingInClinic(principal, 'appointments.view');
  if (roles.length === 0) throw new ApiError(403, 'forbidden');
  return roles.every((role) => role === 'doctor') ? 'own' : 'all';
}

/** The member's role names anywhere in the active clinic. */
export function clinicRoles(principal: Principal): string[] {
  return principal.roles
    .filter((r) => r.role !== 'platform_admin' && r.tenantId === principal.tenantId)
    .map((r) => r.role);
}

/** The member's booking reach in `branchId`, or null where they may not change appointments. */
export function manageReachOrNull(
  permissions: PermissionCheck,
  principal: Principal,
  branchId: string,
): BookingReach | null {
  if (principal.support) return null;
  try {
    return bookingReach(permissions, principal, branchId);
  } catch (err) {
    if (err instanceof ApiError) return null;
    throw err;
  }
}

/** The member's role names in `branchId` ("my patients only" reads them, A-03-07). */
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
