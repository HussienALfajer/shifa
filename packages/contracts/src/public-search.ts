// Searching the listed doctors and keeping some (spec A-11b criteria 13, 60; PAT-14, PAT-18, PAT-19;
// slice A-11b-04; the screen contract's `A11bSearch`). Public fields of A-11a's published copy alone.
// What is searched for travels in the body. A page keeps the order it began with.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { MedicalSpecialty, PublicDoctor } from './public-shapes.ts';

/** Holds the order the page began with. */
const Cursor = z.string().min(1).max(20_000);

export const PUBLIC_SEARCH_RULES = { textMax: 80, page: 20, favouritesMax: 100 } as const;

export const DoctorSearch = z
  .strictObject({
    text: z.string().max(PUBLIC_SEARCH_RULES.textMax).optional(),
    city: z.uuid().optional(),
    area: z.uuid().optional(),
    specialty: MedicalSpecialty.optional(),
    cursor: Cursor.optional(),
  })
  .meta({ id: 'DoctorSearch' });
export type DoctorSearch = z.infer<typeof DoctorSearch>;

export const FoundDoctor = PublicDoctor.extend({
  clinicName: z.string(),
  /** The clinic's address on the site: `GET /public/clinics/:address/doctors/:slug`. */
  address: z.string(),
  /** Of its branches there, by their own names. */
  places: z.array(z.string()),
}).meta({ id: 'FoundDoctor' });
export type FoundDoctor = z.infer<typeof FoundDoctor>;
export const FoundClinic = z
  .object({ address: z.string(), name: z.string(), area: z.string().nullable() })
  .meta({ id: 'FoundClinic' });
export const DoctorSearchResult = z
  .object({
    /** A name that fits first, then the nearest time. */
    doctors: z.array(FoundDoctor),
    /** On the first page only. */
    clinics: z.array(FoundClinic),
    total: z.int().min(0),
    nextCursor: Cursor.nullable(),
  })
  .meta({ id: 'DoctorSearchResult' });
export type DoctorSearchResult = z.infer<typeof DoctorSearchResult>;

export const PublicArea = z.object({ id: z.uuid(), name: z.string() }).meta({ id: 'PublicArea' });
export const PublicCity = z
  .object({ id: z.uuid(), name: z.string(), areas: z.array(PublicArea) })
  .meta({ id: 'PublicCity' });
/** Only places and specialties with a listed doctor. */
export const PublicPlaces = z
  .object({ cities: z.array(PublicCity), specialties: z.array(MedicalSpecialty) })
  .meta({ id: 'PublicPlaces' });
export type PublicPlaces = z.infer<typeof PublicPlaces>;

export const publicDoctorSearch = defineContract({
  operationId: 'publicDoctorSearch',
  method: 'POST',
  path: '/public/doctors/search',
  summary: 'Listed doctors and clinics by name, place and specialty; nothing asked for is kept',
  public: true,
  // 400 `validation_failed` on `body.cursor`: start again from the first page.
  request: { body: DoctorSearch },
  responses: { 200: DoctorSearchResult, 429: ErrorEnvelope },
});

export const publicPlaces = defineContract({
  operationId: 'publicPlaces',
  method: 'GET',
  path: '/public/places',
  summary: 'The cities, areas and specialties the search can be narrowed to',
  public: true,
  responses: { 200: PublicPlaces, 429: ErrorEnvelope },
});

/** `doctor` null: the page is gone; the names are as they were when it was kept. */
export const Favourite = z
  .object({
    address: z.string(),
    slug: z.string(),
    doctorName: z.string(),
    clinicName: z.string(),
    doctor: FoundDoctor.nullable(),
  })
  .meta({ id: 'Favourite' });
export type Favourite = z.infer<typeof Favourite>;
export const FavouriteList = z.object({ items: z.array(Favourite) }).meta({ id: 'FavouriteList' });
export type FavouriteList = z.infer<typeof FavouriteList>;
export const FavouriteParams = z
  .object({ address: z.string().min(1).max(100), doctorSlug: z.string().min(1).max(100) })
  .meta({ id: 'FavouriteParams' });

export const patientFavourites = defineContract({
  operationId: 'patientFavourites',
  method: 'GET',
  path: '/patient/favourites',
  summary: 'The doctors this account keeps, newest first',
  responses: { 200: FavouriteList },
});

export const patientFavouriteAdd = defineContract({
  operationId: 'patientFavouriteAdd',
  method: 'PUT',
  path: '/patient/favourites/:address/:doctorSlug',
  summary: 'Keep a doctor',
  request: { params: FavouriteParams },
  // 409 `favourite_limit`.
  responses: { 200: FavouriteList, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const patientFavouriteRemove = defineContract({
  operationId: 'patientFavouriteRemove',
  method: 'DELETE',
  path: '/patient/favourites/:address/:doctorSlug',
  summary: 'Keep it no longer; one that is not kept answers the same',
  request: { params: FavouriteParams },
  responses: { 200: FavouriteList },
});
