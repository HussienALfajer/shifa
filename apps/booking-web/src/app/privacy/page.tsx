// `<site>/privacy`: the privacy text at the platform's own name.
import type { Metadata } from 'next';
import { text } from '../../lib/text.ts';
import { PrivacyPage } from '../../ui/privacy-page.tsx';

export const metadata: Metadata = { title: text('privacy') };

export default function Page() {
  return <PrivacyPage name={text('platformName')} />;
}
