// The billing pages' frame (slice A-06-10; drawings `A06Rates`, `A06RateAdmin`, `A06Settings`,
// `A06PriceList`, `A06Commission`): «الحسابات» and its tabs, each shown with its key
// («أسعار الصرف» with `billing.rates.manage` or in support; the setup pages with
// `billing.setup.manage`); without `billing.view` the member goes home. The branch is the
// session's; a clinic-wide session (the owner on «كل الفروع») picks one here.
import { Select, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import type { SessionView } from '../session.ts';
import { ReadOnlyNote } from '../support/support-banner.tsx';
import { type BillingAccess, billingAccess } from './data.ts';
import { useBillingText } from './text.ts';

export type BillingTab = 'home' | 'rates' | 'settings' | 'services' | 'commission';

export const BILLING_PATHS = {
  home: '/billing',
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

/** The branch a clinic-wide session chose, per clinic, while the app runs. */
const chosen = new Map<string, string>();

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
  const [picked, setPicked] = useState(() => (tenantId ? chosen.get(tenantId) : undefined));
  if (!session || tenantId === null) return null;
  const access = billingAccess(session);
  if (!access.view) return <Navigate to="/" replace />;
  const branches = clinic?.branches ?? [];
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
    clinicName: clinic?.name ?? '',
  };
  const pick = pickBranch && session.branchId === null && branches.length > 1;
  const tabs: { value: BillingTab; label: string }[] = [
    { value: 'home', label: text('homeTitle') },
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
              chosen.set(tenantId, value);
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
          <TabList aria-label={text('tabs')}>
            {tabs.map((t) => (
              <Tab key={t.value} value={t.value}>
                {t.label}
              </Tab>
            ))}
          </TabList>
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
