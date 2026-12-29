// The mouth on paper and in the patient's app (spec B-01b criteria 6, 11–13, 18; OD-334; slice
// B-01-06; the B-01 screen contract's print and «ما يراه المريض» rows).
// * Both are looked at first. A preview answers the `versions` of the teeth it was made of, and the
//   press sends them back: 409 `stale` when somebody recorded since.
// * The paper is a document of its own kind (`dental_chart`), numbered and frozen like the others; it
//   never reaches the app. The patient's way is `MouthCopy` alone, one for the chart: a later visit's
//   replaces it.
// * What is sent is what signed visits wrote. While two merged charts disagree neither is made (409
//   `teeth_unsettled`).
// * No path or query says whose mouth it is or what is in it.
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { PageData, SigningOffer } from './clinical-documents.ts';
import { ClinicalChartParams } from './clinical-history.ts';
import { IssuedDocument, Release } from './clinical-release-shapes.ts';
import { WithdrawSummaryRequest } from './clinical-releases.ts';
import { TOOTH_COUNT, ToothVersion } from './clinical-teeth-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { MouthCopy } from './mouth-copy.ts';
import { SigningChoice } from './my-print-profile.ts';
import { PageImages } from './page-images.ts';

/** Of the teeth that were looked at; one that is not named is at 0. */
const Versions = z
  .array(ToothVersion)
  .max(TOOTH_COUNT + 1)
  .refine((all) => new Set(all.map((v) => v.tooth)).size === all.length);

/** `day`: today or an earlier one; `branchId`: whose letterhead. */
const asked = { day: RealDate.refine((day) => day >= '1900-01-01'), branchId: z.uuid() };
export const PreviewTeethRequest = z.strictObject(asked).meta({ id: 'PreviewTeethRequest' });
export type PreviewTeethRequest = z.infer<typeof PreviewTeethRequest>;
export const TeethPreview = z
  .object({
    /** Of the kind `dental_chart`, without a number. */
    page: PageData,
    /** Null while the files cannot be read. */
    images: PageImages.nullable(),
    signing: SigningOffer,
    versions: z.array(ToothVersion),
  })
  .meta({ id: 'TeethPreview' });
export type TeethPreview = z.infer<typeof TeethPreview>;
export const IssueTeethRequest = z
  .strictObject({ ...asked, commandId: z.uuid(), versions: Versions, signing: SigningChoice })
  .meta({ id: 'IssueTeethRequest' });
export type IssueTeethRequest = z.infer<typeof IssueTeethRequest>;

/** What the patient would get now; nothing is kept. */
export const TeethCopyPreview = z
  .object({ copy: MouthCopy, versions: z.array(ToothVersion) })
  .meta({ id: 'TeethCopyPreview' });
export type TeethCopyPreview = z.infer<typeof TeethCopyPreview>;
export const SendTeethRequest = z
  .strictObject({
    commandId: z.uuid(),
    /** Of the chart's release (`VisitRelease.teeth`); 0: never sent. */
    expectVersion: z.int().min(0),
    versions: Versions,
  })
  .meta({ id: 'SendTeethRequest' });
export type SendTeethRequest = z.infer<typeof SendTeethRequest>;

// ---- Routes ----

export const clinicalTeethPreview = defineContract({
  operationId: 'clinicalTeethPreview',
  method: 'POST',
  path: '/clinical/patients/:id/teeth/preview',
  summary:
    'The mouth of a day as it would be printed, by a dentist (writes one `dental.chart_viewed` audit row)',
  // 403 `forbidden`: no verified dentist, or without the notes or the papers in the branch; 400
  // `validation_failed` (`future_date`); 409 `teeth_unsettled`, `patient_archived`,
  // `patient_merged`; 429 `rate_limited`.
  request: { params: ClinicalChartParams, body: PreviewTeethRequest },
  responses: { 200: TeethPreview, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const clinicalTeethIssue = defineContract({
  operationId: 'clinicalTeethIssue',
  method: 'POST',
  path: '/clinical/patients/:id/teeth/issue',
  summary: 'Issue the mouth of a day as a numbered document, which nothing recorded later changes',
  // As the preview; also 400 `no_signature_image`; 409 `stale` (recorded since the preview: look
  // again), `command_id_taken`.
  request: { params: ClinicalChartParams, body: IssueTeethRequest },
  responses: { 200: IssuedDocument, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const clinicalTeethCopyPreview = defineContract({
  operationId: 'clinicalTeethCopyPreview',
  method: 'POST',
  path: '/clinical/visits/:id/release/teeth/preview',
  summary:
    'The mouth in the patient’s words, from one’s own signed visit (writes one `dental.chart_viewed` audit row)',
  // 409 `not_signed`, `patient_archived`, `teeth_unsettled`; 403 `forbidden`: another doctor's
  // visit, or no verified dentist's; 404 also: nothing recorded in the mouth.
  request: { params: VisitParams },
  responses: { 200: TeethCopyPreview, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalTeethSend = defineContract({
  operationId: 'clinicalTeethSend',
  method: 'PUT',
  path: '/clinical/visits/:id/release/teeth',
  summary: 'Send the mouth to the patient, in place of the one they have',
  // As the preview; also 409 `stale` (recorded since the preview, or somebody else sent),
  // `command_id_taken`.
  request: { params: VisitParams, body: SendTeethRequest },
  responses: { 200: Release, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalTeethWithdraw = defineContract({
  operationId: 'clinicalTeethWithdraw',
  method: 'POST',
  path: '/clinical/visits/:id/release/teeth/withdraw',
  summary: 'Take the sent mouth back',
  // 409 `stale` (also when none was sent), `not_signed`, `command_id_taken`; 403 `forbidden`.
  request: { params: VisitParams, body: WithdrawSummaryRequest },
  responses: { 200: Release, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
