// The public site's reads (spec A-11a criteria 7 to 11, 15, 30, 31, 43, 44, 61; slice A-11a-02; the
// screen contract's rows of `A11Clinic`, `A11Doctor`, `A11Book` and `A11Privacy`). No session, no
// cookie; every answer is `no-store` and `no-referrer`. A clinic never published and an address
// nobody has answer the same 404. An old address answers 301 on the clinic's page, and the reads
// under it serve the clinic it leads to. Reads are limited by address: 429 with Retry-After.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Fee, NextFree, PublicBranch, PublicDay, PublicDoctor } from './public-shapes.ts';
import { PUBLIC_RULES } from './public-text.ts';
import { WallTime } from './schedules.ts';

const Stamp = z.iso.datetime();
const Slug = z.string().regex(/^[a-z0-9-]{1,40}$/);
/** Anything else than an address answers 404, never 400. */
const Address = z.string().min(1).max(100);

/** `stopped`: only `state`, `address`, `name` and `phone` are there (gap 14). */
export const PublicClinicState = z.enum(['published', 'stopped']).meta({ id: 'PublicClinicState' });
export const PublicClinic = z
  .object({
    state: PublicClinicState,
    address: z.string(),
    name: z.string(),
    /** E.164. */
    phone: z.string().nullable(),
    branches: z.array(PublicBranch).optional(),
    /** The nearest free time first, then by name (criterion 30). */
    doctors: z.array(PublicDoctor).optional(),
    updatedAt: Stamp.optional(),
  })
  .meta({ id: 'PublicClinic' });
export type PublicClinic = z.infer<typeof PublicClinic>;

export const PublicNextItem = z
  .object({ slug: z.string(), branchSlug: z.string(), next: NextFree })
  .meta({ id: 'PublicNextItem' });
export const PublicNextList = z
  .object({ doctors: z.array(PublicNextItem) })
  .meta({ id: 'PublicNextList' });
export type PublicNextList = z.infer<typeof PublicNextList>;

/** A queue shift occurrence: its next number, or `full` with when the next one opens. */
export const PublicFull = z.object({ opensAt: Stamp.nullable() }).meta({ id: 'PublicFull' });
export const PublicQueue = z
  .object({
    date: PublicDay,
    shiftId: WallTime,
    /** The number in the room now; null before the first, and on another day. */
    now: z.int().min(1).nullable(),
    nextNumber: z.int().min(1).nullable(),
    expectedAt: Stamp.nullable(),
    openUntil: Stamp,
    full: PublicFull.nullable(),
  })
  .meta({ id: 'PublicQueue' });
export type PublicQueue = z.infer<typeof PublicQueue>;

/** `closed`: the doctor does not work there on the date; a day without times may still be open. */
export const PublicFreeDay = z
  .object({
    date: PublicDay,
    times: z.array(Stamp),
    queues: z.array(PublicQueue),
    closed: z.boolean(),
  })
  .meta({ id: 'PublicFreeDay' });
export type PublicFreeDay = z.infer<typeof PublicFreeDay>;

export const PublicOtherDoctor = z
  .object({
    slug: z.string(),
    name: z.string(),
    specialty: PublicDoctor.shape.specialty,
    photoUrl: z.string().nullable(),
  })
  .meta({ id: 'PublicOtherDoctor' });

export const PublicBranchChoice = z
  .object({ branch: PublicBranch, next: NextFree.nullable() })
  .meta({ id: 'PublicBranchChoice' });

/**
 * Of a doctor in two branches without `branch`: `branch` and `next` are null, `days` is empty and
 * `branches` holds each with its nearest time (gap 2). Otherwise `branches` is empty.
 */
export const PublicDoctorPage = z
  .object({
    clinicName: z.string(),
    address: z.string(),
    phone: z.string().nullable(),
    doctor: PublicDoctor,
    branch: PublicBranch.nullable(),
    next: NextFree.nullable(),
    days: z.array(PublicFreeDay),
    branches: z.array(PublicBranchChoice),
    others: z.array(PublicOtherDoctor),
  })
  .meta({ id: 'PublicDoctorPage' });
export type PublicDoctorPage = z.infer<typeof PublicDoctorPage>;

/** `first`, `follow_up`: what the type's own name says it is for; null when it says neither. */
export const TypeHint = z.enum(['first', 'follow_up']).meta({ id: 'TypeHint' });
export const PublicType = z
  .object({
    id: z.uuid(),
    name: z.string(),
    minutes: z.int().min(1),
    hint: TypeHint.nullable(),
    fee: Fee,
    bring: z.string().nullable(),
  })
  .meta({ id: 'PublicType' });
export type PublicType = z.infer<typeof PublicType>;
export const PublicTypeList = z
  .object({ items: z.array(PublicType) })
  .meta({ id: 'PublicTypeList' });
export type PublicTypeList = z.infer<typeof PublicTypeList>;

export const PublicFreeTime = z
  .object({
    timeZone: z.string(),
    days: z.array(PublicFreeDay),
    /** The first time or number from now under the clinic's rules. */
    nearest: NextFree,
    searchedUntil: PublicDay,
    /** The clinic answers a booking or a move first (A-11a-05): said before it is asked for. */
    needsApproval: z.boolean(),
  })
  .meta({ id: 'PublicFreeTime' });
export type PublicFreeTime = z.infer<typeof PublicFreeTime>;

