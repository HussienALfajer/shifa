// Which members hear of something on their own channels (spec A-09 criteria 14, 43; slices A-09-02,
// A-09-04): only a hint to read again, so roles alone decide; what each may see is decided by the
// read itself, with its permission check.
import { membership, roleAssignment, type Tx } from '@shifa/db';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { PRODUCTION_GRANTS, type Role } from '../../access/index.ts';
import { memberSignal } from '../realtime/index.ts';

/** Who sends patients' messages by hand, and decides on their replies. */
const SENDERS = (Object.keys(PRODUCTION_GRANTS) as Role[]).filter(
  (role) => role !== 'platform_admin' && PRODUCTION_GRANTS[role].includes('messages.send'),
);

type ClinicRole = Exclude<Role, 'platform_admin'>;

async function membersOf(
  tx: Tx,
  roles: readonly ClinicRole[],
  branchId: string | null,
): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ id: membership.id })
    .from(membership)
    .innerJoin(
      roleAssignment,
      and(
        eq(roleAssignment.tenantId, membership.tenantId),
        eq(roleAssignment.membershipId, membership.id),
      ),
    )
    .where(
      and(
        eq(membership.status, 'active'),
        inArray(roleAssignment.role, [...roles]),
        branchId === null
          ? undefined
          : or(isNull(roleAssignment.branchId), eq(roleAssignment.branchId, branchId)),
      ),
    );
  return rows.map((r) => r.id);
}

export const ownersOf = (tx: Tx): Promise<string[]> => membersOf(tx, ['owner'], null);

/** The bell of whoever may act on it is read again: a branch's senders, or the clinic's owners. */
export async function tellNotices(tx: Tx, tenantId: string, branchId: string | null) {
  const members =
    branchId === null ? await ownersOf(tx) : await membersOf(tx, SENDERS as ClinicRole[], branchId);
  await memberSignal(tx, tenantId, members, { kind: 'notices' });
}
