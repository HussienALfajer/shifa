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
import type { RoleGrants } from './roles.ts';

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
