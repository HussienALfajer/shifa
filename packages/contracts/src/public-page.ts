// «الصفحة العامة» of the owner and «ظهوري للمرضى» of a doctor (spec A-11a criteria 7 to 10, 13, 42 to
// 47, 61; slice A-11a-02; the screen contract's rows of `A11PublicPage`, `A11Poster`, `A11Profile`).
// Every write carries a `commandId` (sent again, it answers the same) and `expectVersion` (0 before
// the first save; 409 `stale` when someone saved since).
import { z } from 'zod';
import { defineContract } from './define.ts';
import { PublicPageCheck } from './error-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency, MinorUnits } from './money-shapes.ts';
import { Fee, Listing, MedicalSpecialty } from './public-shapes.ts';
import {
  AddressProblem,
  PUBLIC_RULES,
  PublicSiteOrigin,
  publicText,
  TypedAddress,
} from './public-text.ts';

const Stamp = z.iso.datetime();
const command = { commandId: z.uuid(), expectVersion: z.int().min(0) };

export const PublicPageState = z
  .enum(['never', 'published', 'stopped'])
  .meta({ id: 'PublicPageState' });
export type PublicPageState = z.infer<typeof PublicPageState>;

/** The address the page had, which leads to the new one until `redirectsUntil`. */
export const MovedFrom = z
  .object({ address: z.string(), at: Stamp, redirectsUntil: Stamp })
  .meta({ id: 'MovedFrom' });

/** A service the owner may show as a doctor's fee: active ones only. */
export const FeeService = z
  .object({ id: z.uuid(), name: z.string(), amount: MinorUnits, currency: BillingCurrency })
  .meta({ id: 'FeeService' });

/**
 * `serviceId`: what the owner chose, null at the clinic. `fell`: the service was deactivated since,
 * so the page says «السعر في العيادة» again.
 */
export const FeeChoice = z
  .object({ serviceId: z.uuid().nullable(), fell: z.boolean(), shown: Fee })
  .meta({ id: 'FeeChoice' });
export const HiddenParts = z
  .object({ photo: z.boolean(), text: z.boolean() })
  .meta({ id: 'HiddenParts' });
export type HiddenParts = z.infer<typeof HiddenParts>;

export const PublicPageBranchRef = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'PublicPageBranchRef' });

/** `specialty` is the approved one, null before the first approval. */
export const PublicPageDoctor = z
  .object({
    memberId: z.uuid(),
    name: z.string(),
    specialty: MedicalSpecialty.nullable(),
    /** Of the doctor's own page, once they were given one. */
    slug: z.string().nullable(),
    branches: z.array(PublicPageBranchRef),
    listing: Listing,
    fee: FeeChoice,
    hidden: HiddenParts,
    hasPhoto: z.boolean(),
    text: z.string().nullable(),
  })
  .meta({ id: 'PublicPageDoctor' });
export type PublicPageDoctor = z.infer<typeof PublicPageDoctor>;

export const PublicPage = z
  .object({
    state: PublicPageState,
    address: z.string().nullable(),
    /** The origin the address goes in front of (`publicPageUrl`). */
    site: PublicSiteOrigin,
    movedFrom: MovedFrom.nullable(),
    checks: z.array(PublicPageCheck),
    doctors: z.array(PublicPageDoctor),
    services: z.array(FeeService),
    /** Active online bookings, for the question before stopping. */
    onlineBookings: z.int().min(0),
    version: z.int().min(0),
  })
  .meta({ id: 'PublicPage' });
export type PublicPage = z.infer<typeof PublicPage>;

export const CheckAddressRequest = z
  .strictObject({ address: TypedAddress })
  .meta({ id: 'CheckAddressRequest' });
/** `address`: as it would be kept. */
export const AddressAnswer = z
  .object({ address: z.string(), free: z.boolean(), reason: AddressProblem.nullable() })
  .meta({ id: 'AddressAnswer' });
export type AddressAnswer = z.infer<typeof AddressAnswer>;

export const PublishPageRequest = z
  .strictObject({ ...command, address: TypedAddress.optional() })
  .meta({ id: 'PublishPageRequest' });
