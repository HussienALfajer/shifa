// The frame of a doctor's pages about patients (slice A-11a-03; `A11Verify`, `A11Profile`, approved
// 2026-12-24): «حسابي» with the chips between its three pages. Only a doctor has them; a support
// session reads the clinic, never an account.
import { Callout } from '@shifa/ui';
import { Navigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { ChipNav } from '../chip-nav.tsx';
import { isSupport } from '../guard.ts';
import { Denied } from '../public-page/frame.tsx';
import { usePublicPageText } from '../public-page/text.ts';
import { isDoctor } from './data.ts';
import { useVerificationText } from './text.ts';

export type AccountTab = 'me' | 'verify' | 'profile';
const TABS = [
  ['me', '/account', 'tabMe'],
  ['verify', '/account/verification', 'tabVerify'],
  ['profile', '/account/public-profile', 'tabProfile'],
] as const;

/** The chips, for a doctor; nobody else has another page of the account. */
export function AccountChips({ current }: { current: AccountTab }) {
  const text = useVerificationText();
  if (!isDoctor(useSignedIn())) return null;
  return (
    <ChipNav
      label={text('tabs')}
      pages={TABS.map(([tab, to, label]) => ({ to, label: text(label), current: tab === current }))}
    />
  );
}

export function DoctorFrame({
  tab,
  deniedTitle,
  children,
}: {
  tab: AccountTab;
  deniedTitle: string;
  children: ReactNode;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const session = useSignedIn();
  const online = useOnline();
  if (isSupport(session)) return <Navigate to="/" replace />;
  if (!session) return null;
  const allowed = isDoctor(session);
  return (
    <AppFrame current="account" title={text('account')} description={text('accountText')}>
      <AccountChips current={tab} />
      {allowed && !online && (
        <Callout tone="warning" icon="wifi-slash" title={page('offlineTitle')}>
          {page('offlineText')}
        </Callout>
      )}
      {allowed ? children : <Denied title={deniedTitle}>{text('deniedText')}</Denied>}
    </AppFrame>
  );
}
