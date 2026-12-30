// A report's draft as its doctor sees it, and as it would be issued now (spec A-08 criteria 19, 20, 33,
// 47, 48; slice A-08-05): how it is reached, what the record offers it, its days and its warnings,
// and the paper with everything it prints. Only the doctor who writes it reaches it: another
// member is answered 404, so a draft's existence is not told.
import { NotFoundException } from '@nestjs/common';
import { leaveOf, missingFields } from '@shifa/clinical-templates/report';
import type { ClinicalAction, Frozen, ReportDraft, SigningChoice } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { ReadAudit, TenantDb } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { type ClinicalChart, clinicalChart, holdChart, printedFields } from '../patients/index.ts';
import type { Signer } from '../print/index.ts';
import { memberOfUser, todayIn, wallClockOf } from '../scheduling/index.ts';
import { recordViewRow } from './chart-access.ts';
import type { DiagnosisLists } from './diagnosis-list.ts';
import { paperFrame } from './document-issue.ts';
import type { PageDeps } from './document-page.ts';
import { branchZone } from './document-paper.ts';
import { numberOfDocument } from './documents-store.ts';
import { Refusal } from './prescription-writes.ts';
import { overlapsOf, prefillOf, warningsOf } from './report-facts.ts';
import { findReport, lockReport, type ReportRow } from './reports-store.ts';
import { type ClinicalWho, mayRead, mayWrite, rolesIn } from './visit-access.ts';
import { findVisit, type VisitRow } from './visit-store.ts';
import { writeView } from './visit-view.ts';

/** The print template a report is issued under. */
export const REPORT_PAGE = { url: 'shifa:print/report', version: 1 } as const;

export interface HeldReport {
  readonly row: ReportRow;
  readonly chart: ClinicalChart;
}

async function reached(tx: Tx, who: ClinicalWho, row: ReportRow | undefined): Promise<HeldReport> {
  const me = await memberOfUser(tx, who.scope.userId);
  if (row === undefined || me === null || row.memberId !== me) throw new NotFoundException();
  // The draft shows the chart as it is now, so reading it needs the key that may be switched off.
  if (!mayRead(who, row.branchId) || !mayWrite(who, row.branchId)) {
    throw new ApiError(403, 'forbidden');
  }
  const roles = rolesIn(who.principal, row.branchId);
  const chart = await clinicalChart(tx, who.scope, roles, row.patientId);
  if (!chart) throw new NotFoundException();
  return { row, chart };
}

export const ownReport = async (tx: Tx, who: ClinicalWho, id: string): Promise<HeldReport> =>
  reached(tx, who, await findReport(tx, id));

/** The same, its chart and its row held until the transaction ends. */
export async function heldReport(tx: Tx, who: ClinicalWho, id: string): Promise<HeldReport> {
  const found = await findReport(tx, id);
  if (!found) throw new NotFoundException();
  await holdChart(tx, found.patientId);
  const row = await lockReport(tx, id);
  // A merge moved it while this waited: the kept chart is held too.
  if (row && row.patientId !== found.patientId) await holdChart(tx, row.patientId);
  return reached(tx, who, row);
}

/** 409 on a chart that takes no writes. */
export function assertActive({ state }: ClinicalChart): void {
  if (state === 'merged') throw new ApiError(409, 'patient_merged');
  if (state === 'archived') throw new ApiError(409, 'patient_archived');
}

interface Deps {
  readonly clock: Clock;
  readonly lists: DiagnosisLists;
}

/** Its visit while the member reads it, else as if written from the chart alone. */
async function visitOf(tx: Tx, who: ClinicalWho, row: ReportRow): Promise<VisitRow | null> {
  const visit = row.visitId === null ? undefined : await findVisit(tx, row.visitId);
  return visit && mayRead(who, visit.branchId) ? visit : null;
}

