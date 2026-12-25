// The public answers (spec A-11a criteria 9, 15, 30, 31, 43): pure, from the published copy and the
// computed times. Each names its fields one by one, so an id the copy holds for the API reaches
// nobody.
import type {
  FoundDoctor,
  PublicBranch,
  PublicClinic,
  PublicDoctor,
  PublicDoctorPage,
  PublicNextList,
} from '@shifa/contracts';
import type { CopyBranch, CopyDoctor, PublishedCopy } from './copy.ts';
import { nearness } from './online-times.ts';
import { type ClinicTimes, type DoctorTimes, timesKey } from './times.service.ts';

export interface Site {
  address: string;
  copy: PublishedCopy;
  builtAt: Date;
  /** Null when the times could not be read: the page stands without them. */
  times: ClinicTimes | null;
}

const collator = new Intl.Collator('ar');

const timesAt = ({ times }: Site, doctor: CopyDoctor, branchId: string): DoctorTimes =>
  times?.doctors.get(timesKey(doctor.memberId, branchId)) ?? { next: null, days: [] };

export const branchView = ({ times }: Site, b: CopyBranch): PublicBranch => ({
  slug: b.slug,
  name: b.name,
  address: b.address,
  landmark: b.landmark,
  phone: b.phone,
  pin: b.pin,
  hours: b.hours,
  openNow: ((until) => (until ? { until: until.toISOString() } : null))(times?.openUntil.get(b.id)),
  timeZone: b.timeZone,
  city: b.city,
});

const photoUrl = ({ address }: Site, { slug, photoId }: CopyDoctor): string | null =>
  photoId && `/public/clinics/${address}/doctors/${slug}/photo/${photoId}`;

/** The doctor's branches of the copy, in the page's order. */
export const branchesOf = ({ copy }: Pick<Site, 'copy'>, doctor: CopyDoctor): CopyBranch[] =>
  doctor.branches.flatMap((at) => copy.branches.filter((b) => b.id === at.id));

/** `branch`: the chosen one, whose price is shown. */
function doctorView(site: Site, d: CopyDoctor, branch?: CopyBranch): PublicDoctor {
  const online = d.branches.some((b) => b.online && (!branch || b.id === branch.id));
  return {
    slug: d.slug,
    name: d.name,
    title: 'د.',
    specialty: d.specialty,
    verified: !d.halted,
    photoUrl: photoUrl(site, d),
    text: d.text,
    branches: branchesOf(site, d).map((b) => ({
      slug: b.slug,
      next: timesAt(site, d, b.id).next,
    })),
    online: d.halted ? 'halted' : online ? 'on' : 'off',
    fee: d.branches.find((b) => b.id === branch?.id)?.fee ?? d.fee,
  };
}

/** When they are next free in any branch, as `nearness` counts it. */
export const nearestIn = (site: Site, d: CopyDoctor): number =>
  Math.min(...d.branches.map((b) => nearness(timesAt(site, d, b.id).next)));

/** As the search over all clinics shows them (A-11b criterion 60). */
export const foundDoctorView = (site: Site, d: CopyDoctor): FoundDoctor => ({
  ...doctorView(site, d),
  clinicName: site.copy.name,
  address: site.address,
  places: branchesOf(site, d).map((b) => b.name),
});

/** Listed doctors, the nearest free time first, then by name (criterion 30). */
function inOrder(site: Site): CopyDoctor[] {
  return site.copy.doctors
    .filter((d) => !d.halted)
    .map((doctor) => ({ doctor, at: nearestIn(site, doctor) }))
    .sort(
      (a, b) => (a.at === b.at ? 0 : a.at - b.at) || collator.compare(a.doctor.name, b.doctor.name),
    )
    .map(({ doctor }) => doctor);
}

export function clinicView(site: Site): PublicClinic {
  const { address, copy, builtAt } = site;
  const about = { address, name: copy.name, phone: copy.phone };
  if (copy.state === 'stopped') return { state: 'stopped', ...about };
  const doctors = inOrder(site);
  const listedAt = new Set(doctors.flatMap((d) => d.branches.map((b) => b.id)));
  return {
    state: 'published',
    ...about,
    branches: copy.branches.filter((b) => listedAt.has(b.id)).map((b) => branchView(site, b)),
    doctors: doctors.map((d) => doctorView(site, d)),
    updatedAt: builtAt.toISOString(),
  };
}

export const nextView = (site: Site): PublicNextList => ({
  doctors: inOrder(site).flatMap((d) =>
    branchesOf(site, d).flatMap((b) => {
      const { next } = timesAt(site, d, b.id);
      return next ? [{ slug: d.slug, branchSlug: b.slug, next }] : [];
    }),
  ),
});

/** `branch` null: a doctor in two branches, to choose from before any time (criterion 31). */
export function doctorPageView(
  site: Site,
  doctor: CopyDoctor,
  branch: CopyBranch | null,
): PublicDoctorPage {
  const { address, copy } = site;
  const chosen = branch && timesAt(site, doctor, branch.id);
  return {
    clinicName: copy.name,
    address,
    phone: branch?.phone ?? copy.phone,
    doctor: doctorView(site, doctor, branch ?? undefined),
    branch: branch && branchView(site, branch),
    next: chosen?.next ?? null,
    days: chosen?.days ?? [],
    branches: branch
      ? []
      : branchesOf(site, doctor).map((b) => ({
          branch: branchView(site, b),
          next: timesAt(site, doctor, b.id).next,
        })),
    others: inOrder(site)
      .filter((d) => d.slug !== doctor.slug)
      .map((d) => ({
        slug: d.slug,
        name: d.name,
        specialty: d.specialty,
        photoUrl: photoUrl(site, d),
      })),
  };
}
