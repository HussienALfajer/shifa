// `najjar.<site>/`: the clinic's page, or its one doctor's (slice A-11a-03; screen contract, "Clinic
// page (`A11Clinic`)").
import type { Metadata } from 'next';
import { readClinic, readDoctor } from '../../../lib/api.ts';
import { agent, one, pageUrl, settled } from '../../../lib/load.ts';
import { text } from '../../../lib/text.ts';
import { ClinicPage } from '../../../ui/clinic-page.tsx';
import { DoctorPage } from '../../../ui/doctor-page.tsx';
import { StoppedPage } from '../../../ui/stopped-page.tsx';

interface Props {
  params: Promise<{ address: string }>;
  searchParams: Promise<{ branch?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const clinic = await settled(readClinic(address));
  if (clinic.state === 'stopped') return { title: clinic.name, robots: { index: false } };
  const title = text('titleClinic', { clinic: clinic.name });
  const description = text('descriptionClinic', { clinic: clinic.name });
  return {
    title,
    description,
    alternates: { canonical: pageUrl(clinic.address) },
    openGraph: { title, description, url: pageUrl(clinic.address), locale: 'ar_SY' },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { address } = await params;
  const branch = one((await searchParams).branch);
  const clinic = await settled(readClinic(address));
  if (clinic.state === 'stopped') return <StoppedPage clinic={clinic} />;
  const [only, ...rest] = clinic.doctors ?? [];
  if (only !== undefined && rest.length === 0) {
    const page = await settled(readDoctor(clinic.address, only.slug, undefined));
    const chosen =
      branch !== undefined && page.branches.some((b) => b.branch.slug === branch)
        ? await settled(readDoctor(clinic.address, only.slug, branch))
        : page;
    return <DoctorPage page={chosen} choices={page.branches} agent={await agent()} alone />;
  }
  return <ClinicPage clinic={clinic} branch={branch} agent={await agent()} />;
}
