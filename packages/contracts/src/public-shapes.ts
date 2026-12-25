// What a public page says of a clinic, its branches and its doctors (spec A-11a criteria 8 to 11, 15;
// the screen contract's shared shapes; slice A-11a-02). Public fields only: no id of a member, a
// chart or a person, no reason why a time is missing or a doctor is not listed.
import { z } from 'zod';
import { BillingCurrency, MinorUnits } from './money-shapes.ts';
import { WallTime } from './shift-mode.ts';

const Stamp = z.iso.datetime();
const realDate = (day: string): boolean => {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
};
export const PublicDay = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
  .refine(realDate)
  .meta({ id: 'PublicDay', description: 'A date `YYYY-MM-DD` of the branch’s zone.' });

/** Verified specialties (criterion 1). */
export const MedicalSpecialty = z
  .enum(['general', 'dental', 'orthopedics'])
  .meta({ id: 'MedicalSpecialty' });
export type MedicalSpecialty = z.infer<typeof MedicalSpecialty>;

/**
 * `slot`: a time. `queue`: the number a booking would take; `now` is the one in the room, null
 * before the first. `full`: today's numbers are taken; `opensAt` is the next shift's start, null
 * when none is known. `none`: nothing until `searchedUntil`.
 */
export const NextFreeKind = z.enum(['slot', 'queue', 'full', 'none']).meta({ id: 'NextFreeKind' });
export const NextFree = z
  .object({
    kind: NextFreeKind,
    startsAt: Stamp.optional(),
    date: PublicDay.optional(),
    shiftId: WallTime.optional(),
    now: z.int().min(1).nullable().optional(),
    nextNumber: z.int().min(1).optional(),
    expectedAt: Stamp.optional(),
    openUntil: Stamp.optional(),
    opensAt: Stamp.nullable().optional(),
    searchedUntil: PublicDay.optional(),
  })
  .meta({ id: 'NextFree' });
export type NextFree = z.infer<typeof NextFree>;

/** `service`: its name, price in minor units and own currency; never converted (criterion 10). */
export const FeeKind = z.enum(['service', 'at_clinic']).meta({ id: 'FeeKind' });
export const Fee = z
  .object({
    kind: FeeKind,
    name: z.string().optional(),
    amount: MinorUnits.optional(),
    currency: BillingCurrency.optional(),
  })
  .meta({ id: 'Fee' });
export type Fee = z.infer<typeof Fee>;

/** `halted`: stopped by the platform; it never says so, nor why. */
export const OnlineState = z.enum(['on', 'off', 'halted']).meta({ id: 'OnlineState' });
export type OnlineState = z.infer<typeof OnlineState>;

/** `next`: null while online booking is off, or when it could not be read just now. */
export const PublicDoctorBranch = z
  .object({ slug: z.string(), next: NextFree.nullable() })
  .meta({ id: 'PublicDoctorBranch' });

/** Every listed doctor is «د.»; `verified` is false only on the page of a halted one. */
export const PublicTitle = z.enum(['د.']).meta({ id: 'PublicTitle' });
export const PublicDoctor = z
  .object({
    slug: z.string(),
    name: z.string(),
    title: PublicTitle,
    specialty: MedicalSpecialty,
    verified: z.boolean(),
    /** Relative to the API. */
    photoUrl: z.string().nullable(),
    text: z.string().nullable(),
    branches: z.array(PublicDoctorBranch),
    online: OnlineState,
    fee: Fee,
  })
  .meta({ id: 'PublicDoctor' });
export type PublicDoctor = z.infer<typeof PublicDoctor>;

export const GeoPin = z
  .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
  .meta({ id: 'GeoPin' });
export type GeoPin = z.infer<typeof GeoPin>;

export const OpenRange = z.object({ start: WallTime, end: WallTime }).meta({ id: 'OpenRange' });
/** A weekday without ranges is a closed day; `weekday` as the week editor counts it. */
export const PublicHours = z
  .object({ weekday: z.int().min(0).max(6), ranges: z.array(OpenRange) })
  .meta({ id: 'PublicHours' });
export const OpenNow = z.object({ until: Stamp }).meta({ id: 'OpenNow' });

export const PublicBranch = z
  .object({
    slug: z.string(),
    name: z.string(),
    address: z.string().nullable(),
    landmark: z.string().nullable(),
    /** E.164. */
    phone: z.string().nullable(),
    pin: GeoPin.nullable(),
    /** Seven rows: the usual week of the doctors listed there. */
    hours: z.array(PublicHours),
    /** Null when closed now. */
    openNow: OpenNow.nullable(),
    timeZone: z.string(),
    city: z.string().nullable(),
  })
  .meta({ id: 'PublicBranch' });
export type PublicBranch = z.infer<typeof PublicBranch>;

/** Which condition of criterion 8 holds; `detail` says more where one word can. */
export const ListingCheckKey = z
  .enum(['verified', 'agreed', 'has_week', 'clinic_published', 'entitled'])
  .meta({ id: 'ListingCheckKey' });
export const ListingDetail = z
  .enum(['not_sent', 'in_review', 'returned', 'stopped', 'never', 'suspended'])
  .meta({
    id: 'ListingDetail',
    description: 'Of `verified`: the request’s state. Of `clinic_published`: the page’s state.',
  });
export const ListingCheck = z
  .object({ key: ListingCheckKey, ok: z.boolean(), detail: ListingDetail.nullable() })
  .meta({ id: 'ListingCheck' });
export const Listing = z
  .object({ listed: z.boolean(), since: Stamp.nullable(), checks: z.array(ListingCheck) })
  .meta({ id: 'Listing' });
export type Listing = z.infer<typeof Listing>;
export type ListingCheck = z.infer<typeof ListingCheck>;
