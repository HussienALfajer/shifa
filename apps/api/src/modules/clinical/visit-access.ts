// Who reads and writes a visit (spec A-07 Permissions, criteria 28, 29; slice A-07-02). Reading:
// `clinical.notes.view` in the visit's branch (role default or the member's switch, or a support
// session), and the chart visible ("my patients only", A-03 criterion 11); anything else answers
// 404, so a visit's existence is not revealed. Writing the note: `clinical.notes.write` there too,
// and one's own visit (403 `forbidden` otherwise). `allowedOn` says the same to the screen.
import { NotFoundException } from '@nestjs/common';
import type { ClinicalAction } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type ClinicalChart, clinicalChart } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { findVisit, type VisitRow, visitOfAppointment } from './visit-store.ts';

/** The member behind a request, with what they may do. */
export interface ClinicalWho {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** The member's role names in `branchId` (tenant-wide ones too). */
export function rolesIn(principal: Principal, branchId: string): string[] {
  return principal.roles
    .filter(
      (r) =>
        r.role !== 'platform_admin' &&
        r.tenantId === principal.tenantId &&
        (r.branchId === null || r.branchId === branchId),
    )
    .map((r) => r.role);
}

export const mayRead = (who: ClinicalWho, branchId: string): boolean =>
  who.permissions.holdsIn(who.principal, 'clinical.notes.view', branchId);

/** Whether the member's roles in `branchId` write notes (never in a support session). */
export const mayWrite = (who: ClinicalWho, branchId: string): boolean =>
  who.principal.support === undefined &&
  who.permissions.holdsIn(who.principal, 'clinical.notes.write', branchId);

/** Whether the member records vitals in `branchId` (never in a support session; A-07-03). */
export const mayTakeVitals = (who: ClinicalWho, branchId: string): boolean =>
  who.principal.support === undefined &&
  who.permissions.holdsIn(who.principal, 'clinical.intake.write', branchId);

/** Whether the member attaches files in `branchId` (never in a support session; A-07-09). */
export const mayAttachIn = (who: ClinicalWho, branchId: string): boolean =>
  who.principal.support === undefined &&
  who.permissions.holdsIn(who.principal, 'clinical.attachments.upload', branchId);

/** Whether the member prints the documents issued in `branchId` (never in support; A-08-04). */
export const mayPrintIn = (who: ClinicalWho, branchId: string): boolean =>
  who.principal.support === undefined &&
  who.permissions.holdsIn(who.principal, 'clinical.documents.print', branchId);

/** A visit the member may read, its chart and the member's own membership. */
export interface ReadableVisit {
  row: VisitRow;
  chart: ClinicalChart;
  me: string | null;
}

/** Whether the member acts for this doctor without reading their notes (OD-293). */
export type InStead = (doctorMemberId: string) => Promise<boolean>;

/** `row` for this member, or 404; `inStead` lets in who takes back a doctor's work unread. */
export async function readable(
  tx: Tx,
  who: ClinicalWho,
  row: VisitRow | undefined,
  inStead?: InStead,
): Promise<ReadableVisit> {
  if (!row) throw new NotFoundException();
  if (!mayRead(who, row.branchId) && !(await inStead?.(row.doctorMemberId))) {
    throw new NotFoundException();
  }
  const roles = rolesIn(who.principal, row.branchId);
  const chart = await clinicalChart(tx, who.scope, roles, row.patientId);
  if (!chart) throw new NotFoundException();
  return { row, chart, me: await memberOfUser(tx, who.scope.userId) };
}

export const readableVisit = async (tx: Tx, who: ClinicalWho, id: string) =>
  readable(tx, who, await findVisit(tx, id));

export const readableByAppointment = async (tx: Tx, who: ClinicalWho, appointmentId: string) =>
  readable(tx, who, await visitOfAppointment(tx, appointmentId));

/** Whether the visit is the member's own to write. */
export const ownWritable = (who: ClinicalWho, { row, me }: ReadableVisit): boolean =>
  mayWrite(who, row.branchId) && me !== null && me === row.doctorMemberId;

/** 403 unless the visit is the member's own to write. */
export function assertOwn(who: ClinicalWho, visit: ReadableVisit): void {
  if (!ownWritable(who, visit)) throw new ApiError(403, 'forbidden');
}

/** «موعد متابعة»: from one's own visit, signed too, by a doctor who books (criterion 18). */
export const bookable = (who: ClinicalWho, visit: ReadableVisit): boolean =>
  ownWritable(who, visit) &&
  who.permissions.holdsIn(who.principal, 'appointments.manage', visit.row.branchId);

/**
 * What the member may do with the visit now (criterion 29); `copyable`: the chart's last signed
 * visit has a section to copy; `empty`: the visit holds nothing. `sign` is there before the visit
 * is ready, so the screen can say what is missing.
 */
export function allowedOn(
  who: ClinicalWho,
  visit: ReadableVisit,
  { copyable, empty }: { copyable: boolean; empty: boolean },
): ClinicalAction[] {
  const allowed: ClinicalAction[] = [];
  const draft = visit.row.state === 'draft';
  if (draft && ownWritable(who, visit)) {
    allowed.push('edit_note');
    if (copyable) allowed.push('copy_previous');
    allowed.push('add_diagnosis', 'edit_diagnosis', 'add_service', 'remove_service', 'sign');
    allowed.push('write_prescription');
    if (empty) allowed.push('delete_empty');
  }
  if (!draft && visit.me !== null && mayWrite(who, visit.row.branchId)) {
    allowed.push('add_addendum');
  }
  if (draft && mayTakeVitals(who, visit.row.branchId)) allowed.push('add_vitals');
  if (bookable(who, visit)) allowed.push('book_follow_up');
  // On a signed visit too (criterion 25).
  if (visit.chart.state === 'active' && mayAttachIn(who, visit.row.branchId)) {
    allowed.push('attach');
  }
  return allowed;
}
