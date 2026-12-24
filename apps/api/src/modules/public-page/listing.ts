// Who is shown and why not (spec A-11a criteria 8, 42, 46): pure. A doctor is listed only while all
// five hold; the first that ends takes them off the page. The words here reach the clinic's owner
// and the doctor themselves, never a stranger.
import type { Listing, ListingCheck, PublicPageCheck } from '@shifa/contracts';
import type { ClinicFacts, DoctorFacts } from './facts.ts';

const check = (
  key: ListingCheck['key'],
  ok: boolean,
  detail: ListingCheck['detail'] = null,
): ListingCheck => ({ key, ok, detail: ok ? null : detail });

const latest = (...stamps: (Date | null | undefined)[]): Date | null => {
  const times = stamps.flatMap((s) => (s ? [s.getTime()] : []));
  return times.length === stamps.length ? new Date(Math.max(...times)) : null;
};

export function listingOf(clinic: ClinicFacts, doctor: DoctorFacts): Listing {
  const { page, suspended, entitled } = clinic;
  const { profile, row, weeks, verification } = doctor;
  const state = page?.state ?? 'never';
  const checks: ListingCheck[] = [
    check(
      'verified',
      verification === 'verified',
      verification === 'verified' ? null : verification,
    ),
    check('agreed', row?.agreed === true),
    check(
      'has_week',
      weeks.some((w) => w.shifts.length > 0),
    ),
    check(
      'clinic_published',
      state === 'published' && !suspended,
      suspended ? 'suspended' : state === 'published' ? null : state,
    ),
    check('entitled', entitled),
  ];
  const listed = checks.every((c) => c.ok);
  const since = listed ? latest(profile?.verifiedAt, row?.agreedAt, page?.publishedAt) : null;
  return { listed, since: since?.toISOString() ?? null, checks };
}

/** Listed but for the platform's stop: only links kept lead there, and it takes no booking. */
export function isHalted(clinic: ClinicFacts, doctor: DoctorFacts): boolean {
  return (
    doctor.verification === 'stopped' &&
    (doctor.profile?.approvedName ?? null) !== null &&
    listingOf(clinic, doctor).checks.every((c) => c.ok || c.key === 'verified')
  );
}

/** What publishing needs (criterion 42): one doctor ready to show with hours, an address, a phone. */
export function pageChecks({ branches, doctors, entitled }: ClinicFacts): PublicPageCheck[] {
  const ready = doctors.filter(
    (d) => entitled && d.verification === 'verified' && d.row?.agreed === true,
  );
  const withHours = (ready.length > 0 ? ready : doctors).some((d) =>
    d.weeks.some((w) => w.shifts.length > 0),
  );
  return [
    { key: 'doctor_ready', ok: ready.length > 0 },
    { key: 'branch_address', ok: branches.some((b) => (b.address ?? '').trim() !== '') },
    { key: 'public_phone', ok: branches.some((b) => b.publicPhone !== null) },
    { key: 'schedule', ok: withHours },
  ];
}
