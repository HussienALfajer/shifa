// «تطبيق المريض» at `/settings/patient-app` (slice A-11b-06; drawing `A11bAppSettings`, approved
// 2026-12-24; spec A-11b criteria 21, 24, 56): for `clinic.settings.manage` (the owner); a support
// session reads; offline reads what was read and saves nothing; anyone else is told whose the page is.
import { Callout } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import {
  PageDenied,
  PageFailed,
  PageHead,
  PageLoading,
} from '../../clinical/printing/page-parts.tsx';
import { useReadOnly } from '../../support/support-banner.tsx';
import { useClinicAppText } from '../text.ts';
import { useAppSettings } from './data.ts';
import { SettingsForm } from './settings-form.tsx';

export function PatientAppSettingsPage() {
  const text = useClinicAppText();
  const session = useSignedIn();
  const online = useOnline();
  const support = useReadOnly();
  const tenantId = session?.tenantId ?? '';
  const allowed = session?.permissions.includes('clinic.settings.manage') === true;
  const read = useAppSettings(tenantId, allowed);
  if (!session) return null;

  let body: ReactNode;
  if (!allowed)
    body = <PageDenied title={text('settingsDeniedTitle')} text={text('settingsDeniedText')} />;
  else if (read.data)
    body = <SettingsForm tenantId={tenantId} read={read.data} readOnly={support || !online} />;
  else if (read.isError)
    body = <PageFailed title={text('settingsFailedTitle')} retry={() => void read.refetch()} />;
  else body = <PageLoading />;

  return (
    <AppFrame current="settings" title="" description="">
      <PageHead
        from={
          <Link key="settings" to="/settings">
            {text('settingsCrumb')}
          </Link>
        }
        title={text('settingsTitle')}
        text={text('settingsText')}
      />
      {allowed && support && (
        <Callout tone="info" title={text('settingsSupportTitle')}>
          {text('settingsSupportText')}
        </Callout>
      )}
      {allowed && !support && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('settingsOfflineTitle')}>
          {text('settingsOfflineText')}
        </Callout>
      )}
      {body}
    </AppFrame>
  );
}
