// Whether a person is an owner anywhere (OD-267: an owner's password is never reset by phone).
import { membership, roleAssignment, type Tx } from '@shifa/db';
import { and, eq } from 'drizzle-orm';

/** Under withUser(): an owner's role in any clinic, whatever the membership's status. */
export async function ownsAnyClinic(tx: Tx, userId: string): Promise<boolean> {
  const [owner] = await tx
    .select({ id: roleAssignment.id })
    .from(roleAssignment)
    .innerJoin(
      membership,
      and(
        eq(membership.tenantId, roleAssignment.tenantId),
        eq(membership.id, roleAssignment.membershipId),
      ),
    )
    .where(and(eq(membership.userId, userId), eq(roleAssignment.role, 'owner')))
    .limit(1);
  return owner !== undefined;
}
