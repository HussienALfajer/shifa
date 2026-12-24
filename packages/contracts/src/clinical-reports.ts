// «التقارير» (spec A-08 criteria 19–21, 33, 47, 48, 50; slice A-08-05; the screen contract's rows).
// * A report is a draft of the doctor who writes it, from a visit they may read or from the chart
//   alone, saved whole over the version it was typed on. Nobody else opens it.
// * Issuing it writes a numbered document whose content never changes; that document is read,
//   printed and cancelled by the routes of every document (clinical-documents.ts, clinical-prints.ts),
//   and cancelling «مع بديل» answers with the draft of the replacement.
// * No path or query says whose report it is or what it says.
import { z } from 'zod';
import { PageData, SigningOffer } from './clinical-documents.ts';
import { ClinicalChartParams } from './clinical-history.ts';
import { AlertChip } from './clinical-history-shapes.ts';
import { AllergyRecordState } from './clinical-prescription-shapes.ts';
import { ExpectVersionQuery, SeenAllergy } from './clinical-prescriptions.ts';
import { IssuedDocument, releaseOffer } from './clinical-release-shapes.ts';
import { REPORT_RULES, ReportDraft, ReportKind } from './clinical-report-shapes.ts';
import { PatientHead } from './clinical-shapes.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { SigningChoice } from './my-print-profile.ts';
import { PageImages } from './page-images.ts';

export const ReportParams = z.object({ id: z.uuid() }).meta({ id: 'ReportParams' });

export const AddReportRequest = z
  .strictObject({
    commandId: z.uuid(),
    kind: ReportKind,
    /** A visit of the same patient that the member may read; without it, from the chart. */
    visitId: z.uuid().optional(),
    /** One's own cancelled report of this kind: its answers start the new one. */
    replacesDocumentId: z.uuid().optional(),
  })
  .refine((b) => b.visitId === undefined || b.replacesDocumentId === undefined, {
    path: ['visitId'],
  })
  .meta({ id: 'AddReportRequest' });
export type AddReportRequest = z.infer<typeof AddReportRequest>;

export const ReportAnswerInput = z
  .strictObject({
    linkId: z.string().min(1).max(64),
    text: z
      .string()
      .trim()
      // PostgreSQL JSON holds no NUL character and no half of a surrogate pair.
      .refine((t) => !t.includes('\u0000') && t.isWellFormed())
      .refine((t) => t.length <= REPORT_RULES.textMax, { params: { reason: 'section_too_long' } }),
  })
  .meta({ id: 'ReportAnswerInput' });

export const SaveReportRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    /** All of them; an empty one is as if it was not sent. */
    answers: z
      .array(ReportAnswerInput)
      .max(REPORT_RULES.answersMax)
      .refine((a) => new Set(a.map((x) => x.linkId)).size === a.length),
  })
  .meta({ id: 'SaveReportRequest' });
export type SaveReportRequest = z.infer<typeof SaveReportRequest>;

/** The draft with what its page keeps in view, and the paper as it would be issued now. */
export const ReportPage = z
  .object({
    report: ReportDraft,
    patient: PatientHead,
    /** Every chip of the chart. */
    alerts: z.array(AlertChip),
    /** Without a number; drawn again in the browser as the doctor types. */
    page: PageData,
    /** Null while the files cannot be read. */
    images: PageImages.nullable(),
    signing: SigningOffer,
    ...releaseOffer,
  })
  .meta({ id: 'ReportPage' });
export type ReportPage = z.infer<typeof ReportPage>;

/** The chart's allergies as `prefill` had them on the screen. */
export const SeenAllergies = z
  .strictObject({ state: AllergyRecordState, allergies: z.array(SeenAllergy).max(500) })
  .meta({ id: 'SeenAllergies' });
export type SeenAllergies = z.infer<typeof SeenAllergies>;

