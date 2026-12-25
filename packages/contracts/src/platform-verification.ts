// «توثيق الأطباء» of the super admin (spec A-11a criteria 3 to 5, 7, 48 to 51, 63; slice A-11a-02; the
// screen contract's rows of `A11VerifyQueue` and `A11VerifyOne`). Every call is audited with ids and
// state words only. A name is searched in a body, never in a URL; a paper is an image, `no-store`,
// and a PDF is shown page by page as images. The first decision counts: a second one answers 409
// `already_decided` with who and when.
import { z } from 'zod';
import { PlaceCheckState } from './branches.ts';
import { defineContract } from './define.ts';
import { AlreadyDecided } from './error-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { GeoPin, MedicalSpecialty } from './public-shapes.ts';
import { PublicSiteOrigin, TypedAddress } from './public-text.ts';
import {
  PaperKind,
  PaperState,
  platformNote,
  VERIFICATION_RULES,
  VerificationDetails,
  VerificationStateKey,
} from './verification.ts';

const Stamp = z.iso.datetime();
const command = { commandId: z.uuid(), expectVersion: z.int().min(0) };

/** `waiting`: requests to decide; `places`: branch places; `licences`: ending within 30 days. */
export const VerificationListKey = z
  .enum(['waiting', 'places', 'licences', 'all'])
  .meta({ id: 'VerificationListKey' });
export type VerificationListKey = z.infer<typeof VerificationListKey>;
export const VerificationItemKind = z
  .enum(['first', 'resent', 'change', 'place', 'licence'])
  .meta({ id: 'VerificationItemKind' });
export const VerificationItemState = z
  .enum([...VerificationStateKey.options, ...PlaceCheckState.options])
  .meta({ id: 'VerificationItemState' });

/** `id`: of the request, or of a place's branch. `name`: the doctor's, or the branch's. */
export const VerificationItem = z
  .object({
    id: z.uuid(),
    kind: VerificationItemKind,
    name: z.string(),
    clinic: z.string().nullable(),
    city: z.string().nullable(),
    since: Stamp,
    state: VerificationItemState,
  })
  .meta({ id: 'VerificationItem' });
export type VerificationItem = z.infer<typeof VerificationItem>;

export const VerificationCounts = z
  .object({
    waiting: z.int().min(0),
    places: z.int().min(0),
    licences: z.int().min(0),
    all: z.int().min(0),
  })
  .meta({ id: 'VerificationCounts' });
export type VerificationCounts = z.infer<typeof VerificationCounts>;

/** Oldest first; `next` is the cursor of the page after, null at the end. */
export const VerificationQueue = z
  .object({
    counts: VerificationCounts,
    items: z.array(VerificationItem),
    next: z.string().nullable(),
  })
  .meta({ id: 'VerificationQueue' });
export type VerificationQueue = z.infer<typeof VerificationQueue>;

export const VerificationQueueQuery = z
  .object({
    list: VerificationListKey,
    cursor: z
      .string()
      .regex(/^[0-9TZ:.-]{20,30}_[0-9a-f-]{36}$/)
      .optional(),
  })
  .meta({ id: 'VerificationQueueQuery' });
export const SearchVerificationsRequest = z
  .strictObject({ name: z.string().trim().min(2).max(120) })
  .meta({ id: 'SearchVerificationsRequest' });

/** A paper as the reviewer finds it; `deletedAt` once its bytes are gone. */
export const ReviewPaper = z
  .object({
    id: z.uuid(),
    kind: PaperKind,
    state: PaperState,
    note: z.string().nullable(),
    uploadedAt: Stamp,
    /** Pages to open, 1 for an image. */
    pages: z.int().min(1),
    /** When it will be deleted, once a decision set it. */
    deleteAfter: Stamp.nullable(),
    deletedAt: Stamp.nullable(),
  })
  .meta({ id: 'ReviewPaper' });

export const ReviewClinic = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'ReviewClinic' });
/** Another super admin has it open (improvement; it blocks nobody). */
export const OpenedBy = z.object({ name: z.string(), since: Stamp }).meta({ id: 'OpenedBy' });
/** Another account that gave the same licence number (criterion 63). */
export const SameLicence = z
  .object({ id: z.uuid(), name: z.string(), clinic: z.string().nullable(), since: Stamp })
  .meta({ id: 'SameLicence' });

