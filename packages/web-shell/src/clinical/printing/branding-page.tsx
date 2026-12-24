// «هوية العيادة والطباعة» at `/settings/print` (slice A-08-08; drawing `A08Branding`, approved 2026-12-23;
// spec A-08 criteria 28, 29, 32, 35, 51, 52): for `clinic.settings.manage`; a support session reads it;
// offline reads what was read and saves nothing; anyone else is told whose the page is.
import { Callout } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useReadOnly } from '../../support/support-banner.tsx';
import { BrandingForm } from './branding-form.tsx';
import { usePrintSettings } from './data.ts';
import { PageDenied, PageFailed, PageHead, PageLoading } from './page-parts.tsx';
import { usePrintingText } from './text.ts';

export function BrandingPage() {
  const text = usePrintingText();
  const session = useSignedIn();
  const online = useOnline();
  const support = useReadOnly();
  const tenantId = session?.tenantId ?? '';
  const allowed = session?.permissions.includes('clinic.settings.manage') === true;
  const read = usePrintSettings(tenantId, allowed);
  if (!session) return null;
  let body: ReactNode;
  if (!allowed) body = <PageDenied title={text('deniedTitle')} text={text('deniedText')} />;
  else if (read.data)
    body = (
      <BrandingForm
        tenantId={tenantId}
        branchId={session.branchId}
        read={read.data}
        readOnly={support || !online}
      />
    );
  else if (read.isError)
    body = <PageFailed title={text('failedTitle')} retry={() => void read.refetch()} />;
  else body = <PageLoading />;
  return (
    <AppFrame current="settings" title="" description="">
      <PageHead
        from={
          <Link key="settings" to="/settings">
            {text('crumbSettings')}
          </Link>
        }
        title={text('brandingTitle')}
        text={text('brandingText')}
      />
      {allowed && support && (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportText')}
        </Callout>
      )}
      {allowed && !support && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {body}
    </AppFrame>
  );
}
