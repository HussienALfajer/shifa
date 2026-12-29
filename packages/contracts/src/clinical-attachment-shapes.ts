// An attachment of the chart (spec A-07 criteria 22, 25, 53, 54; slice A-07-09), apart from the
// routes so a visit and the timeline carry it too. The file's own name travels here only: never in
// a URL, a log or an audit row.
import { z } from 'zod';
import { ClinicalAction } from './clinical-shapes.ts';
import { ToothNumber } from './clinical-teeth-shapes.ts';
import { FileType } from './files.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const AttachmentType = z
  .enum(['lab_result', 'outside_report', 'film_photo', 'photo', 'other'])
  .meta({ id: 'AttachmentType' });
export type AttachmentType = z.infer<typeof AttachmentType>;

/** Why one was hidden; `other` comes with words. */
export const HideReason = z
  .enum(['other_patient', 'duplicate', 'unreadable', 'other'])
  .meta({ id: 'HideReason' });
export type HideReason = z.infer<typeof HideReason>;

export const AttachmentUploader = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'AttachmentUploader' });

export const AttachmentHidden = z
  .object({ reason: HideReason, note: z.string().nullable(), byName: z.string(), at: Stamp })
  .meta({ id: 'AttachmentHidden' });
export type AttachmentHidden = z.infer<typeof AttachmentHidden>;

export const AttachmentSummary = z
  .object({
    id: z.uuid(),
    type: AttachmentType,
    /** The date on the paper. */
    paperDate: CalendarDate,
    /** Null without a visit, and for a member who does not read that visit. */
    visitId: z.uuid().nullable(),
    /** As it was sent; null when the browser gave none. */
    fileName: z.string().nullable(),
    mime: FileType,
    size: z.int().min(1),
    /** Of a PDF, where the file says so plainly. */
    pages: z.int().min(1).nullable(),
    /** Of an image as shown. An image has a thumbnail, a PDF none. */
    width: z.int().min(1).nullable(),
    height: z.int().min(1).nullable(),
    uploadedBy: AttachmentUploader,
    uploadedAt: Stamp,
    /** «أُضيف بعد التوقيع»: its visit was signed when it joined it. False with `visitId` null. */
    afterSigning: z.boolean(),
    /** The merged chart it came from, by its file number; null for one attached here. */
    fromFileNumber: z.int().min(1).nullable(),
    /** The teeth it shows (B-01-06); empty for a member who does not read the notes. */
    teeth: z.array(ToothNumber),
    /** Null unless hidden: seen only with `view_hidden`, and by the member who hid it. */
    hidden: AttachmentHidden.nullable(),
    allowed: z.array(ClinicalAction),
    version: z.int().min(1),
  })
  .meta({ id: 'AttachmentSummary' });
export type AttachmentSummary = z.infer<typeof AttachmentSummary>;