export const VerificationReview = z
  .object({
    id: z.uuid(),
    state: VerificationStateKey,
    kind: VerificationItemKind,
    /** What waits or was sent last; null once a stop closed it. */
    sent: VerificationDetails.nullable(),
    sentAt: Stamp.nullable(),
    approved: VerificationDetails.nullable(),
    verifiedAt: Stamp.nullable(),
    /** The last decision, whoever made it. */
    decided: AlreadyDecided.nullable(),
    reason: z.string().nullable(),
    papers: z.array(ReviewPaper),
    clinics: z.array(ReviewClinic),
    openedBy: OpenedBy.nullable(),
    sameLicence: z.array(SameLicence),
    /** Active online bookings, for the question before a stop; 0 until A-11a-04. */
    onlineBookings: z.int().min(0),
    version: z.int().min(0),
  })
  .meta({ id: 'VerificationReview' });
export type VerificationReview = z.infer<typeof VerificationReview>;

export const ReturnedPaper = z
  .strictObject({ kind: PaperKind, note: platformNote(VERIFICATION_RULES.noteMax) })
  .meta({ id: 'ReturnedPaper' });
export const ReturnVerificationRequest = z
  .strictObject({ ...command, papers: z.array(ReturnedPaper).min(1).max(3) })
  .refine((r) => new Set(r.papers.map((p) => p.kind)).size === r.papers.length, {
    path: ['papers'],
  })
  .meta({ id: 'ReturnVerificationRequest' });
export type ReturnVerificationRequest = z.infer<typeof ReturnVerificationRequest>;
/** `specialty`: the approval sets it; the doctor's own word does not. */
export const ApproveVerificationRequest = z
  .strictObject({ ...command, specialty: MedicalSpecialty })
  .meta({ id: 'ApproveVerificationRequest' });
export type ApproveVerificationRequest = z.infer<typeof ApproveVerificationRequest>;
/** Read by the doctor, never by a clinic (criterion 2). */
export const StopVerificationRequest = z
  .strictObject({ ...command, reason: platformNote(VERIFICATION_RULES.reasonMax) })
  .meta({ id: 'StopVerificationRequest' });
export type StopVerificationRequest = z.infer<typeof StopVerificationRequest>;
export const ReopenVerificationRequest = z
  .strictObject({ ...command, reason: platformNote(VERIFICATION_RULES.reasonMax) })
  .meta({ id: 'ReopenVerificationRequest' });
export type ReopenVerificationRequest = z.infer<typeof ReopenVerificationRequest>;

/** A branch's place as patients read it. */
export const PlaceDetails = z
  .object({
    address: z.string().nullable(),
    landmark: z.string().nullable(),
    pin: GeoPin.nullable(),
  })
  .meta({ id: 'PlaceDetails' });
export const PlaceReview = z
  .object({
    id: z.uuid(),
    state: PlaceCheckState,
    clinic: z.string(),
    branch: z.string(),
    city: z.string().nullable(),
    /** What was last checked; null in the first check. */
    before: PlaceDetails.nullable(),
    after: PlaceDetails,
    changedAt: Stamp,
    /** The member who changed it, by the name the clinic typed. */
    changedBy: z.string().nullable(),
    note: z.string().nullable(),
    decided: AlreadyDecided.nullable(),
    version: z.int().min(0),
  })
  .meta({ id: 'PlaceReview' });
export type PlaceReview = z.infer<typeof PlaceReview>;
export const CheckPlaceRequest = z
  .strictObject({
    ...command,
    ok: z.boolean(),
    /** With `ok: false`: what the owner corrects. */
    note: platformNote(VERIFICATION_RULES.noteMax).optional(),
  })
  .refine((r) => r.ok || r.note !== undefined, {
    path: ['note'],
    params: { reason: 'reason_required' },
  })
  .meta({ id: 'CheckPlaceRequest' });
export type CheckPlaceRequest = z.infer<typeof CheckPlaceRequest>;

/** `version` 0: the clinic has no page yet. */
export const ClinicPublicAddress = z
  .object({
    address: z.string().nullable(),
    site: PublicSiteOrigin,
    redirectsUntil: Stamp.nullable(),
    version: z.int(),
  })
  .meta({ id: 'ClinicPublicAddress' });
export type ClinicPublicAddress = z.infer<typeof ClinicPublicAddress>;
export const ChangeAddressRequest = z
  .strictObject({
    ...command,
    address: TypedAddress,
    reason: platformNote(VERIFICATION_RULES.reasonMax),
  })
  .meta({ id: 'ChangeAddressRequest' });
export type ChangeAddressRequest = z.infer<typeof ChangeAddressRequest>;

export const VerificationParams = z.object({ id: z.uuid() }).meta({ id: 'VerificationParams' });
export const VerificationPaperParams = z
  .object({ id: z.uuid(), paperId: z.uuid() })
  .meta({ id: 'VerificationPaperParams' });
