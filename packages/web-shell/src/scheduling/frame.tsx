// «إعدادات المواعيد» (slice A-04-08 part 0; gap 19 of A-04-01): the scheduling settings as tabs
// over the clinic frame. `schedules.manage` holds «أوقات العمل» and «الإجازات والاستثناءات»,
// `scheduling.setup.manage` «أنواع المواعيد» and «الغرف والكراسي» (part 2: the clinic's types and
// a branch's rooms, chosen on that page, so no branch select here); a doctor with
// `schedules.manage_own` only gets «أوقات عملي» and «إجازاتي», reached from the navigation. The
// branch is the session's active branch; a clinic-wide session (the owner on «كل الفروع») picks
// one here, since hours and exceptions are per branch.
import { Select, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { useCapabilities } from '../capabilities.ts';
import { AskLeave } from '../clinical/leave.tsx';
import type { SessionView } from '../session.ts';
import { ReadOnlyNote } from '../support/support-banner.tsx';
import { VOICE_FEATURE } from '../voice/feature.ts';
import { type SchedulingAccess, schedulingAccess } from './data.ts';
import { useSchedulingText } from './text.ts';

export type SchedulingTab =
  | 'hours'
  | 'exceptions'
  | 'types'
  | 'rooms'
  | 'queue'
  | 'screens'
  | 'voice';

/** Types and rooms (part 2): `scheduling.setup.manage`, the clinic's setup, not per branch. */
const SETUP_TABS: readonly SchedulingTab[] = ['types', 'rooms'];
const isSetup = (tab: SchedulingTab) => SETUP_TABS.includes(tab);
/** «إعدادات الدور», «الشاشات» (A-05-15) and «الصوت» (A-10-05): `queue.setup.manage`, per branch. */
const QUEUE_TABS: readonly SchedulingTab[] = ['queue', 'screens', 'voice'];
const isQueue = (tab: SchedulingTab) => QUEUE_TABS.includes(tab);

export interface SchedulingPlace {
  session: SessionView;
  tenantId: string;
  access: SchedulingAccess;
  branchId: string;
  branchName: string;
  /** A doctor's own pages («أوقات عملي», «إجازاتي»). */
  own: boolean;
}

const PATHS = {
  manage: {
    hours: '/settings/scheduling/hours',
    exceptions: '/settings/scheduling/exceptions',
    types: '/settings/scheduling/types',
    rooms: '/settings/scheduling/rooms',
    queue: '/settings/queue',
    screens: '/settings/screens',
    voice: '/settings/voice',
  },
  own: { hours: '/account/hours', exceptions: '/account/leave' },
} as const;

/** Where a member who may not see `tab` goes instead: a page they may see, else home. */
function elsewhere(tab: SchedulingTab, own: boolean, access: SchedulingAccess): string {
  if (own) return access.manage ? PATHS.manage[tab === 'exceptions' ? 'exceptions' : 'hours'] : '/';
  if (isQueue(tab)) {
    return access.manage
      ? PATHS.manage.hours
      : access.setup
        ? PATHS.manage.types
        : access.ownOnly
          ? PATHS.own.hours
          : '/';
  }
  if (isSetup(tab)) {
    return access.manage ? PATHS.manage.hours : access.ownOnly ? PATHS.own.hours : '/';
  }
  if (access.ownOnly) return PATHS.own[tab === 'exceptions' ? 'exceptions' : 'hours'];
  return access.setup ? PATHS.manage.types : '/';
}

/** The branch a clinic-wide session chose, per clinic, while the app runs. */
const chosen = new Map<string, string>();

interface Props {
  tab: SchedulingTab;
  /** The page's route: the manager's settings or a doctor's own. */
  own: boolean;
  title: (place: SchedulingPlace) => string;
  subtitle: (place: SchedulingPlace) => ReactNode;
  children: (place: SchedulingPlace) => ReactNode;
  /** Beside the title («إضافة شاشة», A-05-15). */
  actions?: (place: SchedulingPlace) => ReactNode;
  /** The page holds changes: another branch is asked about first (the page has its own `Leave`). */
  unsaved?: { readonly current: boolean };
}

export function SchedulingFrame({ tab, own, title, subtitle, children, actions, unsaved }: Props) {
  const text = useSchedulingText();
  const navigate = useNavigate();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const tenantId = session?.tenantId ?? null;
  // «الصوت» is there for a plan that calls by voice (spec A-10 criterion 28).
  const voice = useCapabilities(tenantId).data?.entitlements[VOICE_FEATURE] === true;
  // On a phone and a tablet the tabs run past the screen: the open one is brought into it.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const show = () =>
      list.current
        ?.querySelector('[role="tab"][aria-selected="true"]')
        ?.scrollIntoView({ inline: 'center', block: 'nearest' });
    show();
    // A tablet turned on its side.
    window.addEventListener('resize', show);
    return () => {
      window.removeEventListener('resize', show);
    };
  }, [tab, voice]);
  /** The branch chosen over changes that are not saved. */
  const [asked, setAsked] = useState<string | null>(null);
  const [picked, setPicked] = useState(() => (tenantId ? chosen.get(tenantId) : undefined));
  if (!session || tenantId === null) return null;
  const access = schedulingAccess(session);
  // The manager's hours and exceptions for `schedules.manage`, types and rooms for
  // `scheduling.setup.manage`; the own pages for `schedules.manage_own` only.
  const allowed = own
    ? access.ownOnly
    : isQueue(tab)
      ? access.queueSetup
      : isSetup(tab)
        ? access.setup
        : access.manage;
  if (!allowed) return <Navigate to={elsewhere(tab, own, access)} replace />;
  const choose = (value: string) => {
    chosen.set(tenantId, value);
    setPicked(value);
  };
  const branches = clinic?.branches ?? [];
  const branchId =
    session.branchId ??
    (branches.some((b) => b.id === picked) ? picked : undefined) ??
    branches[0]?.id;
  if (branchId === undefined) return null;
  const branchName = branches.find((b) => b.id === branchId)?.name ?? '';
  const place: SchedulingPlace = { session, tenantId, access, branchId, branchName, own };
  // Types are the clinic's and the rooms page chooses its own branch: no branch select there.
  const pick = session.branchId === null && branches.length > 1 && !isSetup(tab);
  const tabs: { value: SchedulingTab; label: string }[] = own
    ? [
        { value: 'hours', label: text('myHoursTitle') },
        { value: 'exceptions', label: text('myLeaveTitle') },
      ]
    : [
        ...(access.manage
          ? [
              { value: 'hours' as const, label: text('hoursTitle') },
              { value: 'exceptions' as const, label: text('exceptionsTitle') },
            ]
          : []),
        ...(access.setup
          ? [
              { value: 'types' as const, label: text('typesTitle') },
              { value: 'rooms' as const, label: text('roomsTitle') },
            ]
          : []),
        ...(access.queueSetup
          ? [
              { value: 'queue' as const, label: text('queueTitle') },
              { value: 'screens' as const, label: text('screensTitle') },
              ...(voice || tab === 'voice'
                ? [{ value: 'voice' as const, label: text('voiceTitle') }]
                : []),
            ]
          : []),
      ];
  return (
    <AppFrame current={own ? 'myHours' : 'scheduling'} title="" description="">
      <nav aria-label={text('crumbs')} className="flex gap-2 text-caption text-text-muted">
        <span>{own ? text('crumbAccount') : text('crumbSettings')}</span>
        <span aria-hidden="true">/</span>
        <span>{title(place)}</span>
      </nav>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">{title(place)}</h1>
          <p className="m-0 text-data leading-body text-text-muted">{subtitle(place)}</p>
        </div>
        {access.readOnly && <ReadOnlyNote />}
        {actions?.(place)}
        {pick && (
          <Select
            className="w-(--shifa-width-60)"
            label={text('branch')}
            value={branchId}
            items={branches.map((b) => ({ value: b.id, label: b.name }))}
            onValueChange={(value) => {
              if (value === null || value === branchId) return;
              if (unsaved?.current) setAsked(value);
              else choose(value);
            }}
          />
        )}
      </div>
      <AskLeave
        open={asked !== null}
        onStay={() => {
          setAsked(null);
        }}
        onGo={() => {
          if (asked !== null) choose(asked);
          setAsked(null);
        }}
      />
      <Tabs
        value={tab}
        onValueChange={(value) => {
          const next = value as SchedulingTab;
          void navigate({
            to: own && !isSetup(next) ? PATHS.own[next as 'hours'] : PATHS.manage[next],
          });
        }}
      >
        <div ref={list}>
          <TabList aria-label={own ? text('ownTabs') : text('settingsTabs')}>
            {tabs.map((t) => (
              <Tab key={t.value} value={t.value}>
                {t.label}
              </Tab>
            ))}
          </TabList>
        </div>
        <TabPanel value={tab} className="flex flex-col gap-5 pt-5">
          {children(place)}
        </TabPanel>
      </Tabs>
    </AppFrame>
  );
}
