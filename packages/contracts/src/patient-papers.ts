// «ملفي الطبي» (spec A-11b criteria 21 to 26, 41, 54, 61, 64, 70; slice A-11b-04; the screen contract's
// `A11bFile`). Only what a clinic released, only of a file that is open at this request; anything else
// answers 404. A cancelled paper stays, marked. The kind is never in a URL: the app filters by it.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { MouthCopy } from './mouth-copy.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();
const Cursor = z.string().min(1).max(500);

export const MyPaperKind = z
  // `teeth`: the mouth (B-01-06), answered only to an app that says in `x-shifa-app` that it is new
  // enough to know it.
  .enum(['prescription', 'sick_leave', 'report', 'referral', 'summary', 'attachment', 'teeth'])
  .meta({ id: 'MyPaperKind' });
export type MyPaperKind = z.infer<typeof MyPaperKind>;
export const MyPaperState = z.enum(['valid', 'cancelled']).meta({ id: 'MyPaperState' });

export const Paper = z
  .object({
    id: z.uuid(),
    kind: MyPaperKind,
    /** An attachment's own name; null of the other kinds. */
    title: z.string().nullable(),
    personId: z.uuid(),
    /** The chart link it came through (`ChartLink.id`): once that ends or closes, the phone erases it. */
    linkId: z.uuid(),
    clinicName: z.string(),
    /** Null of an attachment that no doctor added. */
    doctorName: z.string().nullable(),
    date: CalendarDate,
    /** Not opened by this account, in the version it has now. */
    isNew: z.boolean(),
    state: MyPaperState,
    /** The paper that took a cancelled one's place; null when it is not shown to the patient. */
    replacedBy: z.uuid().nullable(),
    /** A summary the doctor changed after it was sent, a mouth sent again. */
    editedAt: Stamp.nullable(),
  })
  .meta({ id: 'Paper' });
export type Paper = z.infer<typeof Paper>;

export const PapersQuery = z
  .object({ personId: z.uuid().optional(), cursor: Cursor.optional() })
  .meta({ id: 'PapersQuery' });
export const PaperList = z
  .object({
    /** Newest first, over every clinic. */
    items: z.array(Paper),
    nextCursor: Cursor.nullable(),
    /** People with a linked chart whose file is not open. */
    closed: z.array(z.uuid()),
    /** Clinics that could not be read just now. */
    unavailable: z.array(z.string()),
  })
  .meta({ id: 'PaperList' });
export type PaperList = z.infer<typeof PaperList>;
export const MyPaperParams = z.object({ id: z.uuid() }).meta({ id: 'MyPaperParams' });

/** A line of a prescription, as the pharmacy reads it. */
export const PaperLine = z
  .object({
    name: z.string(),
    strength: z.string().nullable(),
    form: z.string().nullable(),
    directions: z.string(),
    quantity: z.int().min(1).nullable(),
  })
  .meta({ id: 'PaperLine' });
export const SummaryField = z.enum(['found', 'todo', 'follow_up']).meta({ id: 'SummaryField' });
export const SummaryChange = z
  .object({ field: SummaryField, before: z.string(), after: z.string() })
  .meta({ id: 'SummaryChange' });
export const PaperSummary = z
  .object({
    found: z.string(),
    todo: z.string(),
    followUp: z.string(),
    /** Against the version before this one; empty of the first. */
    changed: z.array(SummaryChange),
  })
  .meta({ id: 'PaperSummary' });

export const PaperMime = z
  .enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
  .meta({ id: 'PaperMime' });
export const PaperFile = z
  .object({
    mime: PaperMime,
    /**
     * Of the exact bytes `GET …/file` sends: check them before showing. Null while the clinic's
     * server still makes the file.
     */
    sha256: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .nullable(),
    bytes: z.int().min(1).nullable(),
    /** Not of a cancelled paper. */
    canShare: z.boolean(),
  })
  .meta({ id: 'PaperFile' });

/** Reading it marks a summary and a mouth opened; the other kinds are opened by their file. */
export const PaperDetail = Paper.extend({
  /** `2026-000123`; null of a summary, an attachment and a mouth. */
  number: z.string().nullable(),
  clinicPhone: z.string().nullable(),
  /** Null of a summary and a mouth. */
  file: PaperFile.nullable(),
  /** Of a prescription; else empty. */
  lines: z.array(PaperLine),
  summary: PaperSummary.nullable(),
  /** Of the kind `teeth` alone. */
  mouth: MouthCopy.nullable(),
}).meta({ id: 'PaperDetail' });
export type PaperDetail = z.infer<typeof PaperDetail>;

export const patientPapers = defineContract({
  operationId: 'patientPapers',
  method: 'GET',
  path: '/patient/papers',
  summary: 'The papers clinics released, of everybody whose file is open or of one person',
  request: { query: PapersQuery },
  responses: { 200: PaperList },
});

export const patientPaper = defineContract({
  operationId: 'patientPaper',
  method: 'GET',
  path: '/patient/papers/:id',
  summary: 'One paper (audited)',
  request: { params: MyPaperParams },
  // 410 `withdrawn`: the clinic took it back; the app erases its copy.
  responses: { 200: PaperDetail, 404: ErrorEnvelope, 410: ErrorEnvelope },
});

export const patientPaperFile = defineContract({
  operationId: 'patientPaperFile',
  method: 'GET',
  path: '/patient/papers/:id/file',
  summary: 'The stored file, or the marked copy of a cancelled paper; marks it opened (audited)',
  request: { params: MyPaperParams },
  // 409 `copy_pending`: ask again after 2 s; 410 `withdrawn`; 503 `storage_unavailable`.
  responses: {
    200: null,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    503: ErrorEnvelope,
  },
  produces: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
});
