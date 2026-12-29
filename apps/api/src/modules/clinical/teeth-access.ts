// Who records on the dental chart (spec B-01a, Permissions; OD-331; slice B-01-02). Only in the draft
// of a dentist: a doctor the platform verified with the dental specialty (A-11a), who still works
// here. The dentist in their own visit as they write its note; or a member with
// `dental.chart.assist` who also reads the visit, since every answer carries the mouth. Never in a
// support session. The clinic's `pack.dental` is asked by the write's route; here, for what a
// screen may offer.

import type { MouthAccess } from '@shifa/contracts';
import { doctorProfile, membership, type Tx } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { featureOn } from '../entitlements/index.ts';
import { chartHasTeeth } from './teeth-store.ts';
import {
  type ClinicalWho,
  mayPrintIn,
  mayRead,
  mayWrite,
  ownWritable,
  type ReadableVisit,
} from './visit-access.ts';

export const DENTAL_PACK = 'pack.dental';
export type ToothWriterName = 'dentist' | 'assistant';

/** A doctor the platform verified with the dental specialty, who works here. */
export async function isDentist(tx: Tx, memberId: string): Promise<boolean> {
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

/**
 * Whether the member prints the mouth under the letterhead of `branchId` (B-01-06): a dentist who
 * reads and writes notes there and prints papers. The paper is theirs, so they can cancel it too.
 */
export const printsMouth = async (
  tx: Tx,
  who: ClinicalWho,
  me: string | null,
  branchId: string,
): Promise<boolean> =>
  me !== null &&
  mayRead(who, branchId) &&
  mayWrite(who, branchId) &&
  mayPrintIn(who, branchId) &&
  (await isDentist(tx, me));

/**
 * What the visit, or the chart alone, has of the dental chart. A clinic without `pack.dental` and
 * without a record of it says nothing of teeth.
 */
export async function mouthAccess(
  tx: Tx,
  who: ClinicalWho,
  patientId: string,
  visit: ReadableVisit | null,
  now: Date,
): Promise<MouthAccess | null> {
  if (!(await featureOn(tx, who.scope.tenantId, DENTAL_PACK, now))) {
    return (await chartHasTeeth(tx, patientId)) ? 'off' : null;
  }
  const records = visit?.row.state === 'draft' && (await toothWriter(tx, who, visit)) !== null;
  return records ? 'record' : 'read';
}
