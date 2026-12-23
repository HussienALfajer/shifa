// Signing a visit, its addenda and «بانتظار التوقيع» (spec A-07 criteria 19–21, 38, 42; OD-228, OD-234;
// slice A-07-07; the screen contract's «الزيارة», «الملحق» and «بانتظار التوقيع» rows).
// * Only the visit's doctor signs, online, a visit with a chief complaint or a diagnosis. Signed
//   content never changes; a correction is an addendum, by any doctor who may view the chart.
// * A draft counts as unsigned once older than the clinic's `unsignedAfterHours`; an empty one never
//   counts and is not signed: its doctor deletes it.
import { z } from 'zod';
import { Addendum, AddendumReason } from './clinical-shapes.ts';
import { Visit, VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();
const noNul = (t: string) => !t.includes('\u0000');

export const SIGNING_RULES = {
  addendumMax: 2000,
  otherReasonMax: 80,
  /** Empty drafts deleted in one request. */
  deleteMax: 100,
} as const;

/**
 * The visit's `version` and `servicesVersion` as they were read: reception changes the services
 * without moving the visit's version, and the doctor signs only what they saw.
 */
export const SignVisitRequest = z
  .strictObject({ expectVersion: z.int().min(1), expectServices: z.string().min(1).max(64) })
  .meta({ id: 'SignVisitRequest' });
export type SignVisitRequest = z.infer<typeof SignVisitRequest>;

export const AddAddendumRequest = z
  .strictObject({
    commandId: z.uuid(),
    reason: AddendumReason,
    /** With `other`, and only with it. */
    otherReason: z
      .string()
      .trim()
      .min(1)
      .max(SIGNING_RULES.otherReasonMax)
      .refine(noNul)
      .nullable()
      .optional(),
    /** A section of the visit's template. */
    linkId: z.string().min(1).max(64).nullable().optional(),
    text: z.string().trim().min(1).max(SIGNING_RULES.addendumMax).refine(noNul),
  })
  .refine((b) => (b.reason === 'other') === (typeof b.otherReason === 'string'), {
    path: ['otherReason'],
    params: { reason: 'missing_other_reason' },
  })
  .meta({ id: 'AddAddendumRequest' });
export type AddAddendumRequest = z.infer<typeof AddAddendumRequest>;

/** The chart of a listed visit. */
export const UnsignedPatient = z
  .object({ id: z.uuid(), displayName: z.string(), fileNumber: z.int().min(1) })
  .meta({ id: 'UnsignedPatient' });

/** A draft in its doctor's list. `ready`: it has a chief complaint or a diagnosis, so it signs. */
export const UnsignedVisit = z
  .object({
    visitId: z.uuid(),
    patient: UnsignedPatient,
    branchId: z.uuid(),
    startedAt: Stamp,
    visitType: z.string(),
    /** Whole hours since it was opened. */
    ageHours: z.int().min(0),
    ready: z.boolean(),
  })
  .meta({ id: 'UnsignedVisit' });
export type UnsignedVisit = z.infer<typeof UnsignedVisit>;

/** An addendum another doctor wrote on one's own signed visit, until the visit is opened (gap 8). */
export const AddendumNotice = z
  .object({
    addendumId: z.uuid(),
    visitId: z.uuid(),
    patient: UnsignedPatient,
    authorName: z.string(),
    reason: AddendumReason,
    at: Stamp,
  })
  .meta({ id: 'AddendumNotice' });
export type AddendumNotice = z.infer<typeof AddendumNotice>;

export const UnsignedVisits = z
  .object({
    /** The clinic's setting (4–72). */
    afterHours: z.int().min(1),
    /** Older than that, oldest first: what the badge counts. */
    overdue: z.array(UnsignedVisit),
    /** The other written drafts, oldest first, not counted yet. */
    today: z.array(UnsignedVisit),
    /** Nothing written or recorded, oldest first; without those of a patient in the room now. */
    empty: z.array(UnsignedVisit),
    /** Newest first. */
    newAddenda: z.array(AddendumNotice),
  })
  .meta({ id: 'UnsignedVisits' });
export type UnsignedVisits = z.infer<typeof UnsignedVisits>;

export const DeleteEmptyVisitsRequest = z
  .strictObject({
    visitIds: z
      .array(z.uuid())
      .min(1)
      .max(SIGNING_RULES.deleteMax)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .meta({ id: 'DeleteEmptyVisitsRequest' });
export type DeleteEmptyVisitsRequest = z.infer<typeof DeleteEmptyVisitsRequest>;

export const DeletedVisits = z.object({ deleted: z.int().min(0) }).meta({ id: 'DeletedVisits' });
export type DeletedVisits = z.infer<typeof DeletedVisits>;

/** `active` false: «غادر العيادة» (gap 13). */
export const UnsignedDoctor = z
  .object({
    memberId: z.uuid(),
    name: z.string(),
    active: z.boolean(),
    count: z.int().min(1),
    oldestHours: z.int().min(0),
  })
  .meta({ id: 'UnsignedDoctor' });

/** Overdue drafts per doctor, for the owner, most first. */
export const UnsignedByDoctor = z
  .object({ afterHours: z.int().min(1), doctors: z.array(UnsignedDoctor) })
  .meta({ id: 'UnsignedByDoctor' });
export type UnsignedByDoctor = z.infer<typeof UnsignedByDoctor>;

export const clinicalVisitSign = defineContract({
  operationId: 'clinicalVisitSign',
  method: 'POST',
  path: '/clinical/visits/:id/sign',
  summary: 'Sign one’s own visit: its content is locked and its active diagnoses join the problems',
  // 400 `validation_failed` (`empty_visit`: no chief complaint and no diagnosis); 409 `stale` (the
  // visit or its services changed since it was read), `visit_signed`; 403 `forbidden` (another doctor's visit);
  // 404 as for a visit's read.
  request: { params: VisitParams, body: SignVisitRequest },
  responses: { 200: Visit, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalAddendumAdd = defineContract({
  operationId: 'clinicalAddendumAdd',
  method: 'POST',
  path: '/clinical/visits/:id/addenda',
  summary: 'Write an addendum on a signed visit; it never changes, and its doctor is told',
  // 400 `validation_failed` (`missing_other_reason`, `unknown_link_id`); 409 `visit_not_signed`,
  // `command_id_taken`; 404 as for a visit's read.
  request: { params: VisitParams, body: AddAddendumRequest },
  responses: { 200: Addendum, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalUnsigned = defineContract({
  operationId: 'clinicalUnsigned',
  method: 'GET',
  path: '/clinical/visits/unsigned',
  summary: 'One’s own drafts to sign, those that are empty, and new addenda on one’s visits',
  request: {},
  responses: { 200: UnsignedVisits },
});

export const clinicalUnsignedByDoctor = defineContract({
  operationId: 'clinicalUnsignedByDoctor',
  method: 'GET',
  path: '/clinical/visits/unsigned/by-doctor',
  summary: 'How many overdue drafts each doctor of the clinic has, those who left too',
  request: {},
  responses: { 200: UnsignedByDoctor },
});

export const clinicalDeleteEmpty = defineContract({
  operationId: 'clinicalDeleteEmpty',
  method: 'POST',
  path: '/clinical/visits/delete-empty',
  summary: 'Delete one’s own empty drafts',
  // 409 `not_empty` with the `visitIds` that hold something now or were signed: those are kept, the
  // others are deleted. Nothing is deleted with 403 `forbidden` (another doctor's visit) or 404. One already deleted counts as deleted, so a repeat answers as the first time.
  request: { body: DeleteEmptyVisitsRequest },
  responses: { 200: DeletedVisits, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
