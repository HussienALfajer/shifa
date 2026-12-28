// Who records on the dental chart (spec B-01a, Permissions; OD-331; slice B-01-02). Only in the draft
// of a dentist: a doctor the platform verified with the dental specialty (A-11a), who still works
// here. The dentist in their own visit as they write its note; or a member with
// `dental.chart.assist` who also reads the visit, since every answer carries the mouth. Never in a
// support session. The clinic's `pack.dental` is asked by the write's route; here, for what a
// screen may offer.
import { doctorProfile, membership, type Tx } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { type ClinicalWho, mayRead, ownWritable, type ReadableVisit } from './visit-access.ts';

export const DENTAL_PACK = 'pack.dental';
export type ToothWriterName = 'dentist' | 'assistant';

async function isDentist(tx: Tx, memberId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: membership.id })
    .from(membership)
    .innerJoin(doctorProfile, eq(doctorProfile.userId, membership.userId))
    .where(
      and(
        eq(membership.id, memberId),
        eq(membership.status, 'active'),
        eq(doctorProfile.standing, 'verified'),
        eq(doctorProfile.approvedSpecialty, 'dental'),
      ),
    );
  return row !== undefined;
}

const mayAssist = (who: ClinicalWho, branchId: string): boolean =>
  who.principal.support === undefined &&
  mayRead(who, branchId) &&
  who.permissions.holdsIn(who.principal, 'dental.chart.assist', branchId);

/** As whom the member records in the visit, draft or not; null: not at all. */
export async function toothWriter(
  tx: Tx,
  who: ClinicalWho,
  visit: ReadableVisit,
): Promise<ToothWriterName | null> {
  const { branchId, doctorMemberId } = visit.row;
  const own = ownWritable(who, visit);
  if (!own && !mayAssist(who, branchId)) return null;
  if (!(await isDentist(tx, doctorMemberId))) return null;
  return own ? 'dentist' : 'assistant';
}
