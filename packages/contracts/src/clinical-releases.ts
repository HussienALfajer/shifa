// «ما يراه المريض» (spec A-11b criteria 21 to 24, 53 to 56, 70; OD-276; slice A-11b-03; the screen
// contract's `A11bRelease` and `A11bIssue` rows): what the clinic lets the patient see of a visit in
// the Shifa app.
// * An issued paper appears by itself under the owner's kinds, unless its doctor unticks it; the
//   visit's summary and each attachment only by a doctor's press. Whatever was shown can be hidden.
// * The summary holds what the doctor sent, nothing of the note itself. The draft is prepared from
//   the signed visit's diagnoses, plan and follow-up, and is kept only once it is sent.
// * No path or query says whose it is or what it says.
// The clinic's owner may also take back what a doctor who left, or lost the right, had released.
import { z } from 'zod';
import { AttachmentParams } from './clinical-attachments.ts';
import { DocumentParams } from './clinical-documents.ts';
import {
  IssuedDocument,
  PatientAppAccount,
  Release,
  ReleasedAttachment,
  ReleasedTeeth,
} from './clinical-release-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();

export const RELEASE_RULES = { summaryMax: 1000, olderMax: 50 } as const;

/** No control character but a new line and a tab, nor half of a surrogate pair. */
const summaryText = z
  .string()
  .trim()
  .refine((text) => !/[\p{Cc}\p{Cs}]/u.test(text.replace(/[\n\t]/g, '')));

/** «ما وجدناه», «ما عليك فعله», «المتابعة», before the doctor corrects them. */
export const VisitSummaryDraft = z
  .object({ found: z.string(), todo: z.string(), followUp: z.string() })
  .meta({ id: 'VisitSummaryDraft' });
export type VisitSummaryDraft = z.infer<typeof VisitSummaryDraft>;

export const SentSummary = z
  .object({ found: z.string(), todo: z.string(), followUp: z.string(), release: Release })
  .meta({ id: 'SentSummary' });
export type SentSummary = z.infer<typeof SentSummary>;

export const VisitRelease = z
  .object({
    /** The texts as they were last sent; null: never sent. */
    summary: SentSummary.nullable(),
    /** This visit's documents, newest first. */
    documents: z.array(IssuedDocument),
    /** The chart's attachments that are not hidden, newest first. */
    attachments: z.array(ReleasedAttachment),
    /** The chart's other documents from before the clinic's app began, newest first, 50 at most. */
    older: z.array(IssuedDocument),
    account: PatientAppAccount,
    /** The last addendum written after the summary the patient sees, which the doctor checks. */
    addendumAfter: Stamp.nullable(),
    /**
     * «مخطط الأسنان» (B-01-06); null: nothing that a signed visit recorded, or a member who does not
     * read the whole chart.
     */
    teeth: ReleasedTeeth.nullable(),
  })
  .meta({ id: 'VisitRelease' });
export type VisitRelease = z.infer<typeof VisitRelease>;

export const SendSummaryRequest = z
  .strictObject({
    commandId: z.uuid(),
    found: summaryText,
    todo: summaryText,
    followUp: summaryText,
    /** 0: not sent before. */
    expectVersion: z.int().min(0),
  })
  .refine((b) => b.found.length + b.todo.length + b.followUp.length <= RELEASE_RULES.summaryMax, {
    path: ['found'],
    params: { reason: 'too_long' },
  })
  .refine((b) => b.found !== '' || b.todo !== '' || b.followUp !== '', {
    path: ['found'],
    params: { reason: 'missing_required' },
  })
  .meta({ id: 'SendSummaryRequest' });
export type SendSummaryRequest = z.infer<typeof SendSummaryRequest>;

export const WithdrawSummaryRequest = z
  .strictObject({ commandId: z.uuid(), expectVersion: z.int().min(1) })
  .meta({ id: 'WithdrawSummaryRequest' });
export type WithdrawSummaryRequest = z.infer<typeof WithdrawSummaryRequest>;

export const SetReleaseRequest = z
  .strictObject({ commandId: z.uuid(), shown: z.boolean(), expectVersion: z.int().min(0) })
  .meta({ id: 'SetReleaseRequest' });
export type SetReleaseRequest = z.infer<typeof SetReleaseRequest>;

// ---- Routes ----

export const clinicalVisitRelease = defineContract({
  operationId: 'clinicalVisitRelease',
  method: 'GET',
  path: '/clinical/visits/:id/release',
  summary: 'What the patient sees of a visit (writes one `clinical.visit_viewed` audit row)',
  request: { params: VisitParams },
  responses: { 200: VisitRelease, 404: ErrorEnvelope },
});

export const clinicalSummaryDraft = defineContract({
  operationId: 'clinicalSummaryDraft',
  method: 'POST',
  path: '/clinical/visits/:id/release/draft',
  summary:
    'The summary prepared from one’s own signed visit: its diagnoses, plan and follow-up; nothing is kept',
  // 409 `not_signed`; 403 `forbidden`: another doctor's visit. May be over the limit of a send.
  request: { params: VisitParams },
  responses: { 200: VisitSummaryDraft, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalSummarySend = defineContract({
  operationId: 'clinicalSummarySend',
  method: 'PUT',
  path: '/clinical/visits/:id/release/summary',
  summary: 'Send the visit’s summary to the patient, or replace the one sent',
  // 400 `validation_failed` (`too_long`: over 1,000 characters together; `missing_required`: all
  // three empty); 409 `stale` (who changed it and when), `not_signed`, `command_id_taken`; 403
  // `forbidden`: another doctor's visit.
  request: { params: VisitParams, body: SendSummaryRequest },
  responses: { 200: Release, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalSummaryWithdraw = defineContract({
  operationId: 'clinicalSummaryWithdraw',
  method: 'POST',
  path: '/clinical/visits/:id/release/summary/withdraw',
  summary: 'Take the sent summary back',
  // 409 `stale` (also when none was sent), `not_signed`, `command_id_taken`; 403 `forbidden`: another
  // doctor's visit.
  request: { params: VisitParams, body: WithdrawSummaryRequest },
  responses: { 200: Release, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalDocumentRelease = defineContract({
  operationId: 'clinicalDocumentRelease',
  method: 'PUT',
  path: '/clinical/documents/:id/release',
  summary: 'Show one’s own document to the patient, or hide it',
  // 409 `stale`, `command_id_taken`, `already_cancelled` (cancelled as another patient's: never
  // shown again); 403 `forbidden`: another doctor's document, or a `dental_chart` (its way to the
  // patient is clinical-teeth-papers.ts).
  request: { params: DocumentParams, body: SetReleaseRequest },
  responses: { 200: Release, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalAttachmentRelease = defineContract({
  operationId: 'clinicalAttachmentRelease',
  method: 'PUT',
  path: '/clinical/attachments/:id/release',
  summary: 'Show an attachment to the patient, or hide it; by a doctor treating them',
  // 409 `stale`, `file_hidden` (hidden in the chart), `command_id_taken`, `patient_archived`; 403
  // `forbidden`: a doctor who does not treat the patient.
  request: { params: AttachmentParams, body: SetReleaseRequest },
  responses: { 200: Release, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
