// Who sees and changes the chart's attachments, and an attachment as every answer shows it (spec A-07
// criteria 22, 25, 29, 53, 54; slice A-07-09):
// * `clinical.notes.view` sees every one that is not hidden; with `clinical.attachments.upload`
//   alone (reception), only what the member attached. "My patients only" applies to both.
// * Corrected by who attached it or a doctor treating the patient; hidden by the same, the first
//   within `hideHours`. The hidden ones are seen and restored with `clinical.setup.manage`; who hid
//   one may take that back within `undoSeconds`.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  ATTACHMENT_RULES,
  type AttachmentHidden,
  type AttachmentSummary,
  type ClinicalAction,
} from '@shifa/contracts';
import { membership, type Tx, visit } from '@shifa/db';
import { and, inArray } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { clinicRoles } from '../appointments/index.ts';
import { StoredFiles } from '../files/index.ts';
import {
  type ClinicalChart,
  chartsTreatedBy,
  clinicalChart,
  fileNumbersOf,
  holdKeptChart,
} from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import type { AttachmentRow } from './attachments-store.ts';
import { mayConfirm } from './chart-access.ts';
import { type ClinicalWho, mayRead } from './visit-access.ts';
import { standing } from './visit-store.ts';

const HOUR = 3_600_000;

/** What the member may do with a chart's attachments. */
export interface AttachmentRights {
  me: string | null;
  /** Reads the record: every attachment, not only their own. */
  reads: boolean;
  /** Attaches files now. */
  attaches: boolean;
  /** A doctor treating the patient. */
  treats: boolean;
  viewsHidden: boolean;
  restores: boolean;
}

const reads = (who: ClinicalWho) => who.permissions.holds(who.principal, 'clinical.notes.view');

/** Whether the member attaches files to `chart` (never in a support session). */
export const mayAttach = (who: ClinicalWho, chart: ClinicalChart): boolean =>
  chart.state === 'active' &&
  who.principal.support === undefined &&
  who.permissions.holds(who.principal, 'clinical.attachments.upload');

/** 403 for who neither reads the record nor attaches to it, before anything is looked up. */
export function assertReaches(who: ClinicalWho): void {
  if (reads(who) || who.permissions.holds(who.principal, 'clinical.attachments.upload')) return;
  // As the guard answers on the clinical routes (criterion 47): the owner's own switch is off.
  if (clinicRoles(who.principal).includes('owner')) throw ApiError.clinicalToggleOff();
  throw new ApiError(403, 'forbidden');
}

/** The chart for a member who reads the record or attaches to it; 404 unless they see it. */
export async function attachmentChart(
  tx: Tx,
  who: ClinicalWho,
  id: string,
): Promise<ClinicalChart> {
  assertReaches(who);
  const chart = await clinicalChart(tx, who.scope, clinicRoles(who.principal), id);
  if (!chart) throw new NotFoundException();
  return chart;
}

/** The same, following merges to the kept chart. */
export async function keptAttachmentChart(
  tx: Tx,
  who: ClinicalWho,
  id: string,
): Promise<ClinicalChart> {
  let chart = await attachmentChart(tx, who, id);
  while (chart.mergedInto) chart = await attachmentChart(tx, who, chart.mergedInto.id);
  return chart;
}

/** The same for a write: held to the end of the transaction. */
export async function heldAttachmentChart(
  tx: Tx,
  who: ClinicalWho,
  id: string,
): Promise<ClinicalChart> {
  assertReaches(who);
  const chart = await holdKeptChart(tx, who.scope, clinicRoles(who.principal), id);
  if (!chart) throw new NotFoundException();
  return chart;
}

/** 409 for a write on a merged or an archived chart. */
export function assertActive(chart: Pick<ClinicalChart, 'state'>): void {
  if (chart.state === 'merged') throw new ApiError(409, 'patient_merged');
  if (chart.state === 'archived') throw new ApiError(409, 'patient_archived');
}

export async function rightsOn(
  tx: Tx,
  who: ClinicalWho,
  chart: ClinicalChart,
): Promise<AttachmentRights> {
  const me = await memberOfUser(tx, who.scope.userId);
  // Never in a support session (OD-250): one hidden may be another patient's paper.
  const viewsHidden =
    reads(who) &&
    who.principal.support === undefined &&
    who.permissions.holds(who.principal, 'clinical.setup.manage');
  return {
    me,
    reads: reads(who),
    attaches: mayAttach(who, chart),
    treats: mayConfirm(who, chart) && (await chartsTreatedBy(tx, me, [chart.id])).has(chart.id),
    viewsHidden,
    restores: viewsHidden && chart.state === 'active',
  };
}

const isMine = ({ me }: AttachmentRights, memberId: string | null) =>
  me !== null && me === memberId;

/** Whether the member sees `row`, hidden or not. */
export const sees = (rights: AttachmentRights, row: AttachmentRow): boolean =>
  (rights.reads || isMine(rights, row.uploaderMemberId)) &&
  (row.hiddenAt === null || rights.viewsHidden || isMine(rights, row.hiddenByMemberId));

