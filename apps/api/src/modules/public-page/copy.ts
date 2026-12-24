// The published copy of a clinic (ADR-0063; spec A-11a criteria 8, 9, 43): what strangers read, and
// nothing else of the clinic but the ids the API needs to ask for free times, which `views.ts`
// leaves out of every answer. Built from the clinic's facts, stored as JSON, read back through
// this schema: a copy an older version of the API wrote is built again.
import { Fee, GeoPin, MedicalSpecialty, PublicHours, timeOf } from '@shifa/contracts';
import { z } from 'zod';
import { type ClinicFacts, clinicPhone, type DoctorFacts } from './facts.ts';
import { feeAcross, feeOf } from './fees.ts';
import { isHalted, listingOf } from './listing.ts';
import { takesOnline } from './rule-store.ts';

const CopyBranch = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  address: z.string().nullable(),
  landmark: z.string().nullable(),
  phone: z.string().nullable(),
  pin: GeoPin.nullable(),
  timeZone: z.string(),
  city: z.string().nullable(),
  hours: z.array(PublicHours),
});
export type CopyBranch = z.infer<typeof CopyBranch>;

const CopyDoctor = z.object({
  memberId: z.uuid(),
  slug: z.string(),
  name: z.string(),
  specialty: MedicalSpecialty,
  /** Stopped by the platform: on no list, and the page of a kept link says so. */
  halted: z.boolean(),
  photoId: z.uuid().nullable(),
  text: z.string().nullable(),
  fee: Fee,
  /** Where they work, each with the price there and whether it is booked online. */
  branches: z
    .array(z.object({ id: z.uuid(), scheduleId: z.uuid(), online: z.boolean(), fee: Fee }))
    .min(1),
});
export type CopyDoctor = z.infer<typeof CopyDoctor>;

export const PublishedCopy = z.object({
  v: z.literal(1),
  state: z.enum(['published', 'stopped']),
  name: z.string(),
  phone: z.string().nullable(),
  /** Empty while stopped, like `doctors`. */
  branches: z.array(CopyBranch),
  doctors: z.array(CopyDoctor),
});
export type PublishedCopy = z.infer<typeof PublishedCopy>;

export const doctorSlug = (number: number) => `dr-${String(number)}`;

type Range = z.infer<typeof PublicHours>['ranges'][number];

/** Seven rows, the shifts of all of `doctors` in the branch joined where they meet. */
function hoursOf(doctors: readonly DoctorFacts[], branchId: string): CopyBranch['hours'] {
  const shifts = doctors
    .flatMap((d) => d.weeks.filter((w) => w.branchId === branchId))
    .flatMap((w) => w.shifts)
    .sort((a, b) => a.startMinute - b.startMinute);
  return Array.from({ length: 7 }, (_, weekday) => {
    const joined: { start: number; end: number }[] = [];
    for (const { startMinute: start, endMinute: end } of shifts.filter(
      (s) => s.weekday === weekday,
    )) {
      const last = joined.at(-1);
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else joined.push({ start, end });
    }
    const ranges: Range[] = joined.map((r) => ({ start: timeOf(r.start), end: timeOf(r.end) }));
    return { weekday, ranges };
  });
}

function copyDoctor(facts: ClinicFacts, doctor: DoctorFacts, halted: boolean): CopyDoctor[] {
  const { profile, row, weeks } = doctor;
  if (!profile?.approvedName || !profile.approvedSpecialty || !row) return [];
  const branches = weeks
    .filter((w) => w.shifts.length > 0)
    .map((w) => {
      const rule = facts.rules.get(w.scheduleId);
      return {
        id: w.branchId,
        scheduleId: w.scheduleId,
        online: !halted && rule !== undefined && takesOnline(rule),
        fee: feeOf(facts.prices, row.feeServiceId, w.branchId),
      };
    })
    .sort(
      (a, b) =>
        facts.branches.findIndex((x) => x.id === a.id) -
        facts.branches.findIndex((x) => x.id === b.id),
    );
  const [only] = branches;
  if (!only) return [];
  return [
    {
      memberId: doctor.memberId,
      slug: doctorSlug(row.number),
      name: profile.approvedName,
      specialty: profile.approvedSpecialty,
      halted,
      photoId: row.hidePhoto || halted ? null : profile.photoId,
      text: row.hideText || halted ? null : profile.bio,
      fee: feeAcross(
        facts.prices,
        row.feeServiceId,
        branches.map((b) => b.id),
      ),
      branches,
    },
  ];
}

/** The copy of a clinic whose page was published once. */
export function copyOf(facts: ClinicFacts): PublishedCopy {
  const { page, suspended, entitled } = facts;
  const about = { v: 1 as const, name: facts.name, phone: clinicPhone(facts) };
  if (page?.state !== 'published' || suspended || !entitled) {
    return { ...about, state: 'stopped', branches: [], doctors: [] };
  }
  const listed = facts.doctors.filter((d) => listingOf(facts, d).listed);
  const halted = facts.doctors.filter((d) => isHalted(facts, d));
  const doctors = [
    ...listed.flatMap((d) => copyDoctor(facts, d, false)),
    ...halted.flatMap((d) => copyDoctor(facts, d, true)),
  ];
  const held = new Set(doctors.flatMap((d) => d.branches.map((b) => b.id)));
  return {
    ...about,
    state: 'published',
    // A branch where nobody listed works has no hours to show.
    branches: facts.branches
      .filter((b) => held.has(b.id))
      .map(({ publicPhone, ...b }) => ({ ...b, phone: publicPhone, hours: hoursOf(listed, b.id) })),
    doctors,
  };
}
