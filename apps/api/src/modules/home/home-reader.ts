// Who asks for the home page and over which branches (spec A-13 criteria 1, 2, 9; slice A-13-02). The
// role chooses and the key admits, both asked in each branch: `where(roles, key)` are the branches a
// block or an item is read over.
import type { Tx } from '@shifa/db';
import type {
  PermissionCheck,
  PermissionKey,
  Principal,
  RequestScope,
} from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

export type HomeRole = 'owner' | 'doctor' | 'receptionist' | 'assistant' | 'accountant';

export interface Place {
  id: string;
  name: string;
  timeZone: string;
  archived: boolean;
}

/** One request, inside its transaction. */
export interface Reader {
  who: Who;
  /** The branches answered for: the one asked, or each active one the member covers. */
  places: readonly Place[];
  /** Archived branches: what waits in them is counted in «كل الفروع», or where one branch is left, and
   * has no line. */
  archived: readonly Place[];
  /** The member; null for a support session. */
  me: string | null;
  now: Date;
  clock: Clock;
}

export type Read<T> = (tx: Tx, r: Reader) => Promise<T>;

/** The member's roles that count in `branchId`: those of the clinic and those of the branch. */
export function rolesIn({ principal }: Who, branchId: string): Set<string> {
  return new Set(
    principal.roles
      .filter(
        (r) =>
          r.role !== 'platform_admin' &&
          r.tenantId === principal.tenantId &&
          (r.branchId === null || r.branchId === branchId),
      )
      .map((r) => r.role),
  );
}

const admits = (who: Who, id: string, roles: readonly HomeRole[], key?: PermissionKey) => {
  const held = rolesIn(who, id);
  return (
    roles.some((role) => held.has(role)) &&
    (key === undefined || who.permissions.holdsIn(who.principal, key, id))
  );
};

/** The branches answered for where one of `roles` is held, and `key` with it. */
export const where = (r: Reader, roles: readonly HomeRole[], key?: PermissionKey): Place[] =>
  r.places.filter((p) => admits(r.who, p.id, roles, key));

/**
 * The branches of a list that shows the reader every branch at once, archived ones too: the role
 * admits the item in one of them, and the list then follows the key alone, wherever they hold it.
 */
export function listed(r: Reader, roles: readonly HomeRole[], key: PermissionKey): Place[] {
  const all = [...r.places, ...r.archived];
  if (!all.some((p) => admits(r.who, p.id, roles, key))) return [];
  return all.filter((p) => r.who.permissions.holdsIn(r.who.principal, key, p.id));
}
