// The billing screens' reads (slice A-06-10; screen contract A-06, rows of `A06Rates`,
// `A06RateAdmin`): keyed by the clinic first so the router drops them on any switch, then
// `billing`; never retried or refetched by themselves (every request is activity to the server).
// A signal refetches the rates (`live.ts`); writes go through `send` (scheduling/outcome.ts).
import type { Schemas } from '@shifa/api-client-ts';
import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import type { ShellClient } from '../client.ts';
import { isSupport } from '../guard.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';
import { onDevice, useDeviceBilling } from './device.ts';

export type BillingContext = Schemas['BillingContext'];
export type RatesNow = Schemas['RatesNow'];
export type RateNow = Schemas['RateNow'];
export type BillingRate = Schemas['BillingRate'];
export type RateHistory = Schemas['RateHistory'];
export type MySession = Schemas['MySession'];
export type UnpaidInvoiceItem = Schemas['UnpaidInvoiceItem'];
export type EnterRateRequest = Schemas['EnterRateRequest'];
export type EnterRateResult = Schemas['EnterRateResult'];

export const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const billingKey = (tenantId: string) => ['clinic', tenantId, 'billing'] as const;
/** The reports count what billing writes: a payment makes them old too. */
export const reportsKey = (tenantId: string) => ['clinic', tenantId, 'reports'] as const;
export const ratesNowKey = (tenantId: string, branchId: string) =>
  [...billingKey(tenantId), 'rates', 'now', branchId] as const;
export const rateHistoryKey = (tenantId: string) => [...billingKey(tenantId), 'rates', 'history'];
export const contextKey = (tenantId: string, branchId: string) =>
  [...billingKey(tenantId), 'context', branchId] as const;

/** What a member may do on the billing screens, from the session's keys. */
export interface BillingAccess {
  view: boolean;
  rates: boolean;
  cash: boolean;
  setup: boolean;
  /** «الصناديق»: `billing.cash.approve` (a support session reads it). */
  approve: boolean;
  /** A support session reads what the owner reads, and writes nothing. */
  support: boolean;
}

export function billingAccess(session: SessionView | null | undefined): BillingAccess {
  const has = (key: string) => session?.permissions.includes(key) === true;
  const support = isSupport(session ?? undefined);
  return {
    view: has('billing.view'),
    rates: has('billing.rates.manage'),
    cash: has('billing.cash.session') && !support,
    setup: has('billing.setup.manage'),
    approve: has('billing.cash.approve'),
    support,
  };
}

/** GET /billing/context?branchId=: the branch's currencies, units and limits. */
export function contextQuery(
  api: ShellClient['api'],
  tenantId: string,
  branchId: string,
  enabled: boolean,
) {
  return {
    queryKey: contextKey(tenantId, branchId),
    queryFn: async (): Promise<BillingContext> => {
      const { data } = await api.GET('/billing/context', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /billing/context failed');
      return data;
    },
    enabled,
    staleTime: 60_000,
    ...QUIET,
  };
}

export function useBillingContext(tenantId: string, branchId: string, enabled = true) {
  const { shell } = useShell();
  const device = useDeviceBilling();
  const local = device.active ? device.local?.context : undefined;
  const query = useQuery(contextQuery(shell.api, tenantId, branchId, enabled && !local));
  return onDevice(query, local?.branchId === branchId ? local : undefined);
}

/** The context of each branch, in order (the currencies each has turned on). */
export function useBranchContexts(tenantId: string, branchIds: readonly string[], enabled = true) {
  const { shell } = useShell();
  return useQueries({
    queries: branchIds.map((id) => contextQuery(shell.api, tenantId, id, enabled)),
  });
}

/** GET /billing/rates/now?branchId=: the rates in force and their states. */
export function useRatesNow(tenantId: string, branchId: string, enabled = true) {
  const { shell } = useShell();
  const device = useDeviceBilling();
  const local = device.active ? device.local?.rates : undefined;
  const mine = local?.branchId === branchId ? local : undefined;
  const query = useQuery({
    queryKey: ratesNowKey(tenantId, branchId),
    queryFn: async (): Promise<RatesNow> => {
      const { data } = await shell.api.GET('/billing/rates/now', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /billing/rates/now failed');
      return data;
    },
    enabled: enabled && mine === undefined,
    staleTime: 0,
    ...QUIET,
  });
  return onDevice(query, mine);
}

export interface HistoryScope {
  currency: 'SYP' | 'TRY' | 'USD';
  /** null: the clinic's rates; a branch: its own. */
  branchId: string | null;
}

/** GET /billing/rates: one scope's history, newest first, a page at a time («عرض المزيد»). */
export function useRateHistory(tenantId: string, scope: HistoryScope, enabled = true) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...rateHistoryKey(tenantId), scope.currency, scope.branchId],
    queryFn: async ({ pageParam }): Promise<RateHistory> => {
      const { data } = await shell.api.GET('/billing/rates', {
        params: {
          query: {
            currency: scope.currency,
            scope: scope.branchId === null ? 'clinic' : 'branch',
            ...(scope.branchId === null ? {} : { branchId: scope.branchId }),
            ...(pageParam === null ? {} : { cursor: pageParam }),
          },
        },
      });
      if (!data) throw new Error('GET /billing/rates failed');
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

/** GET /billing/sessions/mine?branchId=: the member's drawer in the branch (no amounts shown). */
export function useMySession(tenantId: string, branchId: string, enabled = true) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...billingKey(tenantId), 'sessions', 'mine', branchId],
    queryFn: async (): Promise<MySession> => {
      const { data } = await shell.api.GET('/billing/sessions/mine', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /billing/sessions/mine failed');
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

/** GET /billing/invoices?state=unpaid_today: today's drafts and unpaid invoices. */
export function useUnpaidToday(tenantId: string, branchId: string, enabled = true) {
  const { shell } = useShell();
  const device = useDeviceBilling();
  const local = device.active && device.local?.context.branchId === branchId;
  const query = useQuery({
    queryKey: [...billingKey(tenantId), 'invoices', 'unpaid', branchId],
    queryFn: async (): Promise<UnpaidInvoiceItem[]> => {
      const { data } = await shell.api.GET('/billing/invoices', {
        params: { query: { branchId, state: 'unpaid_today' } },
      });
      if (!data) throw new Error('GET /billing/invoices failed');
      return data.items;
    },
    enabled: enabled && !local,
    staleTime: 0,
    ...QUIET,
  });
  return onDevice<UnpaidInvoiceItem[]>(query, local ? device.local?.unpaid : undefined);
}
