// Attaching files to the chart (spec A-07 criteria 2, 22, 25, 53, 54; OD-231; slice A-07-09; the
// screen contract's «إرفاق ملف» and gallery rows). The file is sent first (`files.ts`); its
// `fileId` is attached here once.
// * `clinical.attachments.upload` attaches; without `clinical.notes.view` a member sees only what
//   they attached themselves, and never opens a file.
// * An attachment is corrected and hidden, never deleted: by who attached it (hiding, within
//   `hideHours`) or a doctor treating the patient. The clinic's `clinical.setup.manage` sees the
//   hidden ones and restores them; who hid one may take that back within `undoSeconds`.
// * A merged chart's id leads to the kept chart's attachments; it takes no write.
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { AttachmentSummary, AttachmentType, HideReason } from './clinical-attachment-shapes.ts';
import { ClinicalChartParams } from './clinical-history.ts';
import { ClinicalAction } from './clinical-shapes.ts';
import { TaggedTeeth } from './clinical-teeth-shapes.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { FileLink } from './files.ts';

export const ATTACHMENT_RULES = {
  noteMax: 200,
  /** How long its uploader may hide one. */
  hideHours: 24,
  /** «تراجع» after hiding. */
  undoSeconds: 10,
  /** The visits offered besides today's. */
  lastVisits: 5,
  paperDateMin: '1900-01-01',
} as const;

const PaperDate = RealDate.refine((day) => day >= ATTACHMENT_RULES.paperDateMin);
export const AttachmentParams = z.object({ id: z.uuid() }).meta({ id: 'AttachmentParams' });

/** A visit to link the file to. Without `clinical.notes.view` only the id is given. */
export const AttachVisit = z
  .object({
    id: z.uuid(),
    startedAt: z.iso.datetime().nullable(),
    doctorName: z.string().nullable(),
  })
  .meta({ id: 'AttachVisit' });
export type AttachVisit = z.infer<typeof AttachVisit>;

export const AttachContext = z
  .object({
    /** Newest first: today's and the last `lastVisits` the member reads; else today's alone. */
    visits: z.array(AttachVisit),
    /** Files sent to the chart in the last 24 hours, and the most it takes. */
    todayCount: z.int().min(0),
    dailyLimit: z.int().min(1),
  })
  .meta({ id: 'AttachContext' });
export type AttachContext = z.infer<typeof AttachContext>;

export const AttachRequest = z
  .strictObject({
    commandId: z.uuid(),
    fileId: z.uuid(),
    type: AttachmentType,
    paperDate: PaperDate,
    /**
     * Absent: the visit of the patient's appointment in the room now, opened if it has none
     * (criterion 2). Null: the chart, with no visit.
     */
    visitId: z.uuid().nullable().optional(),
    /** The teeth it shows (B-01-06); only by who reads the notes. */
    teeth: TaggedTeeth.optional(),
  })
  .meta({ id: 'AttachRequest' });
export type AttachRequest = z.infer<typeof AttachRequest>;

/** Only what changes; a null `visitId` takes it off its visit. */
export const ChangeAttachmentRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    type: AttachmentType.optional(),
    paperDate: PaperDate.optional(),
    visitId: z.uuid().nullable().optional(),
    /** All of them; empty: none. */
    teeth: TaggedTeeth.optional(),
  })
  .meta({ id: 'ChangeAttachmentRequest' });
export type ChangeAttachmentRequest = z.infer<typeof ChangeAttachmentRequest>;

export const HideAttachmentRequest = z
  .strictObject({
    reason: HideReason,
    note: z
      .string()
      .trim()
      .min(1)
      .max(ATTACHMENT_RULES.noteMax)
      .refine((t) => !t.includes('\u0000'))
      .optional(),
  })
  .refine((b) => b.reason !== 'other' || b.note !== undefined, {
    path: ['note'],
    params: { reason: 'missing_note' },
  })
  .meta({ id: 'HideAttachmentRequest' });
export type HideAttachmentRequest = z.infer<typeof HideAttachmentRequest>;

export const AttachmentsQuery = z
  .object({ type: AttachmentType.optional(), includeHidden: z.stringbool().optional() })
  .meta({ id: 'AttachmentsQuery' });