export type PublishPageRequest = z.infer<typeof PublishPageRequest>;
export const StopPageRequest = z.strictObject(command).meta({ id: 'StopPageRequest' });
export type StopPageRequest = z.infer<typeof StopPageRequest>;
export const SetDoctorFeeRequest = z
  .strictObject({ ...command, serviceId: z.uuid().nullable() })
  .meta({ id: 'SetDoctorFeeRequest' });
export type SetDoctorFeeRequest = z.infer<typeof SetDoctorFeeRequest>;
export const HideDoctorPartsRequest = z
  .strictObject({ ...command, photo: z.boolean(), text: z.boolean() })
  .meta({ id: 'HideDoctorPartsRequest' });
export type HideDoctorPartsRequest = z.infer<typeof HideDoctorPartsRequest>;

/** Counts since the first publishing: nothing of a visitor is kept (criterion 61). */
export const PublicPageFigures = z
  .object({
    since: Stamp.nullable(),
    visits: z.int().min(0),
    /** Booked online, whatever became of it; a request the clinic never accepted is not one. */
    booked: z.int().min(0),
    cancelledByPatient: z.int().min(0),
  })
  .meta({ id: 'PublicPageFigures' });
export type PublicPageFigures = z.infer<typeof PublicPageFigures>;

export const PosterDoctor = z
  .object({ slug: z.string(), name: z.string(), specialty: MedicalSpecialty })
  .meta({ id: 'PosterDoctor' });
/** What the poster prints: the clinic, or one of its listed doctors. */
export const PublicPoster = z
  .object({
    address: z.string(),
    site: PublicSiteOrigin,
    clinicName: z.string(),
    phone: z.string().nullable(),
    doctors: z.array(PosterDoctor),
  })
  .meta({ id: 'PublicPoster' });
export type PublicPoster = z.infer<typeof PublicPoster>;

export const PublicPageMemberParams = z
  .object({ memberId: z.uuid() })
  .meta({ id: 'PublicPageMemberParams' });

const saved = { 200: PublicPage, 404: ErrorEnvelope, 409: ErrorEnvelope } as const;

export const publicPageRead = defineContract({
  operationId: 'publicPageRead',
  method: 'GET',
  path: '/public-page',
  summary: 'The clinic’s public page: its state, what is missing and its doctors',
  responses: { 200: PublicPage },
});

export const publicPageAddressCheck = defineContract({
  operationId: 'publicPageAddressCheck',
  method: 'POST',
  path: '/public-page/address/check',
  summary: 'Whether an address may be chosen',
  // 429 `rate_limited` with Retry-After.
  request: { body: CheckAddressRequest },
  responses: { 200: AddressAnswer, 429: ErrorEnvelope },
});

export const publicPagePublish = defineContract({
  operationId: 'publicPagePublish',
  method: 'POST',
  path: '/public-page/publish',
  summary: 'Publish the page, the first time with its address, or publish it again',
  // 409 `not_ready` (with `pageChecks`), `address_taken`, `address_fixed` (another than the one the
  // page has), `stale`; 400 `validation_failed` on `body.address`; 403 `feature_unavailable`.
  request: { body: PublishPageRequest },
  responses: { 200: PublicPage, 409: ErrorEnvelope },
});

export const publicPageStop = defineContract({
  operationId: 'publicPageStop',
  method: 'POST',
  path: '/public-page/stop',
  summary: 'Stop the page: it gives the phone only; bookings and the address stay',
  // 409 `not_published`, `stale`.
  request: { body: StopPageRequest },
  responses: { 200: PublicPage, 409: ErrorEnvelope },
});

export const publicPageFee = defineContract({
  operationId: 'publicPageFee',
  method: 'PUT',
  path: '/public-page/doctors/:memberId/fee',
  summary: 'Which service’s price the page shows for a doctor, or none',
  // 400 `validation_failed` on `body.serviceId`: not an active service of the clinic.
  request: { params: PublicPageMemberParams, body: SetDoctorFeeRequest },
  responses: saved,
});

export const publicPageHidden = defineContract({
  operationId: 'publicPageHidden',
  method: 'PUT',
  path: '/public-page/doctors/:memberId/hidden',
  summary: 'Hide or show a doctor’s photo or text on the clinic’s page',
  request: { params: PublicPageMemberParams, body: HideDoctorPartsRequest },
  responses: saved,
});