const allowedOn = (who: ClinicalWho, { row, chart }: HeldReport): ClinicalAction[] => {
  if (row.state !== 'draft' || !mayWrite(who, row.branchId)) return [];
  return chart.state === 'active'
    ? ['edit_report', 'issue_report', 'discard_report']
    : ['discard_report'];
};

export async function reportView(
  tx: Tx,
  { clock, lists }: Deps,
  who: ClinicalWho,
  held: HeldReport,
): Promise<ReportDraft> {
  const { row, chart } = held;
  const { answers, replacesDocumentId: documentId } = row;
  const template = { url: row.templateUrl, version: row.templateVersion };
  const zone = await branchZone(tx, row.branchId);
  const today = todayIn(zone, clock);
  const visit = await visitOf(tx, who, row);
  const prefill = await prefillOf(tx, lists, chart.id, visit);
  const leave = row.kind === 'sick_leave' ? leaveOf(answers) : null;
  const roles = rolesIn(who.principal, row.branchId);
  return {
    id: row.id,
    kind: row.kind,
    patientId: chart.id,
    visit: visit && {
      id: visit.id,
      day: wallClockOf(visit.createdAt, await branchZone(tx, visit.branchId)).date,
      own: visit.doctorMemberId === row.memberId,
    },
    template,
    answers,
    prefill,
    customFields: await printedFields(tx, roles, chart.id, clock.now()),
    leave,
    overlaps: await overlapsOf(tx, who, chart.id, leave),
    warnings: warningsOf(row, prefill, today),
    missing: missingFields({ template, answers }),
    replaces:
      documentId === null ? null : { documentId, number: await numberOfDocument(tx, documentId) },
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    allowed: allowedOn(who, held),
  };
}

/** The paper as it would be issued now; `signing` undefined: the doctor's own default. */
export async function reportPage(
  tx: Tx,
  deps: PageDeps,
  who: ClinicalWho,
  { row, chart }: HeldReport,
  { kind, template, answers, visit, leave, customFields }: ReportDraft,
  signing?: SigningChoice,
): Promise<{ frozen: Frozen; signer: Signer }> {
  const { tenantId } = who.scope;
  const { signer, frame } = await paperFrame(
    tx,
    deps,
    { tenantId, branchId: row.branchId, doctorMemberId: row.memberId, chart },
    { kind: 'report', signing },
  );
  return {
    signer,
    frozen: {
      kind,
      ...frame,
      content: { lines: [], advice: null },
      report: {
        template,
        answers,
        visitDay: visit?.day ?? null,
        ownVisit: visit?.own ?? false,
        leave,
      },
      mouth: null,
      offer: null,
      consent: null,
      diagnosis: null,
      customFields,
      template: { ...REPORT_PAGE },
    },
  };
}

/** The read row of an answer carrying a report: with a visit, its note is offered and so is read. */
export function reportViewRow(
  who: ClinicalWho,
  { row: { visitId }, chart }: HeldReport,
  requestId: string,
): ReadAudit {
  const read = recordViewRow(who, chart.id, 'report', requestId);
  return visitId === null ? read : { ...read, data: { ...read.data, visitId } };
}

/** 409 `stale` with the draft as the server holds it, so no typed word is lost. */
export function staleReport(reportDraft: ReportDraft): Refusal {
  const error = new ApiError(409, 'stale');
  error.figures = { reportDraft };
  return new Refusal(error);
}

/**
 * Runs `work` on a report; a refusal that carries the patient's words is a read of them, so its row
 * is committed before it is thrown (prescription-writes.ts).
 */
export async function settledReport<T>(
  tenants: TenantDb,
  who: ClinicalWho,
  requestId: string,
  work: (tx: Tx) => Promise<{ answer: T | Refusal; held: HeldReport }>,
): Promise<T> {
  const answer = await tenants.run(who.scope, async (tx) => {
    const done = await work(tx);
    if (done.answer instanceof Refusal) {
      await writeView(tx, who, reportViewRow(who, done.held, requestId));
    }
    return done.answer;
  });
  if (answer instanceof Refusal) throw answer.error;
  return answer;
}
