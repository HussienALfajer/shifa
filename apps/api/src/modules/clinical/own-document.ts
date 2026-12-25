// A document held for a write of its own doctor (spec A-08 criterion 49; A-11b criterion 21): its
// cancelling, and what the patient sees of it. 404 unread, 403 another doctor's. A prescription is
// held by its visit; a report, which may have none, by its chart and its row.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { type ClinicalChart, clinicalChart, holdChart } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { type DocumentRow, findDocument, lockDocument } from './documents-store.ts';
import {
  type ClinicalWho,
  type InStead,
  mayRead,
  mayWrite,
  readable,
  rolesIn,
} from './visit-access.ts';
import { lockVisit } from './visit-store.ts';

export async function ownDocument(
  tx: Tx,
  who: ClinicalWho,
  id: string,
): Promise<{ row: DocumentRow; me: string; chart: ClinicalChart }> {
  const { row, me, chart } = await heldDocument(tx, who, id);
  if (me === null || me !== row.doctorMemberId || !mayWrite(who, row.branchId)) {
    throw new ApiError(403, 'forbidden');
  }
  return { row, me, chart };
}

/** The same held for a member who reads it, whoever wrote it, or who stands in for its doctor. */
export async function heldDocument(
  tx: Tx,
  who: ClinicalWho,
  id: string,
  inStead?: InStead,
): Promise<{ row: DocumentRow; me: string | null; chart: ClinicalChart }> {
  const found = await findDocument(tx, id);
  if (!found) throw new NotFoundException();
  if (found.kind === 'prescription') {
    if (found.visitId === null) throw new Error('a prescription without its visit');
    await readable(tx, who, await lockVisit(tx, found.visitId), inStead);
  } else {
    await holdChart(tx, found.patientId);
    await lockDocument(tx, id);
  }
  // Again under the lock: another tab may have cancelled it.
  const row = await findDocument(tx, id);
  if (!row) throw new NotFoundException();
  const chart = await clinicalChart(
    tx,
    who.scope,
    rolesIn(who.principal, row.branchId),
    row.patientId,
  );
  const reads = mayRead(who, row.branchId) || (await inStead?.(row.doctorMemberId)) === true;
  if (chart === null || !reads) throw new NotFoundException();
  return { row, me: await memberOfUser(tx, who.scope.userId), chart };
}
