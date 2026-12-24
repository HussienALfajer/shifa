// «طباعتي» at `/account/print` and its card on «حسابي» (slice A-08-08; drawing `A08MyPrint`, approved
// 2026-12-23; spec A-08 criteria 30, 31, 53; OD-262): a doctor's own, and nobody else's, not the owner's
// nor a support session's.
import { Callout } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { writesNotes } from '../data.ts';
import { Panel } from '../panel.tsx';
import { usePrintProfile } from './data.ts';
import { MyPrintForm } from './my-print-form.tsx';
import { PageDenied, PageFailed, PageHead, PageLoading } from './page-parts.tsx';
import { usePrintingText } from './text.ts';

export function MyPrintPage() {
  const text = usePrintingText();
  const session = useSignedIn();
  const online = useOnline();
  const tenantId = session?.tenantId ?? '';
  const allowed = writesNotes(session);
  const read = usePrintProfile(tenantId, allowed);
  if (!session) return null;
  let body: ReactNode;
  if (!allowed) body = <PageDenied title={text('myDeniedTitle')} text={text('myDeniedText')} />;
  else if (read.data)
    body = (
      <MyPrintForm
        tenantId={tenantId}
        read={read.data}
        online={online}
        reload={() => read.refetch()}
      />
    );
  else if (read.isError)
    body = <PageFailed title={text('myFailedTitle')} retry={() => void read.refetch()} />;
  else body = <PageLoading />;
  return (
    <AppFrame current="account" title="" description="">
      <PageHead
        from={
          <Link key="account" to="/account">
            {text('crumbAccount')}
          </Link>
        }
        title={text('myTitle')}
        text={text('myText')}
      />
      {allowed && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineUploadText')}
        </Callout>
      )}
      {body}
    </AppFrame>
  );
}

export function MyPrintCard() {
  const text = usePrintingText();
  if (!writesNotes(useSignedIn())) return null;
  return (
    <Panel title={text('myTitle')} caption={text('myText')}>
      <div>
        <Link to="/account/print" className={buttonLinkClass('secondary')}>
          {text('myOpen')}
        </Link>
      </div>
    </Panel>
  );
}
