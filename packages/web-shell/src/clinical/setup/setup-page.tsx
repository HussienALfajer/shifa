// «الإعدادات السريرية» at `/settings/clinical` (slice A-07-15; drawing `A07ClinicalSettings`, approved
// 2026-12-16; spec A-07 criteria 9, 21, 56): for `clinical.setup.manage` (the owner); a support session
// reads; offline reads what was read and saves nothing; anyone else is told whose the page is.
import { Button, Callout, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useReadOnly } from '../../support/support-banner.tsx';
import { Crumbs } from '../crumbs.tsx';
import { useClinicalSetup } from './data.ts';
import { SetupForm } from './setup-form.tsx';
import { useSetupText } from './text.ts';

const CARD = 'rounded-surface border border-border-default bg-bg-surface p-(--shifa-card-padding)';

export function ClinicalSetupPage() {
  const text = useSetupText();
  const session = useSignedIn();
  const online = useOnline();
  const support = useReadOnly();
  const tenantId = session?.tenantId ?? '';
  const allowed = session?.permissions.includes('clinical.setup.manage') === true;
  const read = useClinicalSetup(tenantId, allowed);
  if (!session) return null;

  let body: ReactNode;
  if (!allowed)
    body = (
      <div className={CARD}>
        <EmptyState
          icon="eye-slash"
          headingLevel={2}
          title={text('deniedTitle')}
          description={text('deniedText')}
        />
      </div>
    );
  else if (read.data)
    body = (
      <SetupForm
        // A fresh read starts the form again, the same version too («حمّل القيم الجديدة»).
        key={`${String(read.data.version)}:${String(read.dataUpdatedAt)}`}
        tenantId={tenantId}
        read={read.data}
        readOnly={support || !online}
        reload={() => read.refetch()}
      />
    );
  else if (read.isError)
    body = (
      <div className={CARD}>
        <EmptyState
          icon="warning"
          headingLevel={2}
          title={text('failedTitle')}
          description={text('failedText')}
          actions={
            <Button variant="primary" onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </div>
    );
  else
    body = (
      <div className={CARD}>
        <SkeletonGroup label={text('loading')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      </div>
    );

  return (
    <AppFrame current="settings" title="" description="">
      <Crumbs
        items={[
          <Link key="settings" to="/settings">
            {text('crumbSettings')}
          </Link>,
          text('title'),
        ]}
      />
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('title')}</h1>
        <p className="m-0 text-data leading-body text-text-muted">{text('subtitle')}</p>
      </div>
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
      {read.isRefetchError && (
        <Callout
          tone="danger"
          action={
            <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('refreshFailed')}
        </Callout>
      )}
      {body}
    </AppFrame>
  );
}