export const publicPageFigures = defineContract({
  operationId: 'publicPageFigures',
  method: 'GET',
  path: '/public-page/figures',
  summary: 'Visits, bookings and cancellations since publishing, as counts',
  responses: { 200: PublicPageFigures },
});

export const publicPagePoster = defineContract({
  operationId: 'publicPagePoster',
  method: 'GET',
  path: '/public-page/poster',
  summary: 'What the clinic’s or a doctor’s poster prints',
  // 409 `not_published`.
  responses: { 200: PublicPoster, 409: ErrorEnvelope },
});

// ---------------------------------------------------------------------------------------------
// The doctor's own appearance: one photo and text for every clinic, agreement clinic by clinic

export const ProfileClinic = z
  .object({
    clinicId: z.uuid(),
    name: z.string(),
    agreed: z.boolean(),
    listing: Listing,
    hiddenByClinic: HiddenParts,
    /** The doctor's page there, while listed. */
    page: z.string().nullable(),
    /** Active ones with this doctor, for the question before hiding. */
    onlineBookings: z.int().min(0),
  })
  .meta({ id: 'ProfileClinic' });
export type ProfileClinic = z.infer<typeof ProfileClinic>;

export const DoctorPublicProfile = z
  .object({
    text: z.string().nullable(),
    /** The photo as a small `data:` address: only its doctor reads it here. */
    photo: z.string().nullable(),
    clinics: z.array(ProfileClinic),
    version: z.int().min(0),
  })
  .meta({ id: 'DoctorPublicProfile' });
export type DoctorPublicProfile = z.infer<typeof DoctorPublicProfile>;

export const ProfileClinicParams = z
  .object({ clinicId: z.uuid() })
  .meta({ id: 'ProfileClinicParams' });
export const AgreeToShowRequest = z
  .strictObject({ ...command, agreed: z.boolean() })
  .meta({ id: 'AgreeToShowRequest' });
export type AgreeToShowRequest = z.infer<typeof AgreeToShowRequest>;
/** Null removes the text. */
export const SaveProfileTextRequest = z
  .strictObject({ ...command, text: publicText(PUBLIC_RULES.textMax).nullable() })
  .meta({ id: 'SaveProfileTextRequest' });
export type SaveProfileTextRequest = z.infer<typeof SaveProfileTextRequest>;
export const ProfilePhotoQuery = z
  .object({ commandId: z.uuid(), expectVersion: z.coerce.number().int().min(0) })
  .meta({ id: 'ProfilePhotoQuery' });

const profile = { 200: DoctorPublicProfile, 409: ErrorEnvelope } as const;

export const myPublicProfile = defineContract({
  operationId: 'myPublicProfile',
  method: 'GET',
  path: '/me/public-profile',
  summary: 'The signed-in doctor’s text, photo and where they appear to patients',
  responses: { 200: DoctorPublicProfile },
});

export const myPublicProfileAgree = defineContract({
  operationId: 'myPublicProfileAgree',
  method: 'PUT',
  path: '/me/public-profile/clinics/:clinicId',
  summary: 'Show me to patients in this clinic, or hide me there',
  // 404: a clinic the person is not a doctor of.
  request: { params: ProfileClinicParams, body: AgreeToShowRequest },
  responses: { ...profile, 404: ErrorEnvelope },
});

export const myPublicProfileText = defineContract({
  operationId: 'myPublicProfileText',
  method: 'PUT',
  path: '/me/public-profile/text',
  summary: 'Save one’s text for every clinic',
  // 400 `validation_failed` with the reason `link`, `number` or `too_long`.
  request: { body: SaveProfileTextRequest },
  responses: profile,
});

export const myPublicProfilePhoto = defineContract({
  operationId: 'myPublicProfilePhoto',
  method: 'PUT',
  path: '/me/public-profile/photo',
  summary: 'Save one’s photo: the square the page cropped, without its place or camera',
  // 400 `unsupported_type`, `file_too_large` (`maxBytes`); above the API's body limit 413.
  request: { query: ProfilePhotoQuery, binary: { maxBytes: 1024 * 1024 } },
  responses: profile,
});

export const myPublicProfilePhotoRemove = defineContract({
  operationId: 'myPublicProfilePhotoRemove',
  method: 'DELETE',
  path: '/me/public-profile/photo',
  summary: 'Remove one’s photo everywhere',
  request: { query: ProfilePhotoQuery },
  responses: profile,
});
