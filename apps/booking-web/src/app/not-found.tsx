// «لا صفحة بهذا العنوان» (slice A-11a-03, drawing `A11Clinic` state `notFound`): the same for a clinic
// that never published, a doctor not shown and a name nobody has.
import { EmptyState } from '@shifa/ui/server';
import type { Metadata } from 'next';
import { text } from '../lib/text.ts';
import { Frame } from '../ui/frame.tsx';

export const metadata: Metadata = { robots: { index: false } };

export default function NotFound() {
  return (
    <Frame name={text('platformName')}>
      <EmptyState
        size="page"
        headingLevel={1}
        icon="magnifying-glass"
        title={text('goneTitle')}
        description={text('goneBody')}
      />
    </Frame>
  );
}
