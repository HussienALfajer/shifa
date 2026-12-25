// Which members hear of something on their own channels (spec A-09 criteria 14, 43; slices A-09-02,
// A-09-04): only a hint to read again, so roles alone decide; what each may see is decided by the
// read itself, with its permission check.
import { membership, type NoticeKindKey, roleAssignment, type Tx } from '@shifa/db';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { type PermissionKey, PRODUCTION_GRANTS, type Role } from '../../access/index.ts';
import { memberSignal } from '../realtime/index.ts';

type ClinicRole = Exclude<Role, 'platform_admin'>;

const holding = (key: PermissionKey): ClinicRole[] =>
  (Object.keys(PRODUCTION_GRANTS) as Role[]).filter(
    (role): role is ClinicRole =>
      role !== 'platform_admin' && PRODUCTION_GRANTS[role].includes(key),
  );

/** Who a branch's notice is for: who sends messages by hand, unless it is of an online booking. */
export const keyOfNotice = (kind: NoticeKindKey): PermissionKey => {
  if (kind === 'booking_request') return 'booking.requests.decide';
  return ONLINE_NOTICES.includes(kind) ? 'appointments.view' : 'messages.send';
};

/** What patients did online by themselves (A-11a-04), for whoever reads the calendar. */
export const ONLINE_NOTICES: readonly NoticeKindKey[] = [
  'online_booking',
  'online_move',
  'online_cancel',
];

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

/**
 * The bell of whoever may act on it is read again: the one member it is for, the clinic's owners,
 * or those of the branch.
 */
export async function tellNotices(
  tx: Tx,
  of: { tenantId: string; kind: NoticeKindKey; branchId: string | null; memberId?: string },
) {
  const members =
    of.memberId !== undefined
      ? [of.memberId]
      : of.branchId === null
        ? await ownersOf(tx)
        : await membersOf(tx, holding(keyOfNotice(of.kind)), of.branchId);
  await memberSignal(tx, of.tenantId, members, { kind: 'notices' });
}