export type AttachmentsQuery = z.infer<typeof AttachmentsQuery>;

export const AttachmentList = z
  .object({
    /** Newest first. */
    items: z.array(AttachmentSummary),
    /** Of the whole chart, whatever `type`; null without `view_hidden`. */
    hiddenCount: z.int().min(0).nullable(),
    /** `attach`, `view_hidden`. */
    allowed: z.array(ClinicalAction),
  })
  .meta({ id: 'AttachmentList' });
export type AttachmentList = z.infer<typeof AttachmentList>;

export const clinicalAttachContext = defineContract({
  operationId: 'clinicalAttachContext',
  method: 'GET',
  path: '/clinical/patients/:id/attach-context',
  summary: 'What the attach form needs: the visits to link to and the day’s count',
  request: { params: ClinicalChartParams },
  responses: { 200: AttachContext, 404: ErrorEnvelope },
});

export const clinicalAttach = defineContract({
  operationId: 'clinicalAttach',
  method: 'POST',
  path: '/clinical/patients/:id/attachments',
  summary: 'Attach a sent file to the chart, with its type, date and perhaps its visit',
  // 404 `not_found` (the chart, or a visit not of it or not the member's to read), `file_not_found`
  // (not theirs, expired, attached already or sent for another chart); 400 `validation_failed`
  // (`paper_date_future`, `unknown_tooth`, `teeth_not_allowed`); 409 `patient_archived`, `patient_merged`, `command_id_taken`.
  request: { params: ClinicalChartParams, body: AttachRequest },
  responses: { 200: AttachmentSummary, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalAttachments = defineContract({
  operationId: 'clinicalAttachments',
  method: 'GET',
  path: '/clinical/patients/:id/attachments',
  summary: 'The chart’s attachments, newest first; without the notes, one’s own alone',
  // 400 `validation_failed` (`include_hidden_not_allowed`).
  request: { params: ClinicalChartParams, query: AttachmentsQuery },
  responses: { 200: AttachmentList, 404: ErrorEnvelope },
});

export const clinicalAttachmentThumbnail = defineContract({
  operationId: 'clinicalAttachmentThumbnail',
  method: 'GET',
  path: '/clinical/attachments/:id/thumbnail',
  summary: 'An image’s small picture (never kept by the browser: hold it in memory)',
  // 404 also for a PDF.
  request: { params: AttachmentParams },
  produces: ['image/jpeg'],
  responses: { 200: null, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const clinicalAttachmentLink = defineContract({
  operationId: 'clinicalAttachmentLink',
  method: 'POST',
  path: '/clinical/attachments/:id/link',
  summary: 'A link that opens the file (writes one `clinical.attachment_opened` audit row)',
  request: { params: AttachmentParams },
  responses: { 200: FileLink, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const clinicalAttachmentChange = defineContract({
  operationId: 'clinicalAttachmentChange',
  method: 'PATCH',
  path: '/clinical/attachments/:id',
  summary: 'Correct an attachment’s type, date or visit',
  // 403 `forbidden`: neither its uploader nor a doctor of the patient; 409 `stale`,
  // `patient_archived`; 400 and 404 as for attaching.
  request: { params: AttachmentParams, body: ChangeAttachmentRequest },
  responses: { 200: AttachmentSummary, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalAttachmentHide = defineContract({
  operationId: 'clinicalAttachmentHide',
  method: 'POST',
  path: '/clinical/attachments/:id/hide',
  summary: 'Hide an attachment made by mistake, with a reason',
  // 403 `forbidden`, with `accessReason: hide_window_passed` for its uploader after `hideHours`.
  request: { params: AttachmentParams, body: HideAttachmentRequest },
  responses: { 200: AttachmentSummary, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalAttachmentRestore = defineContract({
  operationId: 'clinicalAttachmentRestore',
  method: 'POST',
  path: '/clinical/attachments/:id/restore',
  summary: 'Show a hidden attachment again',
  // 403 `forbidden`: without `clinical.setup.manage`, later than `undoSeconds` after hiding it.
  request: { params: AttachmentParams },
  responses: { 200: AttachmentSummary, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
