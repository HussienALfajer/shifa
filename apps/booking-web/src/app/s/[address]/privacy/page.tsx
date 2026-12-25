// `najjar.<site>/privacy`: the platform's privacy text under the clinic's name.
import type { Metadata } from 'next';
import { readClinic } from '../../../../lib/api.ts';
import { pageUrl, settled } from '../../../../lib/load.ts';
import { text } from '../../../../lib/text.ts';
import { PrivacyPage } from '../../../../ui/privacy-page.tsx';

export const metadata: Metadata = { title: text('privacy'), robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const clinic = await settled(readClinic(address), 'privacy');
  return <PrivacyPage name={clinic.name} back={pageUrl(clinic.address)} />;
}
