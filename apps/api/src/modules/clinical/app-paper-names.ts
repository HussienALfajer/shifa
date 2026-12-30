// The names the patient's app says beside papers.
import { membership, roleAssignment, type Tx } from '@shifa/db';
import { and, eq, inArray } from 'drizzle-orm';

/** The members' own names; with `doctors`, only of those who are doctors in the clinic. */
export async function doctorsOf(
  tx: Tx,
  memberIds: readonly string[],
  only?: 'doctors',
): Promise<Map<string, string>> {
  if (memberIds.length === 0) return new Map();
  const ids = [...new Set(memberIds)];
  const members = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, ids));
  if (only === undefined) return new Map(members.map((m) => [m.id, m.name]));
  const doctors = await tx
    .selectDistinct({ id: roleAssignment.membershipId })
    .from(roleAssignment)
    .where(and(inArray(roleAssignment.membershipId, ids), eq(roleAssignment.role, 'doctor')));
  return new Map(
    members.filter((m) => doctors.some((d) => d.id === m.id)).map((m) => [m.id, m.name]),
  );
}