/** One paragraph list under a heading of the privacy text. */
export const PrivacySection = z
  .object({ title: z.string(), paragraphs: z.array(z.string()) })
  .meta({ id: 'PrivacySection' });
export const PrivacyText = z
  .object({
    version: z.int().min(1),
    date: PublicDay,
    sections: z.array(PrivacySection),
    /** What changed since the version before; empty in the first (gap 23). */
    changes: z.array(z.string()),
  })
  .meta({ id: 'PrivacyText' });
export type PrivacyText = z.infer<typeof PrivacyText>;

export const PublicClinicParams = z.object({ address: Address }).meta({ id: 'PublicClinicParams' });
export const PublicDoctorParams = z
  .object({ address: Address, slug: Slug })
  .meta({ id: 'PublicDoctorParams' });
export const PublicPhotoParams = z
  .object({ address: Address, slug: Slug, photoId: z.uuid() })
  .meta({ id: 'PublicPhotoParams' });
export const PublicBranchQuery = z
  .object({ branch: Slug.optional() })
  .meta({ id: 'PublicBranchQuery' });
/** `branch` may be left out for a doctor in one branch. */
export const PublicFreeTimeQuery = z
  .object({
    branch: Slug.optional(),
    typeId: z.uuid(),
    from: PublicDay,
    days: z.coerce.number().int().min(1).max(PUBLIC_RULES.freeDays).optional(),
  })
  .meta({ id: 'PublicFreeTimeQuery' });
export const MapTileParams = z
  .object({
    z: z.coerce.number().int().min(0).max(15),
    x: z.coerce.number().int().min(0).max(32_767),
    y: z.coerce.number().int().min(0).max(32_767),
  })
  .meta({ id: 'MapTileParams' });

const refused = { 404: ErrorEnvelope, 429: ErrorEnvelope } as const;

export const publicClinic = defineContract({
  operationId: 'publicClinic',
  method: 'GET',
  path: '/public/clinics/:address',
  summary: 'A clinic’s public page, or that it is stopped',
  public: true,
  // 301 with Location: an address changed within the last 12 months.
  request: { params: PublicClinicParams },
  responses: { 200: PublicClinic, 301: null, ...refused },
});

export const publicClinicNext = defineContract({
  operationId: 'publicClinicNext',
  method: 'GET',
  path: '/public/clinics/:address/next',
  summary: 'The nearest free time of each listed doctor who takes online bookings',
  public: true,
  request: { params: PublicClinicParams },
  responses: { 200: PublicNextList, ...refused },
});

export const publicDoctor = defineContract({
  operationId: 'publicDoctor',
  method: 'GET',
  path: '/public/clinics/:address/doctors/:slug',
  summary: 'A listed doctor in one branch, or the branches to choose from',
  public: true,
  request: { params: PublicDoctorParams, query: PublicBranchQuery },
  responses: { 200: PublicDoctorPage, ...refused },
});

export const publicDoctorPhoto = defineContract({
  operationId: 'publicDoctorPhoto',
  method: 'GET',
  path: '/public/clinics/:address/doctors/:slug/photo/:photoId',
  summary: 'The photo of a listed doctor, unless the clinic hides it',
  public: true,
  request: { params: PublicPhotoParams },
  produces: ['image/jpeg'],
  responses: { 200: null, ...refused },
});

export const publicDoctorTypes = defineContract({
  operationId: 'publicDoctorTypes',
  method: 'GET',
  path: '/public/clinics/:address/doctors/:slug/types',
  summary: 'The appointment types the doctor takes online in the branch',
  public: true,
  // 400 `branch_required`: a doctor in two branches.
  request: { params: PublicDoctorParams, query: PublicBranchQuery },
  responses: { 200: PublicTypeList, 409: ErrorEnvelope, ...refused },
});

export const publicDoctorFreeTime = defineContract({
  operationId: 'publicDoctorFreeTime',
  method: 'GET',
  path: '/public/clinics/:address/doctors/:slug/free-time',
  summary: 'The free times and numbers of a type under the clinic’s online rules',
  public: true,
  // 409 `online_off`; 400 `validation_failed` (`not_offered`: a type not taken online).
  request: { params: PublicDoctorParams, query: PublicFreeTimeQuery },
  responses: { 200: PublicFreeTime, 409: ErrorEnvelope, ...refused },
});

export const publicClinicVisit = defineContract({
  operationId: 'publicClinicVisit',
  method: 'POST',
  path: '/public/clinics/:address/visits',
  summary: 'Count one visit of today: no cookie, no address and nothing of the visitor is kept',
  public: true,
  request: { params: PublicClinicParams },
  responses: { 204: null, ...refused },
});

export const publicPrivacy = defineContract({
  operationId: 'publicPrivacy',
  method: 'GET',
  path: '/public/privacy',
  summary: 'The privacy text in force and what changed in it',
  public: true,
  responses: { 200: PrivacyText },
});

export const publicMapTile = defineContract({
  operationId: 'publicMapTile',
  method: 'GET',
  path: '/public/map/tiles/:z/:x/:y',
  summary: 'A vector tile of Syria from the platform’s own server',
  public: true,
  // 404: outside the extract; 503: no extract on this server (the address stands alone).
  request: { params: MapTileParams },
  produces: ['application/vnd.mapbox-vector-tile'],
  responses: { 200: null, ...refused, 503: ErrorEnvelope },
});
