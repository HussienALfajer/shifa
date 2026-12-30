// «ملفي الطبي» (spec A-11b criteria 21 to 26, 41, 54, 61, 64, 70; slice A-11b-04; the screen contract's
// `A11bFile`). Only what a clinic released, only of a file that is open at this request; anything else
// answers 404. A cancelled paper stays, marked. The kind is never in a URL: the app filters by it.
import { PLAN_LIMITS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { defineContract } from './define.ts';
import { PlanCopy, PlanItemBooking } from './dental-plan-copy.ts';
import { PlanAnswerInput } from './dental-plans.ts';
import { ErrorEnvelope } from './errors.ts';
import { MouthCopy } from './mouth-copy.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();
const Cursor = z.string().min(1).max(500);

export const MyPaperKind = z
  // `teeth`: the mouth (B-01-06), answered only to an app that says in `x-shifa-app` that it is new
  // enough to know it. So is `plan` (B-02-04), a dental plan that was offered, and
  // `consent` (B-02-09), a consent signed at the clinic, whose withdrawn one is marked in its file.
  .enum([
    'prescription',
    'sick_leave',
    'report',
    'referral',
    'summary',
    'attachment',
    'teeth',
    'plan',
    'consent',
  ])
  .meta({ id: 'MyPaperKind' });
export type MyPaperKind = z.infer<typeof MyPaperKind>;
export const MyPaperState = z.enum(['valid', 'cancelled']).meta({ id: 'MyPaperState' });

/** Of a plan: something of it waits for an answer; sent and not opened yet; its last day is over. */
export const PaperMark = z.enum(['waits_for_answer', 'new', 'expired']).meta({ id: 'PaperMark' });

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
    /** A summary the doctor changed after it was sent, a mouth or a plan sent again. */
    editedAt: Stamp.nullable(),
    /** Of the kind `plan` alone, for whoever may answer it; null: nothing to say. */
    mark: PaperMark.nullable(),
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

/** Reading it marks a summary, a mouth and a plan opened; the other kinds are opened by their file. */
export const PaperDetail = Paper.extend({
  /** `2026-000123`; null of a summary, an attachment, a mouth and a plan. */
  number: z.string().nullable(),
  clinicPhone: z.string().nullable(),
  /** Null of a summary, a mouth and a plan. */
  file: PaperFile.nullable(),
  /** Of a prescription; else empty. */
  lines: z.array(PaperLine),
  summary: PaperSummary.nullable(),
  /** Of the kind `teeth` alone. */
  mouth: MouthCopy.nullable(),
  /** Of the kind `plan` alone. */
  plan: PlanCopy.nullable(),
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

export const AnswerPaperRequest = z
  .strictObject({
    commandId: z.uuid(),
    /** The offer that was read. */
    offerNumber: z.string().min(1).max(20),
    answersVersion: z.int().min(0),
    /** What is said now; the rest stays as it was. */
    items: z
      .array(PlanAnswerInput)
      .min(1)
      .max(PLAN_LIMITS.items)
      .refine((all) => new Set(all.map((i) => i.id)).size === all.length),
    /** «قفل ملفي الطبي»: null while it is off, true once it was passed again for this answer. */
    lockProven: z.boolean().nullable(),
  })
  .meta({ id: 'AnswerPaperRequest' });
export type AnswerPaperRequest = z.infer<typeof AnswerPaperRequest>;
export const StillBooked = z
  .object({
    appointment: PlanItemBooking,
    /** The treatments this answer took back that it is for. */
    itemIds: z.array(z.uuid()),
  })
  .meta({ id: 'StillBooked' });
export const PaperAnswered = z
  .object({
    plan: PlanCopy,
    /** They stand until the clinic is asked to cancel them. */
    stillBooked: z.array(StillBooked),
  })
  .meta({ id: 'PaperAnswered' });
export type PaperAnswered = z.infer<typeof PaperAnswered>;

export const patientPaperAnswer = defineContract({
  operationId: 'patientPaperAnswer',
  method: 'POST',
  path: '/patient/papers/:id/answers',
  summary: 'What the patient accepts, refuses or has not decided of a plan (audited)',
  request: { params: MyPaperParams, body: AnswerPaperRequest },
  // Nothing is charged or booked by it, and it is no consent to a treatment. The same command again
  // answers the plan as it is now. 409 with `planCopy`: `offer_changed` (a newer one was sent),
  // `newer_not_sent`, `offer_expired`, `plan_stopped`, `item_done` with `itemIds`, `stale` (the
  // clinic or another phone answered first); without it `record_held`, `currency_off` (the clinic
  // has to look at the plan), `command_id_taken`, `call_clinic` with `clinicPhone` (suspended); 410 `withdrawn`; 400 `one_of_choice`; 403
  // `other_adult`, `guardian_needed`, `phone_unproven`, `lock_needed`; 429 `rate_limited`.
  responses: {
    200: PaperAnswered,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    429: ErrorEnvelope,
  },
});
