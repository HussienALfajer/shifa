// Going on from the home page (slice A-13-03; screen contract rows "An item of one branch", "«كل
// الفروع»: lines"): the page of an item, and the change of branch that comes first in «كل الفروع».
import { useRouter } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { useActiveClinic } from '../account/data.ts';
import { setOnward } from '../branch-change/onward.ts';
import { type SwitchProblem, useClinicSwitch } from '../chooser/use-clinic-switch.ts';
import { isSupport } from '../guard.ts';
import { presetFilters } from '../reporting/filters.ts';
import type { SessionView } from '../session.ts';
import { useNowIn } from '../switcher/now-in.tsx';
import type { HomeItemKey } from './data.ts';

export interface Target {
  to: string;
  search?: Record<string, string>;
  /** Done before the page is opened, in the branch it opens in (null: every branch). */
  before?: (branchId: string | null) => void;
}

export const hrefOf = ({ to, search }: Target): string =>
  search === undefined ? to : `${to}?${new URLSearchParams(search).toString()}`;

const ITEM_PAGE: Readonly<Record<HomeItemKey, Target>> = {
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

/** The list an item counts, over what it counted. */
export function pageOf(key: HomeItemKey, session: SessionView): Target {
  const page = ITEM_PAGE[key];
  if (key !== 'overdue') return page;
  return {
    ...page,
    before: (branchId) => {
      presetFilters(ownerOf(session), { basis: 'overdue', branchId, memberId: null });
    },
  };
}

/** The report behind «المقبوض اليوم». */
export const receivedReport = (session: SessionView, solo: boolean): Target => ({
  to: '/reports/revenue',
  before: () => {
    presetFilters(ownerOf(session), {
      period: 'today',
      from: null,
      to: null,
      branchId: solo ? null : (session.branchId ?? null),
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
  { solo, reload }: { solo: boolean; reload: () => void },
): Going {
  const router = useRouter();
  const clinic = useActiveClinic(session);
  const nowIn = useNowIn();
  const refused = () => {
    setOnward(null);
    reload();
  };
  const { busy, problem, choose, clear, release } = useClinicSwitch({
    stays: true,
    reload: refused,
    askBranch: refused,
    backToClinics: refused,
    onSwitched: (_tenantId, branchId) => {
      if (clinic) nowIn(clinic, branchId, true);
    },
  });
  useEffect(() => {
    if (problem !== undefined) setOnward(null);
  }, [problem]);
  const letGo = useRef<() => void>(undefined);
  letGo.current = release;
  useEffect(
    () => () => {
      // Another page was opened meanwhile: it is not left for the list, nor is what is typed there.
      setOnward(null);
      letGo.current?.();
    },
    [],
  );
  const here = session.branchId ?? null;
  const open = (target: Target) => {
    target.before?.(solo ? null : here);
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