export const IssueReportRequest = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.int().min(1),
    signing: SigningChoice,
    /** With a referral, always: a letter goes out only over the allergies its doctor read. */
    seen: SeenAllergies.optional(),
    /** «يظهر في تطبيق المريض» (A-11b-03), for `clinical.release`; absent: as `appDefault`. */
    showInApp: z.boolean().optional(),
  })
  .meta({ id: 'IssueReportRequest' });
export type IssueReportRequest = z.infer<typeof IssueReportRequest>;

export const ReportAddresseesQuery = z
  .object({ kind: ReportKind })
  .meta({ id: 'ReportAddresseesQuery' });
export const ReportAddressees = z
  .object({ items: z.array(z.string()).max(REPORT_RULES.addresseesMax) })
  .meta({ id: 'ReportAddressees' });
export type ReportAddressees = z.infer<typeof ReportAddressees>;

// ---- Routes ----

export const clinicalReportAdd = defineContract({
  operationId: 'clinicalReportAdd',
  method: 'POST',
  path: '/clinical/patients/:id/reports',
  summary:
    'Begin a report from a visit or the chart, or go on with one’s open draft of that kind there (writes one `clinical.chart_viewed` audit row)',
  // 409 `patient_archived`, `patient_merged`, `command_id_taken`; 404 for a visit not of this patient
  // or not the member's to read, and for a document that is not their own report of this kind or that
  // stands; 400 `replace_not_allowed` (cancelled as another patient's); 403 `forbidden` without an
  // active branch or the right to write in it; 409 `document_issued` with `documentId`: replaced
  // already.
  request: { params: ClinicalChartParams, body: AddReportRequest },
  responses: { 200: ReportDraft, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalReportGet = defineContract({
  operationId: 'clinicalReportGet',
  method: 'GET',
  path: '/clinical/reports/:id',
  summary: 'One’s own report’s draft (writes one `clinical.chart_viewed` audit row)',
  // 409 `document_issued` with `documentId`: open the document; 429 `rate_limited`.
  request: { params: ReportParams },
  responses: { 200: ReportPage, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const clinicalReportSave = defineContract({
  operationId: 'clinicalReportSave',
  method: 'PUT',
  path: '/clinical/reports/:id',
  summary: 'Save the draft whole over the version it was typed on',
  // 409 `stale` with the server's `reportDraft`, so no typed word is lost (never for the text the
  // server holds already), `document_issued` with `documentId`, `patient_archived`; 400
  // `validation_failed` (`days_range`, `day_range`, `unknown_link_id`, `section_too_long`).
  request: { params: ReportParams, body: SaveReportRequest },
  responses: { 200: ReportDraft, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalReportDiscard = defineContract({
  operationId: 'clinicalReportDiscard',
  method: 'DELETE',
  path: '/clinical/reports/:id',
  summary: 'Delete one’s own draft',
  // 409 `stale`, `document_issued`.
  request: { params: ReportParams, query: ExpectVersionQuery },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalReportIssue = defineContract({
  operationId: 'clinicalReportIssue',
  method: 'POST',
  path: '/clinical/reports/:id/issue',
  summary:
    'Issue one’s own report: a number, frozen content; issued already, it answers its document',
  // 400 `validation_failed` with `missing_required` for each field it still needs, `no_signature_image`;
  // 409 `stale` with `reportDraft`, also of the same version: a referral's chart has other allergies
  // now than those `seen`; `patient_archived`, `command_id_taken`; 403 `forbidden` (`showInApp`
  // without `clinical.release`); 429 `rate_limited`.
  request: { params: ReportParams, body: IssueReportRequest },
  responses: { 200: IssuedDocument, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const meReportAddressees = defineContract({
  operationId: 'meReportAddressees',
  method: 'GET',
  path: '/me/report-addressees',
  summary: 'To whom the doctor last addressed reports of a kind (of a sick leave: the employers)',
  request: { query: ReportAddresseesQuery },
  responses: { 200: ReportAddressees },
});
