// «إعدادات المواعيد» (slice A-04-08 part 0; gap 19 of A-04-01): the scheduling settings as tabs
// over the clinic frame. `schedules.manage` holds «أوقات العمل» and «الإجازات والاستثناءات»
// (types and rooms come in part 2 with `scheduling.setup.manage`); a doctor with
// `schedules.manage_own` only gets «أوقات عملي» and «إجازاتي», reached from the navigation. The
// branch is the session's active branch; a clinic-wide session (the owner on «كل الفروع») picks
// one here, since hours and exceptions are per branch.
import { Select, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import type { SessionView } from '../session.ts';
import { ReadOnlyNote } from '../support/support-banner.tsx';
import { type SchedulingAccess, schedulingAccess } from './data.ts';
import { useSchedulingText } from './text.ts';

export type SchedulingTab = 'hours' | 'exceptions';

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
  manage: { hours: '/settings/scheduling/hours', exceptions: '/settings/scheduling/exceptions' },
  own: { hours: '/account/hours', exceptions: '/account/leave' },
} as const;

/** The branch a clinic-wide session chose, per clinic, while the app runs. */
const chosen = new Map<string, string>();

interface Props {
  tab: SchedulingTab;
  /** The page's route: the manager's settings or a doctor's own. */
  own: boolean;
  title: (place: SchedulingPlace) => string;
  subtitle: (place: SchedulingPlace) => ReactNode;
  children: (place: SchedulingPlace) => ReactNode;
}

export function SchedulingFrame({ tab, own, title, subtitle, children }: Props) {
  const text = useSchedulingText();
  const navigate = useNavigate();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const tenantId = session?.tenantId ?? null;
  const [picked, setPicked] = useState(() => (tenantId ? chosen.get(tenantId) : undefined));
  if (!session || tenantId === null) return null;
  const access = schedulingAccess(session);
  // The manager's pages for `schedules.manage`; the own pages for `schedules.manage_own` only.
  if (own ? !access.ownOnly : !access.manage) {
    if (!own && access.ownOnly) return <Navigate to={PATHS.own[tab]} replace />;
    if (own && access.manage) return <Navigate to={PATHS.manage[tab]} replace />;
    return <Navigate to="/" replace />;
  }
  const branches = clinic?.branches ?? [];
  const branchId =
    session.branchId ??
    (branches.some((b) => b.id === picked) ? picked : undefined) ??
    branches[0]?.id;
  if (branchId === undefined) return null;
  const branchName = branches.find((b) => b.id === branchId)?.name ?? '';
  const place: SchedulingPlace = { session, tenantId, access, branchId, branchName, own };
  const paths = own ? PATHS.own : PATHS.manage;
  const pick = session.branchId === null && branches.length > 1;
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
        {pick && (
          <Select
            className="w-(--shifa-width-60)"
            label={text('branch')}
            value={branchId}
            items={branches.map((b) => ({ value: b.id, label: b.name }))}
            onValueChange={(value) => {
              if (value === null) return;
              chosen.set(tenantId, value);
              setPicked(value);
            }}
          />
        )}
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          void navigate({ to: paths[value as SchedulingTab] });
        }}
      >
        <TabList aria-label={own ? text('ownTabs') : text('settingsTabs')}>
          <Tab value="hours">{own ? text('myHoursTitle') : text('hoursTitle')}</Tab>
          <Tab value="exceptions">{own ? text('myLeaveTitle') : text('exceptionsTitle')}</Tab>
        </TabList>
        <TabPanel value={tab} className="flex flex-col gap-5 pt-5">
          {children(place)}
        </TabPanel>
      </Tabs>
    </AppFrame>
  );
}
