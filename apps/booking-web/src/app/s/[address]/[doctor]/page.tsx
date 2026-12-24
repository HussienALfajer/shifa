// `najjar.<site>/dr-2`: a doctor's page (slice A-11a-03; screen contract, "doctor page (`A11Doctor`)").
import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import { readDoctor } from '../../../../lib/api.ts';
import { agent, one, pageUrl, settled } from '../../../../lib/load.ts';
import { doctorName, specialtyWord } from '../../../../lib/say.ts';
import { text } from '../../../../lib/text.ts';
import { DoctorPage } from '../../../../ui/doctor-page.tsx';

interface Props {
  params: Promise<{ address: string; doctor: string }>;
  searchParams: Promise<{ branch?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address, doctor: slug } = await params;
  const page = await settled(readDoctor(address, slug, undefined));
  const words = {
    doctor: doctorName(page.doctor),
    specialty: specialtyWord(text, page.doctor.specialty),
    clinic: page.clinicName,
  };
  const title = text('titleDoctor', words);
  const description = text('descriptionDoctor', words);
  // The page of a clinic's only doctor is the clinic's own.
  const alone = page.others.length === 0 && page.doctor.online !== 'halted';
  const url = pageUrl(page.address, alone ? undefined : slug);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'ar_SY' },
    // Kept links still open; the doctor left the listing.
    ...(page.doctor.online === 'halted' ? { robots: { index: false } } : {}),
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { address, doctor: slug } = await params;
  const branch = one((await searchParams).branch);
  const page = await settled(readDoctor(address, slug, undefined));
  // The API serves an old address by its new name; the visitor's address bar follows.
  if (page.address !== address) permanentRedirect(pageUrl(page.address, slug));
  const chosen =
    branch !== undefined && page.branches.some((b) => b.branch.slug === branch)
      ? await settled(readDoctor(address, slug, branch))
      : page;
  return <DoctorPage page={chosen} choices={page.branches} agent={await agent()} />;
}
