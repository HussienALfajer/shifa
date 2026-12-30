// Who prints an issued document (spec A-08 criteria 25, 26, 36; OD-261; slice A-08-04): its own
// doctor; or a member with the sensitive key `clinical.documents.print` in its branch, who reaches
// it through the chart or among today's papers of their active branch («مرضاي فقط» applies to both). Without
// the key: 403. With it: 404 for anything else, so a paper's existence is not told. Never support.
import { NotFoundException } from '@nestjs/common';
import { DOCUMENT_PRINT_RULES } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { type ClinicalChart, chartVisibility, clinicalChart } from '../patients/index.ts';
import { dayBounds, memberOfUser, todayIn } from '../scheduling/index.ts';
import { branchZone } from './document-paper.ts';
import { type DocumentRow, ownPaper } from './documents-store.ts';
import { opensOffers, seesPaper } from './offer-papers.ts';
import { type ClinicalWho, mayPrintIn, mayRead, rolesIn } from './visit-access.ts';

/** `row` for a member without the key of every other paper: an offer alone, else 403 as before. */
export function assertKind(
  who: ClinicalWho,
  key: 'clinical.notes.view' | 'clinical.documents.print',
  row: DocumentRow | undefined,
): void {
  if (row?.kind === 'dental_offer' || who.permissions.holds(who.principal, key)) return;
  throw new ApiError(403, 'forbidden');
}

/** Whether the member reads the document in the chart (criterion 36). */
export const readsInChart = async (tx: Tx, who: ClinicalWho, row: DocumentRow): Promise<boolean> =>
  (await chartRead(tx, who, row)) !== null;

/** The same, with the chart it is read in; null when it is not. */
export async function chartRead(
  tx: Tx,
  who: ClinicalWho,
  row: DocumentRow,
): Promise<ClinicalChart | null> {
  const desk = row.kind === 'dental_offer' && opensOffers(who, row.branchId);
  if (!mayRead(who, row.branchId) && !desk) return null;
  const roles = rolesIn(who.principal, row.branchId);
  const chart = await clinicalChart(tx, who.scope, roles, row.patientId);
  if (chart && !seesPaper(who, row)) throw new ApiError(403, 'forbidden');
  return chart;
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
  if (row.kind === 'dental_consent' || who.scope.branchId !== branchId) return false;
  const zone = await branchZone(tx, branchId);
  const { start, end } = dayBounds(todayIn(zone, clock), zone);
  if (issuedAt < start || issuedAt >= end) return false;
  return (await seen(tx, who, branchId, [row])).length === 1;
}

/**
 * A paper the desk still asks for (criterion 56): of the member's active branch, out without
 * «ملغاة» and cancelled since `takeBackFrom`, whatever day it was issued. Not a paper to print:
 * that stays with today's (OD-261).
 */
async function toTakeBack(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  row: DocumentRow,
  unmarked: boolean,
): Promise<boolean> {
  if (!unmarked || who.scope.branchId !== row.branchId || !mayPrintIn(who, row.branchId)) {
    return false;
  }
  if (row.cancelledAt === null || row.cancelledAt < takeBackFrom(clock)) return false;
  return (await seen(tx, who, row.branchId, [row])).length === 1;
}

/** Papers cancelled before this are no longer asked for. */
export const takeBackFrom = (clock: Clock): Date =>
  new Date(clock.now().getTime() - DOCUMENT_PRINT_RULES.takeBackDays * 24 * 3_600_000);

/** `row` for a member who says its paper is back: one to take back, or one they print. */
export async function recoverable(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  row: DocumentRow | undefined,
  unmarked: boolean,
): Promise<DocumentRow> {
  if (row && (await toTakeBack(tx, who, clock, row, unmarked))) return row;
  return printable(tx, who, clock, row);
}

/** `row` for a member who prints it; 403 or 404 otherwise. */
export async function printable(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  row: DocumentRow | undefined,
): Promise<DocumentRow> {
  if (row?.kind === 'dental_offer') {
    const { principal } = who;
    if (principal.support === undefined && opensOffers(who, row.branchId)) {
      if (await readsInChart(tx, who, row)) return row;
      throw new NotFoundException();
    }
    if (!seesPaper(who, row)) throw new ApiError(403, 'forbidden');
  }
  // One of the clinical record, without the notes: as a paper that is not there.
  const shown = row !== undefined && seesPaper(who, row);
  if (shown && ownPaper(who, row, await memberOfUser(tx, who.scope.userId))) return row;
  if (
    who.principal.support !== undefined ||
    !who.permissions.holds(who.principal, 'clinical.documents.print')
  ) {
    throw new ApiError(403, 'forbidden');
  }
  if (!shown || !mayPrintIn(who, row.branchId)) throw new NotFoundException();
  if (!(await amongToday(tx, who, clock, row)) && !(await readsInChart(tx, who, row))) {
    throw new NotFoundException();
  }
  return row;
}
