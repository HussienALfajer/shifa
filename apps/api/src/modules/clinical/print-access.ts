// Who prints an issued document (spec A-08 criteria 25, 26, 36; OD-261; slice A-08-04): its own
// doctor; or a member with the sensitive key `clinical.documents.print` in its branch, who reaches
// it through the chart («مرضاي فقط» applies) or among today's papers of their active branch. Without
// the key: 403. With it: 404 for anything else, so a paper's existence is not told. Never support.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { clinicalChart } from '../patients/index.ts';
import { dayBounds, memberOfUser, todayIn } from '../scheduling/index.ts';
import { branchZone } from './document-paper.ts';
import { type DocumentRow, ownPaper } from './documents-store.ts';
import { type ClinicalWho, mayPrintIn, mayRead, rolesIn } from './visit-access.ts';

/** Whether the member reads the document in the chart (criterion 36). */
export async function readsInChart(tx: Tx, who: ClinicalWho, row: DocumentRow): Promise<boolean> {
  if (!mayRead(who, row.branchId)) return false;
  const roles = rolesIn(who.principal, row.branchId);
  return (await clinicalChart(tx, who.scope, roles, row.patientId)) !== null;
}

/** Whether it is one of today's papers in the member's active branch. */
async function amongToday(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  { branchId, issuedAt }: DocumentRow,
): Promise<boolean> {
  if (who.scope.branchId !== branchId) return false;
  const zone = await branchZone(tx, branchId);
  const { start, end } = dayBounds(todayIn(zone, clock), zone);
  return issuedAt >= start && issuedAt < end;
}

/** `row` for a member who prints it; 403 or 404 otherwise. */
export async function printable(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  row: DocumentRow | undefined,
): Promise<DocumentRow> {
  if (row && ownPaper(who, row, await memberOfUser(tx, who.scope.userId))) return row;
  if (
    who.principal.support !== undefined ||
    !who.permissions.holds(who.principal, 'clinical.documents.print')
  ) {
    throw new ApiError(403, 'forbidden');
  }
  if (!row || !mayPrintIn(who, row.branchId)) throw new NotFoundException();
  if (!(await amongToday(tx, who, clock, row)) && !(await readsInChart(tx, who, row))) {
    throw new NotFoundException();
  }
  return row;
}
