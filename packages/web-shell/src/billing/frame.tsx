// The billing pages' frame (slice A-06-10; drawings `A06Rates`, `A06RateAdmin`, `A06Settings`,
// `A06PriceList`, `A06Commission`): «الحسابات» and its tabs, each shown with its key
// («أسعار الصرف» with `billing.rates.manage` or in support; the setup pages with
// `billing.setup.manage`; «حسابات تحتاج مراجعة» with `billing.charge` in a dental clinic); without `billing.view` the member goes home. The branch is the
// session's; a clinic-wide session (the owner on «كل الفروع») picks one here.
import { Select, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { useCapabilities } from '../capabilities.ts';
import { useChargingText } from '../clinical/charging/words.ts';
import { isSupport } from '../guard.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';
import { ReadOnlyNote } from '../support/support-banner.tsx';
import { useTabInView } from '../tab-in-view.ts';
import { type BillingAccess, billingAccess, billingKey, QUIET } from './data.ts';
import { opensReviews } from './reviews/data.ts';
import { useBillingText } from './text.ts';

export type BillingTab =
  | 'home'
  | 'drawer'
  | 'sessions'
  | 'reviews'
  | 'rates'
  | 'settings'
  | 'services'
  | 'commission';

export const BILLING_PATHS = {
  home: '/billing',
  drawer: '/billing/drawer',
  sessions: '/billing/sessions',
  reviews: '/billing/reviews',
  rates: '/billing/rates',
  settings: '/billing/settings',
  services: '/billing/services',
  commission: '/billing/commission',
} as const satisfies Record<BillingTab, string>;

export interface BillingPlace {
  session: SessionView;
  tenantId: string;
  access: BillingAccess;
  branchId: string;
  branchName: string;
  branches: readonly { id: string; name: string }[];
  clinicName: string;
}

/**
 * A support session has no branch and is no member (GET /me/clinics omits the clinic): its
 * branches are the clinic's active ones (GET /branches, a read the session may make).
 */
export function useSupportBranches(
  session: SessionView | undefined,
  noClinic: boolean,
): readonly { id: string; name: string }[] | undefined {
  const { shell } = useShell();
  const enabled = noClinic && isSupport(session) && session?.branchId === null;
  const query = useQuery({
    queryKey: [...billingKey(session?.tenantId ?? ''), 'support-branches'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/branches');
      if (!data) throw new Error('GET /branches failed');
      return data.active.map((b) => ({ id: b.id, name: b.name }));
    },
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    ...QUIET,
  });
  return enabled ? query.data : undefined;
}

/** The branch a clinic-wide session chose, per clinic and person, while the app runs. */
const chosen = new Map<string, string>();

function BillingTabs({
  tabs,
  open,
  label,
}: {
  tabs: readonly { value: BillingTab; label: string }[];
  open: BillingTab;
  label: string;
}) {
  const place = useTabInView(tabs.findIndex((t) => t.value === open));
  return (
    <div ref={place}>
      <TabList aria-label={label}>
        {tabs.map((t) => (
          <Tab key={t.value} value={t.value}>
            {t.label}
          </Tab>
        ))}
      </TabList>
    </div>
  );
}

interface Props {
  tab: BillingTab;
  title: string;
  subtitle: (place: BillingPlace) => ReactNode;
  children: (place: BillingPlace) => ReactNode;
  /** The home's branch Select (a clinic-wide session); other pages choose their own scope. */
  pickBranch?: boolean;
}

export function BillingFrame({ tab, title, subtitle, children, pickBranch = false }: Props) {
  const text = useBillingText();
  const navigate = useNavigate();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const tenantId = session?.tenantId ?? null;
  // Per clinic and person; a support grant is its own choice.
  const choiceKey =
    tenantId === null ? null : `${tenantId}:${session?.support?.grantId ?? session?.userId ?? ''}`;
  const [picked, setPicked] = useState(() => (choiceKey ? chosen.get(choiceKey) : undefined));
  const supported = useSupportBranches(session, clinic === undefined);
  const charging = useChargingText();
  const charges = opensReviews(session);
  // The list of charging what is done on the teeth: only where teeth are treated.
  const hasTeeth = useCapabilities(tenantId).data?.entitlements['pack.dental'] === true;
  if (!session || tenantId === null) return null;
  const access = billingAccess(session);
  if (!access.view) return <Navigate to="/" replace />;
  const branches = clinic?.branches ?? supported ?? [];
  const branchId =
    session.branchId ??
    (branches.some((b) => b.id === picked) ? picked : undefined) ??
    branches[0]?.id;
  if (branchId === undefined) return null;
  const place: BillingPlace = {
    session,
    tenantId,
    access,
    branchId,
    branchName: branches.find((b) => b.id === branchId)?.name ?? '',
    branches,
    clinicName: clinic?.name ?? session.support?.clinicName ?? '',
  };
  const pick = pickBranch && session.branchId === null && branches.length > 1;
  const tabs: { value: BillingTab; label: string }[] = [
    { value: 'home', label: text('homeTitle') },
    ...(access.cash ? [{ value: 'drawer' as const, label: text('drawerTitle') }] : []),
    ...(access.approve ? [{ value: 'sessions' as const, label: text('sessionsTitle') }] : []),
    ...(charges && (tab === 'reviews' || hasTeeth)
      ? [{ value: 'reviews' as const, label: charging('rvTitle') }]
      : []),
    ...(access.rates || access.support
      ? [{ value: 'rates' as const, label: text('ratesTitle') }]
      : []),
    ...(access.setup
      ? [
          { value: 'settings' as const, label: text('settingsTitle') },
          { value: 'services' as const, label: text('servicesTitle') },
          { value: 'commission' as const, label: text('commissionTitle') },
        ]
      : []),
  ];
  return (
    <AppFrame current="billing" title="" description="">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
          <p className="m-0 text-data leading-body text-text-muted">{subtitle(place)}</p>
        </div>
        {access.support && <ReadOnlyNote />}
        {pick && (
          <Select
            className="w-(--shifa-width-60)"
            label={text('branch')}
            value={branchId}
            items={branches.map((b) => ({ value: b.id, label: b.name }))}
            onValueChange={(value) => {
              if (value === null) return;
              if (choiceKey !== null) chosen.set(choiceKey, value);
              setPicked(value);
            }}
          />
        )}
      </div>
      {tabs.length > 1 ? (
        <Tabs
          value={tab}
          onValueChange={(value) => {
            void navigate({ to: BILLING_PATHS[value as BillingTab] });
          }}
        >
          <BillingTabs tabs={tabs} open={tab} label={text('tabs')} />
          <TabPanel value={tab} className="flex flex-col gap-5 pt-5">
            {children(place)}
          </TabPanel>
        </Tabs>
      ) : (
        <div className="flex flex-col gap-5">{children(place)}</div>
      )}
    </AppFrame>
  );
}
