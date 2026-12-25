// `najjar.<site>/my`: «مواعيدي» in this clinic (slice A-11a-05; screen contract, "«مواعيدي» (`A11My`)"). A
// stopped page keeps it: what was booked stays (spec A-11a criterion 43).
import type { Metadata } from 'next';
import { type Home, MyApp } from '../../../../client/my-app.tsx';
import { readClinic, readPrivacy } from '../../../../lib/api.ts';
import { settled } from '../../../../lib/load.ts';
import { text } from '../../../../lib/text.ts';
import { Frame } from '../../../../ui/frame.tsx';
import { NoScript } from '../../../../ui/no-script.tsx';

interface Props {
  params: Promise<{ address: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const { name } = await settled(readClinic(address), 'my');
  return { title: text('titleMine', { clinic: name }), robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const { address } = await params;
  const { name, phone, branches } = await settled(readClinic(address), 'my');
  const { version } = await settled(readPrivacy());
  const home: Home = {
    clinic: name,
    phone,
    zone: branches?.[0]?.timeZone ?? 'Asia/Damascus',
    privacyVersion: version,
  };
  return (
    <Frame name={name} slim mine={false}>
      <NoScript phone={phone} />
      <MyApp home={home} />
    </Frame>
  );
}