/** Whether the member corrects `row`. */
export const mayCorrect = (rights: AttachmentRights, row: AttachmentRow): boolean =>
  row.hiddenAt === null &&
  (rights.treats || (rights.attaches && isMine(rights, row.uploaderMemberId)));

/** Whether the member hides `row` now, or `late`: its uploader, past their time. */
export function mayHide(rights: AttachmentRights, row: AttachmentRow, now: Date): boolean | 'late' {
  if (!mayCorrect(rights, row)) return false;
  if (rights.treats) return true;
  const age = now.getTime() - row.uploadedAt.getTime();
  return age <= ATTACHMENT_RULES.hideHours * HOUR ? true : 'late';
}

/** Whether the member shows hidden `row` again. */
export function mayRestore(rights: AttachmentRights, row: AttachmentRow, now: Date): boolean {
  if (row.hiddenAt === null) return false;
  if (rights.restores) return true;
  return (
    isMine(rights, row.hiddenByMemberId) &&
    (rights.attaches || rights.treats) &&
    now.getTime() - row.hiddenAt.getTime() <= ATTACHMENT_RULES.undoSeconds * 1000
  );
}

/** Those of `ids` that stand in a branch where the member reads visits. */
export async function shownVisits(
  tx: Tx,
  who: ClinicalWho,
  ids: readonly (string | null)[],
): Promise<Set<string>> {
  const named = [...new Set(ids.filter((id): id is string => id !== null))];
  if (named.length === 0) return new Set();
  const rows = await tx
    .select({ id: visit.id, branchId: visit.branchId })
    .from(visit)
    .where(and(inArray(visit.id, named), standing));
  return new Set(rows.filter((r) => mayRead(who, r.branchId)).map((r) => r.id));
}

async function memberNames(
  tx: Tx,
  rows: readonly AttachmentRow[],
): Promise<(id: string | null) => string> {
  const ids = rows.flatMap((r) =>
    r.hiddenByMemberId === null ? [r.uploaderMemberId] : [r.uploaderMemberId, r.hiddenByMemberId],
  );
  const members = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, [...new Set(ids)]));
  return (id) => {
    const member = members.find((m) => m.id === id);
    if (!member) throw new Error('an attachment without its member');
    return member.name;
  };
}

@Injectable()
export class AttachmentViews {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(StoredFiles) private readonly files: StoredFiles,
  ) {}

  /** `rows` of `chart`, in their order, for a member who sees each (`sees`). */
  async of(
    tx: Tx,
    who: ClinicalWho,
    chart: ClinicalChart,
    rows: readonly AttachmentRow[],
    known?: AttachmentRights,
  ): Promise<AttachmentSummary[]> {
    if (rows.length === 0) return [];
    const rights = known ?? (await rightsOn(tx, who, chart));
    const files = await this.files.named(
      tx,
      rows.map((r) => r.fileId),
    );
    const nameOf = await memberNames(tx, rows);
    const visits = await shownVisits(
      tx,
      who,
      rows.map((r) => r.visitId),
    );
    const numbers = await fileNumbersOf(
      tx,
      rows.map((r) => r.fromPatientId),
    );
    return rows.map((row) => {
      const file = files.get(row.fileId);
      if (!file) throw new Error('an attachment without its file');
      // Whether a visit is signed is not told to who does not read it.
      const shown = row.visitId !== null && visits.has(row.visitId);
      return {
        id: row.id,
        type: row.type,
        paperDate: row.paperDate,
        teeth: rights.reads ? [...row.teeth] : [],
        visitId: shown ? row.visitId : null,
        fileName: file.fileName,
        mime: file.mime,
        size: file.size,
        pages: file.pages,
        width: file.width,
        height: file.height,
        uploadedBy: { memberId: row.uploaderMemberId, name: nameOf(row.uploaderMemberId) },
        uploadedAt: row.uploadedAt.toISOString(),
        afterSigning: shown && row.afterSigning,
        fromFileNumber:
          row.fromPatientId === null ? null : (numbers.get(row.fromPatientId) ?? null),
        hidden: hiddenOf(row, nameOf),
        allowed: this.#allowed(rights, row),
        version: row.version,
      };
    });
  }

  #allowed(rights: AttachmentRights, row: AttachmentRow): ClinicalAction[] {
    const now = this.clock.now();
    return [
      ...(mayCorrect(rights, row) ? (['edit_attachment'] as const) : []),
      ...(mayHide(rights, row, now) === true ? (['hide_attachment'] as const) : []),
      ...(mayRestore(rights, row, now) ? (['restore_attachment'] as const) : []),
    ];
  }
}

function hiddenOf(
  row: AttachmentRow,
  nameOf: (id: string | null) => string,
): AttachmentHidden | null {
  if (row.hiddenAt === null || row.hiddenReason === null) return null;
  return {
    reason: row.hiddenReason,
    note: row.hiddenNote,
    byName: nameOf(row.hiddenByMemberId),
    at: row.hiddenAt.toISOString(),
  };
}
