// A second permission a handler needs after the guard checked its route's key (A-03-02: the
// archived count is the owner's, `patients.archive`). Same rule as the guard: role grants in the
// principal's active clinic and branch, then a sensitive key's override. It never grants access
// to a route; the route's own @RequirePermission does that.
import { Inject, Injectable } from '@nestjs/common';
import { ROLE_GRANTS } from './access-check.ts';
import {
  PERMISSION_CATALOGUE,
  type PermissionCatalogue,
  type PermissionKey,
} from './permissions.ts';
import { isGranted, type Principal } from './principal.ts';
import type { Role, RoleGrants } from './roles.ts';

@Injectable()
export class PermissionCheck {
  constructor(
    @Inject(ROLE_GRANTS) private readonly grants: RoleGrants,
    @Inject(PERMISSION_CATALOGUE) private readonly catalogue: PermissionCatalogue,
  ) {}

  /** True when `principal` holds `key` in its active clinic (false without one). */
  holds(principal: Principal, key: PermissionKey): boolean {
    if (principal.tenantId === null) return false;
    const scope = { tenantId: principal.tenantId, branchId: principal.branchId };
    return isGranted(principal, key, scope, this.grants, this.catalogue);
  }

  /**
   * Where `principal` holds a non-sensitive `key` in its active clinic (A-04-02): `null` when a
   * clinic-wide role grants it, else the branches whose roles grant it (empty: nowhere). Roles
   * that do not grant the key widen nothing.
   */
  branchesHolding(principal: Principal, key: PermissionKey): ReadonlySet<string> | null {
    if (this.catalogue.isSensitive(key)) throw new Error(`branchesHolding: ${key} is sensitive`);
    const granting = principal.roles.filter(
      (r) =>
        r.role !== 'platform_admin' &&
        principal.tenantId !== null &&
        r.tenantId === principal.tenantId &&
        this.grants[r.role].includes(key),
    );
    if (granting.some((r) => r.branchId === null)) return null;
    return new Set(granting.flatMap((r) => (r.branchId ? [r.branchId] : [])));
  }

  /**
   * The roles of `principal` that grant a non-sensitive `key` in `branchId` of its active clinic
   * (clinic-wide roles and roles of that branch), and whether a role grants it in another branch
   * (A-04-04: a booking of the doctor's own calendar when only the doctor role grants it there).
   */
  rolesGranting(
    principal: Principal,
    key: PermissionKey,
    branchId: string,
  ): { here: readonly Role[]; elsewhere: boolean } {
    if (this.catalogue.isSensitive(key)) throw new Error(`rolesGranting: ${key} is sensitive`);
    const granting = principal.roles.filter(
      (r) =>
        r.role !== 'platform_admin' &&
        principal.tenantId !== null &&
        r.tenantId === principal.tenantId &&
        this.grants[r.role].includes(key),
    );
    const here = granting.filter((r) => r.branchId === null || r.branchId === branchId);
    return { here: here.map((r) => r.role), elsewhere: granting.length > here.length };
  }

  /**
   * The roles of `principal` that grant a non-sensitive `key` anywhere in its active clinic (any
   * branch; A-04-05: a doctor reads only their own appointments when only the doctor role grants
   * `appointments.view`).
   */
  rolesGrantingInClinic(principal: Principal, key: PermissionKey): readonly Role[] {
    if (this.catalogue.isSensitive(key)) {
      throw new Error(`rolesGrantingInClinic: ${key} is sensitive`);
    }
    return principal.roles
      .filter(
        (r) =>
          r.role !== 'platform_admin' &&
          principal.tenantId !== null &&
          r.tenantId === principal.tenantId &&
          this.grants[r.role].includes(key),
      )
      .map((r) => r.role);
  }

  /**
   * Whether `principal` holds `key` in `branchId` of its active clinic (role grants there, then a
   * sensitive key's override), whatever its active branch (A-04-04: the booking's branch).
   */
  holdsIn(principal: Principal, key: PermissionKey, branchId: string): boolean {
    if (principal.tenantId === null) return false;
    const scope = { tenantId: principal.tenantId, branchId };
    return isGranted(principal, key, scope, this.grants, this.catalogue);
  }

  /**
   * Whether `principal` holds `key` anywhere in its active clinic: clinic-wide or in a branch one of
   * its roles names, whatever its active branch (A-12: a clinic's export belongs to no branch).
   */
  holdsSomewhere(principal: Principal, key: PermissionKey): boolean {
    return (
      this.holds(principal, key) ||
      principal.roles.some((r) => r.branchId !== null && this.holdsIn(principal, key, r.branchId))
    );
  }

  /**
   * Whether a sensitive `key` that `principal` holds in `branchId` comes only from the doctor
   * role's default there (no other role grants it, no member switch turned it on): A-04-04's
   * overbook of a doctor's own calendar.
   */
  heldOnlyAsDoctor(principal: Principal, key: PermissionKey, branchId: string): boolean {
    if (principal.overrides?.some((o) => o.key === key && o.granted)) return false;
    const roles = principal.roles.filter(
      (r) =>
        r.role !== 'platform_admin' &&
        principal.tenantId !== null &&
        r.tenantId === principal.tenantId &&
        (r.branchId === null || r.branchId === branchId) &&
        this.grants[r.role].includes(key),
    );
    return roles.length > 0 && roles.every((r) => r.role === 'doctor');
  }

  /**
   * Every catalogue key `principal` holds in its active clinic and branch, sorted (A-03-07: the
   * session's `permissions[]`, criterion 23); none without a clinic.
   */
  keysOf(principal: Principal): string[] {
    return this.catalogue
      .keys()
      .filter((key) => this.holds(principal, key as PermissionKey))
      .sort();
  }
}