export const VerificationPaperQuery = z
  .object({ page: z.coerce.number().int().min(1).max(VERIFICATION_RULES.paperMaxPages).optional() })
  .meta({ id: 'VerificationPaperQuery' });
export const PublicAddressParams = z.object({ id: z.uuid() }).meta({ id: 'PublicAddressParams' });

const decision = { 200: VerificationReview, 404: ErrorEnvelope, 409: ErrorEnvelope } as const;

export const platformVerifications = defineContract({
  operationId: 'platformVerifications',
  method: 'GET',
  path: '/platform/verifications',
  summary: 'The doctors’ requests, branch places and ending licences, oldest first',
  request: { query: VerificationQueueQuery },
  responses: { 200: VerificationQueue },
});

export const platformVerificationSearch = defineContract({
  operationId: 'platformVerificationSearch',
  method: 'POST',
  path: '/platform/verifications/search',
  summary: 'Doctors’ requests by a part of the name',
  request: { body: SearchVerificationsRequest },
  responses: { 200: VerificationQueue },
});

export const platformVerification = defineContract({
  operationId: 'platformVerification',
  method: 'GET',
  path: '/platform/verifications/:id',
  summary: 'One doctor: what was sent beside what is approved, and the papers',
  request: { params: VerificationParams },
  responses: { 200: VerificationReview, 404: ErrorEnvelope },
});

export const platformVerificationPaper = defineContract({
  operationId: 'platformVerificationPaper',
  method: 'GET',
  path: '/platform/verifications/:id/papers/:paperId',
  summary: 'One page of a paper as an image; each opening is audited',
  // 404 once deleted; 503 without file storage.
  request: { params: VerificationPaperParams, query: VerificationPaperQuery },
  produces: ['image/jpeg'],
  responses: { 200: null, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const platformVerificationReturn = defineContract({
  operationId: 'platformVerificationReturn',
  method: 'POST',
  path: '/platform/verifications/:id/return',
  summary: 'Send papers back, each with a note',
  request: { params: VerificationParams, body: ReturnVerificationRequest },
  responses: decision,
});

export const platformVerificationApprove = defineContract({
  operationId: 'platformVerificationApprove',
  method: 'POST',
  path: '/platform/verifications/:id/approve',
  summary: 'Verify the doctor for every clinic they work in',
  request: { params: VerificationParams, body: ApproveVerificationRequest },
  responses: decision,
});

export const platformVerificationStop = defineContract({
  operationId: 'platformVerificationStop',
  method: 'POST',
  path: '/platform/verifications/:id/stop',
  summary: 'Refuse a request, or stop a verified doctor: out of the public pages at once',
  request: { params: VerificationParams, body: StopVerificationRequest },
  responses: decision,
});

export const platformVerificationReopen = defineContract({
  operationId: 'platformVerificationReopen',
  method: 'POST',
  path: '/platform/verifications/:id/reopen',
  summary: 'Let a stopped doctor send again',
  request: { params: VerificationParams, body: ReopenVerificationRequest },
  responses: decision,
});

export const platformPlace = defineContract({
  operationId: 'platformPlace',
  method: 'GET',
  path: '/platform/places/:id',
  summary: 'A branch’s place: before and after, and who changed it',
  request: { params: VerificationParams },
  responses: { 200: PlaceReview, 404: ErrorEnvelope },
});

export const platformPlaceCheck = defineContract({
  operationId: 'platformPlaceCheck',
  method: 'POST',
  path: '/platform/places/:id/check',
  summary: 'The place is right, or goes back to the owner with a note',
  request: { params: VerificationParams, body: CheckPlaceRequest },
  responses: { 200: PlaceReview, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const platformClinicAddress = defineContract({
  operationId: 'platformClinicAddress',
  method: 'GET',
  path: '/platform/clinics/:id/public-address',
  summary: 'The clinic’s public address',
  request: { params: PublicAddressParams },
  responses: { 200: ClinicPublicAddress, 404: ErrorEnvelope },
});

export const platformClinicAddressChange = defineContract({
  operationId: 'platformClinicAddressChange',
  method: 'PUT',
  path: '/platform/clinics/:id/public-address',
  summary: 'Change a clinic’s public address; the old one leads to it for 12 months',
  // 400 `validation_failed` on `body.address` (`shape`, `reserved`); 409 `address_taken`,
  // `not_published` (the clinic has no address yet), `stale`.
  request: { params: PublicAddressParams, body: ChangeAddressRequest },
  responses: { 200: ClinicPublicAddress, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
