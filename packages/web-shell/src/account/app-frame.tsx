// The frame of clinic web's signed-in pages (slice A-01-10 checkpoint 2; prototype `Account10`,
// approved 2026-11-24): the top bar (the logo, the clinic, the recovery-codes badge when two or
// fewer are left — improvement b — and the person's avatar) and the navigation at the start of
// the line (الرئيسية, the owner's «إعدادات العيادة», حسابي, خروج). On a phone the navigation
// opens over the page from a menu button. The bar's clinic is the header switcher (A-01-08
// checkpoint 2, `switcher/clinic-switcher.tsx`); the owner's «الفريق» came with checkpoint 3
// (`team/`), «الفروع» with checkpoint 4 (`branches/`; not for a solo clinic, whose owner adds the
// second branch from the clinic's settings). A-02-10: above the bar, the support session's strip
// or the owner's support banners, then the announcement banner; the plan's capabilities read with
// the session; a support session names its clinic without a switcher and a refused write.
import type { CommonKey } from '@shifa/i18n';
import {
  Avatar,
  Badge,
  Button,
  Callout,
  CountBadge,
  cn,
  Icon,
  IconButton,
  type IconName,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import logoColour from '../../../../docs/brand/logo/shifa-logo-horizontal-color.svg';
import logoReverse from '../../../../docs/brand/logo/shifa-logo-horizontal-reverse.svg';
import { AnnouncementBanner } from '../announcement-banner.tsx';
import { useWorkingBranch } from '../appointments/branch.ts';
import { useNeedsMovingCount } from '../appointments/data.ts';
import { useAppointmentText } from '../appointments/text.ts';
import { useIsPhone } from '../auth/media.ts';
import { BRANCHES, useLimit } from '../capabilities.ts';
import { ExportNotices } from '../clinic-export/notice.tsx';
import { KeptTray } from '../clinical/device/tray.tsx';
import { UploadTray } from '../clinical/files/tray.tsx';
import { isSupport } from '../guard.ts';
import { Bell } from '../messaging/notices/bell.tsx';
import { hasNotices, sendsMessages, useTaskCount } from '../messaging/reception-data.ts';
import { useMessagingText } from '../messaging/text.ts';
import { MessagingWatch } from '../messaging/watch.tsx';
import { useRequestCounts } from '../online-requests/data.ts';
import { useRequestText } from '../online-requests/text.ts';
import { holds } from '../patients/data.ts';
import { reportsAccess } from '../reporting/data.ts';
import { schedulingAccess } from '../scheduling/data.ts';
import type { SessionView } from '../session.ts';
import { OwnerSupportBanners } from '../support/owner-support.tsx';
import { ReadOnlyRefused, SupportSessionBanner } from '../support/support-banner.tsx';
import { ClinicSwitcher } from '../switcher/clinic-switcher.tsx';
import { useText } from '../text.ts';
import { useSignOut } from '../use-sign-out.ts';
import { isOwner, useActiveClinic, useMfaStatus, useProfile, useSignedIn } from './data.ts';

export const LOW_CODES = 2;

type Place =
  | 'home'
  | 'patients'
  | 'messages'
  | 'appointments'
  | 'needsMoving'
  | 'requests'
  | 'queue'
  | 'myQueue'
  | 'account'
  | 'settings'
  | 'team'
  | 'branches'
  | 'scheduling'
  | 'myHours'
  | 'billing'
  | 'reports'
  | 'papers';

/** The owner's places: a member has no item for them. */
const OWNER_ONLY: ReadonlySet<Place> = new Set(['team', 'branches', 'settings']);

const ITEMS: {
  place: Place;
  to:
    | '/'
    | '/patients'
    | '/messages'
    | '/appointments'
    | '/appointments/needs-moving'
    | '/appointments/requests'
    | '/queue'
    | '/queue/mine'
    | '/account'
    | '/settings'
    | '/team'
    | '/branches'
    | '/settings/scheduling/hours'
    | '/account/hours'
    | '/billing'
    | '/reports'
    | '/papers';
  icon: IconName;
  key: CommonKey;
}[] = [
  { place: 'home', to: '/', icon: 'house', key: 'navHome' },
  { place: 'patients', to: '/patients', icon: 'users', key: 'navPatients' },
  // A-09-06: «الرسائل» with `messages.send`, and how many wait to be sent by hand.
  { place: 'messages', to: '/messages', icon: 'share', key: 'navMessages' },
  // A-04-07: the calendar, and the appointments to move with their count (hidden at 0).
  { place: 'appointments', to: '/appointments', icon: 'calendar', key: 'navAppointments' },
  {
    place: 'needsMoving',
    to: '/appointments/needs-moving',
    icon: 'warning',
    key: 'navNeedsMoving',
  },
  // A-11a-05: «طلبات الحجز», once a doctor of the branch takes online bookings after approval.
  { place: 'requests', to: '/appointments/requests', icon: 'calendar-plus', key: 'navRequests' },
  // A-05-11: «الدور اليوم» with `queue.view`.
  { place: 'queue', to: '/queue', icon: 'bell', key: 'navQueue' },
  // A-05-15: «دوري», a doctor's own queue (`queue.call` held as a doctor).
  { place: 'myQueue', to: '/queue/mine', icon: 'users', key: 'navMyQueue' },
  // A-06-10: «الحسابات» with `billing.view`.
  { place: 'billing', to: '/billing', icon: 'wallet-money', key: 'navBilling' },
  // A-12-05: «التقارير» with any report's key.
  { place: 'reports', to: '/reports', icon: 'chart', key: 'navReports' },
  // A-08-08: «أوراق اليوم» with `clinical.documents.print`.
  { place: 'papers', to: '/papers', icon: 'printer', key: 'navPapers' },
  { place: 'team', to: '/team', icon: 'users', key: 'navTeam' },
  { place: 'branches', to: '/branches', icon: 'buildings', key: 'navBranches' },
  // A-04-08: «إعدادات المواعيد» for `schedules.manage`; a doctor's own «أوقات عملي» otherwise.
  { place: 'scheduling', to: '/settings/scheduling/hours', icon: 'clock', key: 'navScheduling' },
  { place: 'myHours', to: '/account/hours', icon: 'clock', key: 'navMyHours' },
  { place: 'settings', to: '/settings', icon: 'gear', key: 'navClinicSettings' },
  { place: 'account', to: '/account', icon: 'user', key: 'navAccount' },
];

/** A doctor who calls their own queue («دوري», A-05-15): the doctor role and `queue.call`. */
function doctorCalls(session: ReturnType<typeof useSignedIn>): boolean {
  return (
    session?.permissions.includes('queue.call') === true &&
    session.roles.some((r) => r.role === 'doctor')
  );
}

const NAV_ITEM = cn(
  'flex h-(--shifa-size-control-md) items-center gap-3 rounded-control px-3 font-medium text-text-default no-underline',
  'hover:bg-selection-subtle focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
  'aria-[current=page]:bg-selection-default aria-[current=page]:font-semibold',
);

function MovingCount({ count }: { count: number }) {
  const text = useAppointmentText();
  if (count === 0) return null;
  return <CountBadge tone="danger" count={count} label={text('navNeedsMovingCount', { count })} />;
}

function WaitingCount({ session, counts }: { session: SessionView; counts: boolean }) {
  const text = useMessagingText();
  const { data } = useTaskCount(
    session.tenantId ?? '',
    useWorkingBranch(),
    counts && sendsMessages(session),
  );
  const count = counts ? (data?.count ?? 0) : 0;
  if (count === 0) return null;
  return <CountBadge tone="danger" count={count} label={text('tasksCount', { count })} />;
}

function RequestCount({ count }: { count: number }) {
  const text = useRequestText();
  if (count === 0) return null;
  return <CountBadge tone="danger" count={count} label={text('navCount', { count })} />;
}

function CodesBadge({ userId }: { userId: string }) {
  const text = useText();
  const { data } = useMfaStatus(userId);
  const left = data?.enrolled === true ? data.recoveryCodesLeft : null;
  if (left === null || left > LOW_CODES) return null;
  return <Badge tone="warning">{text('headerCodesLeft', { count: left })}</Badge>;
}

export function AppFrame({
  current,
  title,
  description,
  actions,
  banner,
  sticks = false,
  children,
}: {
  current: Place;
  title: string;
  description: string;
  /** Beside the title, at the end of the line («مريض جديد», A-03-09). */
  actions?: ReactNode;
  /** Above the bar, after the announcements: what is true of the whole page («غير متصل», A-13-03). */
  banner?: ReactNode;
  /**
   * Its bars stay in sight while it scrolls (B-01-05). Otherwise `main` is what sticky keeps to, and
   * it never scrolls itself: a wide child scrolls in it sideways instead.
   */
  sticks?: boolean;
  children: ReactNode;
}) {
  const text = useText();
  const session = useSignedIn();
  const phone = useIsPhone();
  const [menu, setMenu] = useState(false);
  const signOut = useSignOut();
  const userId = session?.userId ?? '';
  const { data: profile } = useProfile(userId);
  const owner = isOwner(session);
  const support = isSupport(session);
  const clinic = useActiveClinic(session);
  // Read with the session on every page and kept for offline (A-02-10).
  const branchLimit = useLimit(session?.tenantId, BRANCHES);
  const [ownerEnded, setOwnerEnded] = useState(false);
  // Branch screens only once the clinic is known to have two or more branches; a support session
  // has no clinic of its own in GET /me/clinics, so the plan's count of active branches says it.
  const multiBranch = support ? (branchLimit?.used ?? 0) > 1 : clinic?.solo === false;
  const showNav = !phone || menu;
  const manages = session?.permissions.includes('appointments.manage') === true;
  // In «كل الفروع» each list opens on one branch: its number beside the home page's, of every branch,
  // would read as the whole. The home page says how many wait and where (A-13 audit).
  const counts = support || (session?.branchId ?? null) !== null || !multiBranch;
  const working = useWorkingBranch();
  const moving = useNeedsMovingCount(session?.tenantId ?? '', working, manages && counts);
  const requests = useRequestCounts(
    session?.tenantId ?? '',
    counts ? (working === null ? [] : [working]) : (clinic?.branches ?? []).map((b) => b.id),
    // A support session looks at them, as it does on the page itself.
    holds(session, 'booking.requests.decide'),
  );
  const schedules = schedulingAccess(session);
  // The owner's settings are theirs alone; who sets the messages up gets that one page (A-09-05).
  const setsMessages = session?.permissions.includes('messages.setup.manage') === true;
  // A support session has no account of its own to manage here: «حسابي» is absent (A-02-10).
  const shown = (place: Place) =>
    (!OWNER_ONLY.has(place) || owner || (place === 'settings' && setsMessages)) &&
    (place !== 'branches' || multiBranch) &&
    (place !== 'account' || !support) &&
    // «المرضى» with `patients.view` (A-03-09; criterion 23).
    (place !== 'patients' || session?.permissions.includes('patients.view') === true) &&
    (place !== 'messages' || sendsMessages(session)) &&
    // «تحتاج نقلاً» with `appointments.manage` (A-04-07; screen contract `A04NeedsMoving`).
    (place !== 'needsMoving' || manages) &&
    (place !== 'requests' || current === 'requests' || requests.show) &&
    (place !== 'appointments' || session?.permissions.includes('appointments.view') === true) &&
    (place !== 'queue' || session?.permissions.includes('queue.view') === true) &&
    (place !== 'myQueue' || doctorCalls(session)) &&
    // Hours for `schedules.manage`; a setup-only member is taken on to «أنواع المواعيد».
    (place !== 'scheduling' || schedules.manage || schedules.setup || schedules.queueSetup) &&
    (place !== 'myHours' || schedules.ownOnly) &&
    (place !== 'billing' || session?.permissions.includes('billing.view') === true) &&
    (place !== 'reports' || reportsAccess(session).view) &&
    // A support session prints nothing.
    (place !== 'papers' ||
      (session?.permissions.includes('clinical.documents.print') === true && !support));
  return (
    <div className="flex min-h-dvh flex-col bg-bg-app font-ui text-text-default">
      {session && support && <SupportSessionBanner session={session} />}
      {owner && !support && (
        <OwnerSupportBanners
          onEnded={() => {
            setOwnerEnded(true);
          }}
        />
      )}
      {owner && !support && <ExportNotices />}
      <AnnouncementBanner />
      {banner}
      <header
        className={cn(
          'relative flex h-(--shifa-size-row) shrink-0 items-center border-b border-border-default bg-bg-surface',
          // On a phone the room goes to the name of the branch.
          phone ? 'gap-1 px-2' : 'gap-3 px-4',
        )}
      >
        {phone && (
          <IconButton
            icon="list"
            label={text('navMenu')}
            variant="ghost"
            aria-expanded={menu}
            onClick={() => {
              setMenu((m) => !m);
            }}
          />
        )}
        <img
          src={logoColour}
          alt={text('appName')}
          // On a phone the row is tight, and the name beside it would read as one phrase with it.
          className={cn('h-auto w-(--shifa-width-24) dark:hidden', phone && 'me-2')}
        />
        <img
          src={logoReverse}
          alt={text('appName')}
          className={cn('hidden h-auto w-(--shifa-width-24) dark:block', phone && 'me-2')}
        />
        {session?.support ? (
          // No switching in a support session: the clinic it reads, named.
          <span
            className="inline-flex min-w-0 items-center gap-2 text-data font-medium"
            title={text('supportNoSwitch')}
          >
            <Icon name="eye" />
            <span className="truncate">{session.support.clinicName}</span>
          </span>
        ) : (
          session && <ClinicSwitcher session={session} />
        )}
        <span className="flex-1" />
        <KeptTray />
        <UploadTray />
        {session && <CodesBadge userId={userId} />}
        {session && !support && <Bell key={session.tenantId} session={session} />}
        {session && !support && (sendsMessages(session) || hasNotices(session)) && (
          <MessagingWatch key={`${session.tenantId ?? ''} ${userId}`} session={session} />
        )}
        {/* Once the name is known: an image named "" fails axe (role-img-alt) while GET /me runs. */}
        {profile && <Avatar name={profile.name} size="sm" />}
      </header>
      <div className="relative flex min-h-0 flex-1">
        {showNav && (
          <nav
            aria-label={text('navLabel')}
            className={cn(
              'flex w-(--shifa-width-60) shrink-0 flex-col gap-1 border-e border-border-default bg-bg-surface px-3 py-4',
              // Over the page, from under the bar to the screen's bottom, «خروج» always in view.
              phone && 'fixed start-0 top-(--shifa-size-row) bottom-0 z-10 shadow-overlay',
            )}
          >
            {ITEMS.filter((item) => shown(item.place)).map((item) => (
              <Link
                key={item.place}
                to={item.place === 'settings' && !owner ? '/settings/messages' : item.to}
                className={NAV_ITEM}
                // The page names its place: «إعدادات العيادة» is not current under
                // `/settings/scheduling/…` (A-04-08), nor «حسابي» under `/account/hours`.
                activeOptions={{ exact: true }}
                aria-current={item.place === current ? 'page' : undefined}
                onClick={() => {
                  setMenu(false);
                }}
              >
                <Icon name={item.icon} />
                <span className="flex-1">{text(item.key)}</span>
                {item.place === 'needsMoving' && (
                  <MovingCount count={counts ? (moving.data ?? 0) : 0} />
                )}
                {item.place === 'requests' && <RequestCount count={counts ? requests.count : 0} />}
                {item.place === 'messages' && session && (
                  <WaitingCount session={session} counts={counts} />
                )}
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
        <main
          className={cn(
            'flex min-w-0 flex-1 flex-col gap-5 px-4 py-5 md:px-8 md:py-7',
            sticks ? 'overflow-x-clip' : 'overflow-auto',
          )}
        >
          {/* A page whose record header is its heading (a patient's chart, A-03-09) passes none. */}
          {title !== '' && (
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
                <p className="m-0 text-data leading-body text-text-muted">{description}</p>
              </div>
              {actions}
            </div>
          )}
          <ReadOnlyRefused />
          {ownerEnded && (
            <Callout tone="success" title={text('ownerSupportEndedTitle')}>
              {text('ownerSupportEndedText')}
            </Callout>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
