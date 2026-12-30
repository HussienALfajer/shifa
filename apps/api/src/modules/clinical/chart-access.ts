// Who reads and writes a chart's clinical record outside a visit (spec A-07 Permissions, criteria 28,
// 29; slice A-07-05): `clinical.notes.view` through any role of the clinic, and the chart visible
// ("my patients only", A-03 criterion 11; 404 otherwise). The history, the problem list and the
// vitals trend are the patient's, so they are the same in every branch; the visits themselves are
// shown by the branch they were in (timeline.ts). A merged chart's id reads the kept chart and
// takes no write. Every read writes one `clinical.chart_viewed` row naming the part read.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { ReadAudit, TenantDb } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { clinicRoles } from '../appointments/index.ts';
import { type ClinicalChart, clinicalChart, holdChart } from '../patients/index.ts';
import type { ClinicalWho } from './visit-access.ts';
import { writeView } from './visit-view.ts';

/** The parts of a chart its read rows name. */
export type ChartPart =
  | 'alerts'
  | 'summary'
  | 'timeline'
  | 'history'
  | 'history_revisions'
  | 'problems'
  | 'attachments'
  | 'last_prescription'
  | 'report';

const rolesOf = (who: ClinicalWho) => [...new Set(clinicRoles(who.principal))].sort();

/**
 * The chart the member may see, or 404; 403 for a member whose `clinical.notes.view` was switched
 * off, as on a visit. A chart is in no branch, so every role counts: one who is a doctor anywhere
 * is limited by "my patients only", also where they assist.
 */
export async function visibleRecord(tx: Tx, who: ClinicalWho, id: string): Promise<ClinicalChart> {
  if (!who.permissions.holds(who.principal, 'clinical.notes.view')) {
    throw new ApiError(403, 'forbidden');
  }
  const chart = await clinicalChart(tx, who.scope, rolesOf(who), id);
  if (!chart) throw new NotFoundException();
  return chart;
}

/**
 * The same, following merges to the kept chart: a merged one holds nothing, so a screen opened
 * before the merge must not read as "none".
 */
export async function keptRecord(tx: Tx, who: ClinicalWho, id: string): Promise<ClinicalChart> {
  let chart = await visibleRecord(tx, who, id);
  while (chart.mergedInto) chart = await visibleRecord(tx, who, chart.mergedInto.id);
  return chart;
}

/** The chart held for a write of its record: 409 once archived or merged. */
export async function writableRecord(tx: Tx, who: ClinicalWho, id: string): Promise<ClinicalChart> {
  await holdChart(tx, id);
  const chart = await visibleRecord(tx, who, id);
  if (chart.state === 'merged') throw new ApiError(409, 'patient_merged');
  if (chart.state === 'archived') throw new ApiError(409, 'patient_archived');
  return chart;
}

/** Whether the member changes the history of a chart they see (never in a support session). */
export const mayEditHistory = (who: ClinicalWho, chart: ClinicalChart): boolean =>
  chart.state === 'active' &&
  who.principal.support === undefined &&
  who.permissions.holds(who.principal, 'clinical.intake.write');

/** Whether the member writes as a doctor on it: confirms items, resolves problems. */
export const mayConfirm = (who: ClinicalWho, chart: ClinicalChart): boolean =>
  chart.state === 'active' &&
  who.principal.support === undefined &&
  who.permissions.holds(who.principal, 'clinical.notes.write');

export const recordViewRow = (
  who: ClinicalWho,
  chartId: string,
  part: ChartPart,
  requestId: string,
): ReadAudit => readRow(who, chartId, requestId, 'clinical.chart_viewed', { part });

/** The same for a gallery that shows the hidden files too. */
export const recordHiddenRow = (who: ClinicalWho, chartId: string, requestId: string): ReadAudit =>
  readRow(who, chartId, requestId, 'clinical.chart_viewed', {
    part: 'attachments',
    hidden: 'included',
  });

