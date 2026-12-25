// The frame of admin web's signed-in pages (slice A-01-10 checkpoint 3; prototype `Main` on
// "Shifa Screens · Admin web", approved 2026-11-24): the top bar (the logo, «إدارة شفاء», the
// person's avatar) and the navigation at the start of the line («العيادات», «خروج»). Its pages are
// drawn for the desktop; «القوائم السريرية» for a phone too (`A07ClinicalListsPhone`, slice A-07-15),
// where the navigation opens over the page from a menu button, as in clinic web.
import { Avatar, Button, cn, Icon, IconButton } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import logoColour from '../../../../docs/brand/logo/shifa-logo-horizontal-color.svg';
import logoReverse from '../../../../docs/brand/logo/shifa-logo-horizontal-reverse.svg';
import { useProfile, useSignedIn } from '../account/data.ts';
import { useIsPhone } from '../auth/media.ts';
import { Crumbs } from '../clinical/crumbs.tsx';
import { useMessagingText } from '../messaging/text.ts';
import { useText } from '../text.ts';
import { useSignOut } from '../use-sign-out.ts';

const NAV_ITEM = cn(
  'flex h-(--shifa-size-control-md) items-center gap-3 rounded-control px-3 font-medium text-text-default no-underline',
  'hover:bg-selection-subtle focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
  'aria-[current=page]:bg-selection-default aria-[current=page]:font-semibold',
);

const ADMIN_NAV = [
  { to: '/verification', icon: 'check-circle', label: 'navVerification' },
  { to: '/flags', icon: 'list', label: 'navFlags' },
  { to: '/announcements', icon: 'bell', label: 'navAnnouncements' },
  { to: '/places', icon: 'buildings', label: 'navPlaces' },
  { to: '/clinical-lists', icon: 'stethoscope', label: 'navClinicalLists' },
  { to: '/voice-packs', icon: 'volume-loud', label: 'navVoicePacks' },
] as const;

export function AdminFrame({
  crumbs,
  title,
  description,
  actions,
  children,
}: {
  /** The path to a page inside another («توثيق الأطباء › …», A-11a-03). */
  crumbs?: readonly ReactNode[];
  title: ReactNode;
  description?: ReactNode;
  /** Buttons at the end of the title's line. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const text = useText();
  const messaging = useMessagingText();
  const session = useSignedIn();
  const { data: profile } = useProfile(session?.userId ?? '');
  const signOut = useSignOut();
  const phone = useIsPhone();
  const [menu, setMenu] = useState(false);
  const closeMenu = () => {
    setMenu(false);
  };
  return (
    <div className="flex min-h-dvh flex-col bg-bg-app font-ui text-text-default">
      <header className="flex h-(--shifa-size-row) shrink-0 items-center gap-3 border-b border-border-default bg-bg-surface px-4">
        {phone && (
          <IconButton
            icon="list"
            label={text('navMenu')}
            variant="ghost"
            aria-expanded={menu}
            onClick={() => {
              setMenu((open) => !open);
            }}
          />
        )}
        <img
          src={logoColour}
          alt={text('appName')}
          className="h-auto w-(--shifa-width-24) dark:hidden"
        />
        <img
          src={logoReverse}
          alt={text('appName')}
          className="hidden h-auto w-(--shifa-width-24) dark:block"
        />
        <span className="text-data font-medium">{text('adminAppName')}</span>
        <span className="flex-1" />
        <Avatar name={profile?.name ?? ''} size="sm" />
      </header>
      <div className="flex min-h-0 flex-1">
        {(!phone || menu) && (
          <nav
            aria-label={text('navLabel')}
            className={cn(
              'flex w-(--shifa-width-60) shrink-0 flex-col gap-1 border-e border-border-default bg-bg-surface px-3 py-4',
              phone && 'fixed start-0 top-(--shifa-size-row) bottom-0 z-10 shadow-overlay',
            )}
          >
            <Link
              to="/"
              className={NAV_ITEM}
              activeOptions={{ includeSearch: false }}
              activeProps={{ 'aria-current': 'page' }}
              onClick={closeMenu}
            >
              <Icon name="house" />
              {text('navClinics')}
            </Link>
            {/* A-09-05: «واتساب المنصة», beside the clinics as `A09Platform` draws it. */}
            <Link
              to="/whatsapp"
              className={NAV_ITEM}
              activeProps={{ 'aria-current': 'page' }}
              onClick={closeMenu}
            >
              <Icon name="phone" />
              {messaging('adminNav')}
            </Link>
            {/* A-02-09: the drawn navigation of `A02Flags`, `A02Announcements`, `A02Cities`. */}
            {ADMIN_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={NAV_ITEM}
                activeProps={{ 'aria-current': 'page' }}
                onClick={closeMenu}
              >
                <Icon name={item.icon} />
                {text(item.label)}
              </Link>
            ))}
            <span className="flex-1" />
            <Button
              variant="ghost"
              startIcon="sign-out"
              className="justify-start"
              onClick={signOut}
            >
              {text('signOutShort')}
            </Button>
          </nav>
        )}
        <main className="flex min-w-0 flex-1 flex-col gap-5 overflow-auto px-4 py-5 md:px-8 md:py-7">
          {crumbs !== undefined && <Crumbs items={crumbs} />}
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
              <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
              {description !== undefined && (
                <p className="m-0 text-data leading-body text-text-muted">{description}</p>
              )}
            </div>
            {actions}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
