// Going on from the home page (slice A-13-03; screen contract rows "An item of one branch", "«كل
// الفروع»: lines"): the page of an item, and the change of branch that comes first in «كل الفروع».
import { useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useActiveClinic } from '../account/data.ts';
import { setOnward } from '../branch-change/onward.ts';
import { type SwitchProblem, useClinicSwitch } from '../chooser/use-clinic-switch.ts';
import { isSupport } from '../guard.ts';
import { presetFilters } from '../reporting/filters.ts';
import type { SessionView } from '../session.ts';
import { focusSwitcher } from '../switcher/clinic-switcher.tsx';
import { useNowIn } from '../switcher/now-in.tsx';
import type { WaitingKey } from './data.ts';

export interface Target {
  to: string;
  search?: Record<string, string>;
  /** Done before the page is opened, in the branch it opens in (null: every branch). */
  before?: (branchId: string | null) => void;
}

export const hrefOf = ({ to, search }: Target): string =>
  search === undefined ? to : `${to}?${new URLSearchParams(search).toString()}`;

const ITEM_PAGE: Readonly<Record<WaitingKey, Target>> = {
  plan_answers: { to: '/plan-answers' },
  own_drawer: { to: '/billing/drawer' },
  unsigned: { to: '/visits/unsigned' },
  own_moving: { to: '/appointments/needs-moving' },
  drawers: { to: '/billing/sessions', search: { view: 'waiting' } },
  rates_stale: { to: '/billing/rates' },
  requests: { to: '/appointments/requests' },
  moving: { to: '/appointments/needs-moving' },
  messages: { to: '/messages' },
  follow_ups: { to: '/messages/follow-ups' },
  overdue: { to: '/reports/installments' },
  statements: { to: '/reports/statements', search: { view: 'waiting' } },
  late_visits: { to: '/visits/unsigned' },
};

const ownerOf = (session: SessionView) => ({
  tenantId: session.tenantId ?? '',
  userId: session.userId,
  support: isSupport(session),
});

/** The list an item counts, over what it counted; `archived`: something of it is in an archived branch. */
export function pageOf(key: WaitingKey, session: SessionView, archived = false): Target {
  const page = ITEM_PAGE[key];
  if (key === 'drawers' && archived && session.branchId !== null)
    return { ...page, search: { ...page.search, branches: 'all' } };
  if (key !== 'overdue') return page;
  return {
    ...page,
    before: (branchId) => {
      presetFilters(ownerOf(session), { basis: 'overdue', branchId, memberId: null });
    },
  };
}

/** The report behind «المقبوض اليوم». */
/** `here`: the branch of the figures, null for every branch. */
export const receivedReport = (session: SessionView, here: string | null): Target => ({
  to: '/reports/revenue',
  before: () => {
    presetFilters(ownerOf(session), {
      period: 'today',
      from: null,
      to: null,
      branchId: here,
      memberId: null,
      currency: null,
    });
  },
});

export interface Going {
  busy: boolean;
  problem: SwitchProblem | undefined;
  clear: () => void;
  /** Opens a page as the menu does. */
  open: (target: Target) => void;
  /** Works in the branch, then opens the page; without one, stays on the home page there. */
  change: (branchId: string, target?: Target) => void;
}

export function useGoing(
  session: SessionView,
  { here, reload }: { here: string | null; reload: () => void },
): Going {
  const router = useRouter();
  const clinic = useActiveClinic(session);
  const nowIn = useNowIn();
  const refused = () => {
    setOnward(null);
    reload();
  };
  const { busy, problem, choose, clear } = useClinicSwitch({
    stays: true,
    reload: refused,
    askBranch: refused,
    backToClinics: refused,
    onSwitched: (_tenantId, branchId) => {
      // The row that was pressed is not there any more.
      focusSwitcher();
      if (clinic) nowIn(clinic, branchId, true);
    },
  });
  useEffect(() => {
    if (problem !== undefined) setOnward(null);
  }, [problem]);
  useEffect(
    () => () => {
      // Another page was opened meanwhile: it is not left for the list.
      setOnward(null);
    },
    [],
  );
  const open = (target: Target) => {
    target.before?.(here);
    void router.navigate({ to: target.to, search: target.search ?? {} } as never);
  };
  return {
    busy,
    problem,
    clear,
    open,
    change: (branchId, target) => {
      if (busy) return;
      setOnward(
        target === undefined
          ? null
          : {
              branchId,
              go: (to) => {
                target.before?.(branchId);
                return to.navigate({
                  to: target.to,
                  search: target.search ?? {},
                  ignoreBlocker: true,
                } as never);
              },
            },
      );
      choose(session.tenantId ?? '', branchId);
    },
  };
}
