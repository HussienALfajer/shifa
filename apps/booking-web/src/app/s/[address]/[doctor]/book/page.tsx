// `najjar.<site>/dr-2/book`: booking with a doctor in a branch (slice A-11a-05; screen contract,
// "booking (`A11Book`)"). The server reads the doctor, the types and the privacy version; the steps
// run in the browser. Search engines leave it out (spec A-11a criterion 12).
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BookApp } from '../../../../../client/book-app.tsx';
import type { Shop } from '../../../../../client/shop.ts';
import { readDoctor, readPrivacy, readTypes } from '../../../../../lib/api.ts';
import { clockOf, one, settled } from '../../../../../lib/load.ts';
import { doctorName } from '../../../../../lib/say.ts';
import { text } from '../../../../../lib/text.ts';
import { hoursRows } from '../../../../../lib/time.ts';
import { Frame } from '../../../../../ui/frame.tsx';
import { NoScript } from '../../../../../ui/no-script.tsx';

interface Props {
  params: Promise<{ address: string; doctor: string }>;
  searchParams: Promise<{ branch?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address, doctor } = await params;
  const page = await settled(readDoctor(address, doctor, undefined), doctor);
  const title = text('titleBook', { doctor: doctorName(page.doctor), clinic: page.clinicName });
  return { title, robots: { index: false } };
}

export default async function Page({ params, searchParams }: Props) {
  const { address, doctor: slug } = await params;
  const asked = one((await searchParams).branch);
  const first = await settled(readDoctor(address, slug, undefined), slug);
  const { branch } =
    first.branch === null && first.branches.some((b) => b.branch.slug === asked)
      ? await settled(readDoctor(address, slug, asked), slug)
      : first;
  // Halted, by phone only, or a branch still to be chosen: the doctor's own page says so.
  if (first.doctor.online !== 'on' || branch === null) redirect(`/${slug}`);
  const types = await readTypes(first.address, slug, branch.slug);
  if (types.length === 0) redirect(`/${slug}?branch=${branch.slug}`);
  const { version } = await settled(readPrivacy());
  const clock = clockOf(branch.timeZone);
  const today = hoursRows(clock, branch.hours).find((row) => row.today)?.times ?? null;
  const shop: Shop = {
    address: first.address,
    clinic: first.clinicName,
    phone: first.phone,
    doctor: { slug, name: doctorName(first.doctor) },
    branch: {
      slug: branch.slug,
      name: branch.name,
      timeZone: branch.timeZone,
      city: branch.city,
      hoursToday: today,
    },
    types,
    privacyVersion: version,
  };
  return (
    <Frame name={first.clinicName} slim>
      <NoScript phone={first.phone} />
      <BookApp shop={shop} />
    </Frame>
  );
}