/** The row of one opening of an attachment's file (criterion 24). */
export const fileOpenedRow = (
  who: ClinicalWho,
  chartId: string,
  attachmentId: string,
  requestId: string,
): ReadAudit => readRow(who, chartId, requestId, 'clinical.attachment_opened', { attachmentId });

/** The row of one opening of an issued document, on the screen or as its PDF (A-08 criterion 35). */
export const documentOpenedRow = (
  who: ClinicalWho,
  chartId: string,
  documentId: string,
  requestId: string,
  part?: 'file',
): ReadAudit =>
  readRow(who, chartId, requestId, 'clinical.document_opened', {
    documentId,
    ...(part ? { part } : {}),
  });

/** The row of one reading of the dental chart, whole or in part, in a visit or not (B-01-02). */
export const mouthViewRow = (
  who: ClinicalWho,
  chartId: string,
  visitId: string | null,
  requestId: string,
): ReadAudit =>
  readRow(who, chartId, requestId, 'dental.chart_viewed', visitId === null ? {} : { visitId });

/** The same of its plans, all of them or one (B-02-02). */
export const plansViewRow = (
  who: ClinicalWho,
  chartId: string,
  requestId: string,
  planId?: string,
  /**
   * `desk_plans`: as reception reads them, without the chart; `plan_answers`: in its list (B-02-04);
   * `plan_account`: its money alone, `reviews`: in «حسابات تحتاج مراجعة» (B-02-07).
   */
  part: 'plans' | 'desk_plans' | 'plan_answers' | 'plan_account' | 'reviews' = 'plans',
): ReadAudit =>
  readRow(who, chartId, requestId, 'dental.chart_viewed', {
    part,
    ...(planId === undefined ? {} : { planId }),
  });

/** The same of its consents, all of them or one (B-02-09); `page`: by the patient, on the page they sign. */
export const consentsViewRow = (
  who: ClinicalWho,
  chartId: string,
  requestId: string,
  consentId?: string,
  part: 'consents' | 'consent_page' = 'consents',
): ReadAudit =>
  readRow(who, chartId, requestId, 'dental.chart_viewed', {
    part,
    ...(consentId === undefined ? {} : { consentId }),
  });

function readRow(
  who: ClinicalWho,
  chartId: string,
  requestId: string,
  event: ReadAudit['event'],
  what: Readonly<Record<string, string>>,
): ReadAudit {
  const grantId = who.principal.support?.grantId;
  const { branchId } = who.scope;
  return {
    event,
    targetId: chartId,
    requestId,
    data: {
      ...what,
      roles: rolesOf(who),
      ...(branchId ? { branchId } : {}),
      ...(grantId === undefined ? {} : { grantId }),
    },
  };
}

/**
 * Runs `read` and writes `row`, its audit row: in the read's transaction, so a failed read writes
 * none; a support session's READ ONLY one cannot hold it, so there it follows the read before the
 * answer is sent, and failing to write it fails the request.
 */
export async function auditedRead<T>(
  tenants: TenantDb,
  who: ClinicalWho,
  read: (tx: Tx) => Promise<{ answer: T; row: ReadAudit }>,
): Promise<T> {
  return auditedReads(tenants, who, async (tx) => {
    const { answer, row } = await read(tx);
    return { answer, rows: [row] };
  });
}

/** The same of a list over several charts, a row for each. */
export async function auditedReads<T>(
  tenants: TenantDb,
  who: ClinicalWho,
  read: (tx: Tx) => Promise<{ answer: T; rows: readonly ReadAudit[] }>,
): Promise<T> {
  const support = who.scope.readOnly === true;
  const { answer, rows } = await tenants.run(who.scope, async (tx) => {
    const done = await read(tx);
    if (!support) for (const row of done.rows) await writeView(tx, who, row);
    return done;
  });
  if (support) for (const row of rows) await tenants.recordRead(who.scope, row);
  return answer;
}
