// The reports' pages and what they share (slice A-12-05; drawings `A12Home`, `A12Report`,
// `A12Files`): who reads and in which branches, the tabs of the pages they have («التقارير»,
// «كشوف الأطباء», «كشفي», «ملفاتي») and the cards that stand where a page would be.
import {
  Button,
  Callout,
  Card,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { Fragment, type ReactNode } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { type BillingContext, contextKey, useBillingContext } from '../billing/data.ts';
import { useSupportBranches } from '../billing/frame.tsx';
import { useBillingText } from '../billing/text.ts';
import type { SessionView } from '../session.ts';
import { ReadOnlyNote } from '../support/support-banner.tsx';
import { kindOf, type ReportsAccess, reportsAccess } from './data.ts';
import type { Currency, FilterOwner } from './filters.ts';
import type { Words } from './format.ts';
import { useStatementsText } from './statements/words.ts';
import { useReportingText } from './text.ts';

export interface ReportsPlace {
  session: SessionView;
  tenantId: string;
  access: ReportsAccess;
  owner: FilterOwner;
  branches: readonly { id: string; name: string }[];
  clinicName: string;
}

export function useWords(): Words {
  return { text: useReportingText(), money: useBillingText() };
}

/** The clinic's base currency, for whoever may read the billing settings; null until known. */
export function useBaseCurrency({ session, tenantId, branches }: ReportsPlace): Currency | null {
  const branchId = session.branchId ?? branches[0]?.id ?? '';
  const mayRead = session.permissions.includes('billing.view') && branchId !== '';
  const known = useQueryClient().getQueryData<BillingContext>(contextKey(tenantId, branchId));
  const read = useBillingContext(tenantId, branchId, mayRead);
  return read.data?.base ?? known?.base ?? null;
}

/** Hands its page who reads; a member with none of the reports' keys goes home. */
export function ReportsPlaceGate({ children }: { children: (place: ReportsPlace) => ReactNode }) {
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const supported = useSupportBranches(session, clinic === undefined);
  if (!session) return null;
  const { tenantId } = session;
  if (tenantId === null) return null;
  const access = reportsAccess(session);
  if (!access.view) return <Navigate to="/" replace />;
  // Another clinic or member begins a page of their own: no filter and no figure crosses over.
  return (
    <Fragment key={`${tenantId}:${session.userId}:${String(access.support)}`}>
      {children({
        session,
        tenantId,
        access,
        owner: { tenantId, userId: session.userId, support: access.support },
        branches: clinic?.branches ?? supported ?? [],
        clinicName: clinic?.name ?? session.support?.clinicName ?? '',
      })}
    </Fragment>
  );
}

const PATHS = {
  home: '/reports',
  statements: '/reports/statements',
  mine: '/reports/mine',
  files: '/reports/files',
} as const;
type TabKey = keyof typeof PATHS;

/** The pages of the reports this member has, in their order. */
export const tabsOf = (access: ReportsAccess): TabKey[] => [
  ...(access.reports ? (['home'] as const) : []),
  ...(access.statements ? (['statements'] as const) : []),
  ...(access.mine ? (['mine'] as const) : []),
  ...(access.export ? (['files'] as const) : []),
];

/** The first page of the reports a member has. */
export const firstPage = (access: ReportsAccess) => PATHS[tabsOf(access)[0] ?? 'home'];

/** The head of a page: its title, a line under it, and what stands at the end. */
export function Head({
  title,
  text,
  actions,
}: {
  title: string;
  text: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
        <p className="m-0 text-data leading-body text-text-muted">{text}</p>
      </div>
      {actions}
    </div>
  );
}

export function ReportsFrame({
  tab,
  title,
  text,
  place,
  children,
}: {
  tab: TabKey;
  title: string;
  text: string;
  place: ReportsPlace;
  children: ReactNode;
}) {
  const say = useReportingText();
  const doctors = useStatementsText();
  const navigate = useNavigate();
  const tabs = tabsOf(place.access);
  const words: Record<TabKey, string> = {
    home: say('tabHome'),
    statements: doctors('title'),
    mine: doctors('mineTitle'),
    files: say('tabFiles'),
  };
  return (
    <AppFrame current="reports" title="" description="">
      <Head title={title} text={text} actions={place.access.support && <ReadOnlyNote />} />
      {tabs.length > 1 ? (
        <Tabs
          value={tab}
          onValueChange={(value) => {
            void navigate({ to: PATHS[value as keyof typeof PATHS] });
          }}
        >
          <TabList aria-label={say('tabs')}>
            {tabs.map((key) => (
              <Tab key={key} value={key}>
                {words[key]}
              </Tab>
            ))}
          </TabList>
          <TabPanel value={tab} className="flex flex-col gap-5 pt-5">
            {children}
          </TabPanel>
        </Tabs>
      ) : (
        <div className="flex flex-col gap-5">{children}</div>
      )}
    </AppFrame>
  );
}

export const Room = ({ children }: { children: ReactNode }) => (
  <Card className="p-(--shifa-card-padding)">{children}</Card>
);

export function Loading({ lines = 8 }: { lines?: number }) {
  const text = useReportingText();
  return (
    <Room>
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={lines} />
      </SkeletonGroup>
    </Room>
  );
}

export function Failed({
  title,
  description,
  retry,
}: {
  title: string;
  description: string;
  retry: () => void;
}) {
  const text = useReportingText();
  return (
    <Room>
      <EmptyState
        icon="warning"
        headingLevel={2}
        title={title}
        description={description}
        actions={
          <Button variant="primary" onClick={retry}>
            {text('retry')}
          </Button>
        }
      />
    </Room>
  );
}

/** What stands in place of a report that was not answered. */
export function ReportFailed({
  error,
  retry,
  everyBranch,
}: {
  error: unknown;
  retry: () => void;
  /** Asks without the branch chosen; null when none was. */
  everyBranch: (() => void) | null;
}) {
  const text = useReportingText();
  const kind = kindOf(error);
  // Read here and not there, or a branch the reader left: never a page with no way out.
  if (kind === 'denied' && everyBranch !== null)
    return (
      <Room>
        <EmptyState
          icon="eye-slash"
          headingLevel={2}
          title={text('deniedBranchTitle')}
          description={text('deniedBranchText')}
          actions={
            <Button variant="primary" onClick={everyBranch}>
              {text('deniedBranchGo')}
            </Button>
          }
        />
      </Room>
    );
  if (kind === 'denied')
    return (
      <Room>
        <EmptyState
          icon="eye-slash"
          headingLevel={2}
          title={text('deniedTitle')}
          description={text('deniedText')}
        />
      </Room>
    );
  const words = {
    timeout: ['timeoutTitle', 'timeoutText'],
    busy: ['busyTitle', 'busyText'],
    failed: ['errorTitle', 'errorText'],
    // No report answers so: only a statement can be missing (statements/).
    gone: ['errorTitle', 'errorText'],
  } as const;
  const [title, description] = words[kind];
  return <Failed title={text(title)} description={text(description)} retry={retry} />;
}

/** «لا اتصال بالإنترنت»: what is here stays, and what needs the connection says so. */
export function Offline({ children }: { children: ReactNode }) {
  const text = useReportingText();
  return (
    <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
      {children}
    </Callout>
  );
}

/** Asked again without an answer: the figures on the page are the last ones that came. */
export function Late({ time, retry }: { time: string; retry: () => void }) {
  const text = useReportingText();
  return (
    <Callout
      tone="warning"
      title={text('lateTitle')}
      action={
        <Button size="sm" variant="secondary" onClick={retry}>
          {text('retry')}
        </Button>
      }
    >
      {text('lateText', { time })}
    </Callout>
  );
}
