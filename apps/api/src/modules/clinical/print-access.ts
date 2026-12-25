// Who prints an issued document (spec A-08 criteria 25, 26, 36; OD-261; slice A-08-04): its own
// doctor; or a member with the sensitive key `clinical.documents.print` in its branch, who reaches
// it through the chart or among today's papers of their active branch («مرضاي فقط» applies to both). Without
// the key: 403. With it: 404 for anything else, so a paper's existence is not told. Never support.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { type ClinicalChart, chartVisibility, clinicalChart } from '../patients/index.ts';
import { dayBounds, memberOfUser, todayIn } from '../scheduling/index.ts';
import { branchZone } from './document-paper.ts';
import { type DocumentRow, ownPaper } from './documents-store.ts';
import { type ClinicalWho, mayPrintIn, mayRead, rolesIn } from './visit-access.ts';

/** Whether the member reads the document in the chart (criterion 36). */
export const readsInChart = async (tx: Tx, who: ClinicalWho, row: DocumentRow): Promise<boolean> =>
  (await chartRead(tx, who, row)) !== null;

/** The same, with the chart it is read in; null when it is not. */
export async function chartRead(
  tx: Tx,
  who: ClinicalWho,
  row: DocumentRow,
): Promise<ClinicalChart | null> {
  if (!mayRead(who, row.branchId)) return null;
  return clinicalChart(tx, who.scope, rolesIn(who.principal, row.branchId), row.patientId);
}

/**
 * Of these papers, those of charts the member may see: «مرضاي فقط» narrows the desk's list for a
 * doctor as it narrows the queue; reception, assistants and the owner are never limited.
 */
export async function seen<Paper extends Pick<DocumentRow, 'patientId' | 'doctorMemberId'>>(
  tx: Tx,
  who: ClinicalWho,
  branchId: string,
  papers: readonly Paper[],
): Promise<Paper[]> {
  const charts = await chartVisibility(tx, who.scope, rolesIn(who.principal, branchId));
  if (!charts.limited) return [...papers];
  const me = await memberOfUser(tx, who.scope.userId);
  const visible = await charts.visible(papers.map((p) => p.patientId));
  return papers.filter((p) => p.doctorMemberId === me || visible.has(p.patientId));
}

/** Whether it is one of today's papers in the member's active branch. */
async function amongToday(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  row: DocumentRow,
): Promise<boolean> {
  const { branchId, issuedAt } = row;
  if (who.scope.branchId !== branchId) return false;
  const zone = await branchZone(tx, branchId);
  const { start, end } = dayBounds(todayIn(zone, clock), zone);
  if (issuedAt < start || issuedAt >= end) return false;
  return (await seen(tx, who, branchId, [row])).length === 1;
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
