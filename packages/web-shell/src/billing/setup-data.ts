// The owner's billing setup reads (slice A-06-10 checkpoint 3; screen contract rows of
// `A06Settings`, `A06PriceList`): the settings, the price list searched with the words in the
// body (never the URL), one service with its history, the cashiers a 409
// `currency_in_open_session` names by its `sessionIds`. Keyed under the clinic's `billing`, never
// retried.
import type { Schemas } from '@shifa/api-client-ts';
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import { useShell } from '../providers.tsx';
import { todayIn } from '../scheduling/format.ts';
import { billingKey, contextQuery, QUIET } from './data.ts';

export type BillingSettings = Schemas['BillingSettings'];
export type UpdateBillingSettingsRequest = Schemas['UpdateBillingSettingsRequest'];
export type Service = Schemas['Service'];
export type ServiceDetail = Schemas['ServiceDetail'];
export type ServiceSaved = Schemas['ServiceSaved'];
export type ServicePage = Schemas['ServicePage'];
export type ServiceChange = Schemas['ServiceChange'];
export type ReadyTreatment = Schemas['ReadyTreatment'];
export type ServiceFilter = 'all' | 'true' | 'false';

export const settingsKey = (tenantId: string) => [...billingKey(tenantId), 'settings'] as const;
export const servicesKey = (tenantId: string) => [...billingKey(tenantId), 'services'] as const;

/** GET /billing/settings. */
export function useBillingSettings(tenantId: string, enabled = true) {
  const { shell } = useShell();
  return useQuery({
    queryKey: settingsKey(tenantId),
    queryFn: async (): Promise<BillingSettings> => {
      const { data } = await shell.api.GET('/billing/settings');
      if (!data) throw new Error('GET /billing/settings failed');
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

/** POST /billing/services/search: a page at a time; the words travel in the body. */
export function useServiceSearch(
  tenantId: string,
  search: { text: string; active: ServiceFilter },
  enabled = true,
) {
  const { shell } = useShell();
  const text = search.text.trim();
  return useInfiniteQuery({
    queryKey: [...servicesKey(tenantId), 'search', text, search.active],
    queryFn: async ({ pageParam }): Promise<ServicePage> => {
      const { data } = await shell.api.POST('/billing/services/search', {
        body: {
          ...(text === '' ? {} : { text }),
          active: search.active,
          limit: 50,
          ...(pageParam === null ? {} : { cursor: pageParam }),
        },
      });
      if (!data) throw new Error('POST /billing/services/search failed');
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    // The list stays while the next search answers: no flicker as the owner types.
    placeholderData: keepPreviousData,
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

const servicesBody = (cursor: string | null) => ({
  active: 'all' as const,
  dental: true,
  limit: 100,
  ...(cursor === null ? {} : { cursor }),
});
/** Every dental treatment of the clinic, priced or not, on or off (slice B-02-03). */
export function useDentalServices(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...servicesKey(tenantId), 'dental'],
    queryFn: async (): Promise<Service[]> => {
      const all: Service[] = [];
      let cursor: string | null = null;
      do {
        const { data }: { data?: ServicePage } = await shell.api.POST('/billing/services/search', {
          body: servicesBody(cursor),
        });
        if (!data) throw new Error('POST /billing/services/search failed');
        all.push(...data.items);
        cursor = data.nextCursor;
      } while (cursor !== null);
      return all;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

type Api = ReturnType<typeof useShell>['shell']['api'];
/**
 * A service that was sent and whose answer was lost: the one of that name and price without dental
 * details. Undefined: the name is of another; null: not read.
 */
export async function sentBefore(
  api: Api,
  sent: Pick<Schemas['CreateServiceRequest'], 'name' | 'currency' | 'price'>,
): Promise<Service | null | undefined> {
  try {
    const { data } = await api.POST('/billing/services/search', {
      body: { active: 'all', text: sent.name, limit: 100 },
    });
    if (!data) return null;
    return data.items.find(
      ({ name, currency, price, dental }) =>
        dental === null &&
        name === sent.name &&
        currency === sent.currency &&
        price?.minor === sent.price,
    );
  } catch {
    return null;
  }
}

/** GET /billing/services/dental-ready: Shifa's ready treatments, and which the clinic has. */
export function useReadyTreatments(tenantId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...servicesKey(tenantId), 'ready'],
    queryFn: async (): Promise<ReadyTreatment[]> => {
      const { data } = await shell.api.GET('/billing/services/dental-ready');
      if (!data) throw new Error('GET /billing/services/dental-ready failed');
      return data.items;
    },
    staleTime: 0,
    ...QUIET,
  });
}

/** GET /billing/services/:id: one service, its history and the drafts a new price leaves. */
export function useService(tenantId: string, id: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...servicesKey(tenantId), 'one', id],
    queryFn: async (): Promise<ServiceDetail> => {
      const { data } = await shell.api.GET('/billing/services/{id}', {
        params: { path: { id: id ?? '' } },
      });
      if (!data) throw new Error('GET /billing/services/:id failed');
      return data;
    },
    enabled: id !== null,
    staleTime: 0,
    ...QUIET,
  });
}

export type CommissionDoctor = Schemas['CommissionDoctor'];
export type CommissionRule = Schemas['CommissionRule'];
export type CommissionRuleRequest = Schemas['CommissionRuleRequest'];
export const commissionKey = (tenantId: string) => [...billingKey(tenantId), 'commission'] as const;

/** GET /billing/commission-rules: every doctor with the rule in force and the earlier ones. */
export function useCommissionRules(tenantId: string, enabled = true) {
  const { shell } = useShell();
  return useQuery({
    queryKey: commissionKey(tenantId),
    queryFn: async (): Promise<CommissionDoctor[]> => {
      const { data } = await shell.api.GET('/billing/commission-rules');
      if (!data) throw new Error('GET /billing/commission-rules failed');
      return data.doctors;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

/**
 * The cashiers of the drawers a 409 `currency_in_open_session` names, by its `sessionIds` (A-06-10
 * review N5). GET /billing/sessions?branchId&date on the branch's today lists the drawers opened
 * that day and those left from an earlier day (open, counting, awaiting approval), so it is asked
 * on the branch's own today: its zone from the billing context (cached), never Damascus's day for
 * a branch elsewhere. Only the ids asked for are named; a failed read names none.
 */
export async function drawerNames(
  shell: ReturnType<typeof useShell>['shell'],
  queryClient: QueryClient,
  tenantId: string,
  branchId: string,
  ids: readonly string[],
): Promise<Map<string, string>> {
  const wanted = new Set(ids);
  const found = new Map<string, string>();
  if (wanted.size === 0) return found;
  try {
    const context = await queryClient
      .query(contextQuery(shell.api, tenantId, branchId, true))
      .catch(() => null);
    const date = todayIn(context?.timeZone ?? DEFAULT_TIME_ZONE);
    const { data } = await shell.api.GET('/billing/sessions', {
      params: { query: { branchId, date } },
    });
    for (const s of data?.sessions ?? []) {
      if (wanted.has(s.id) && s.member.name !== null) found.set(s.id, s.member.name);
    }
  } catch {
    // The names are a courtesy: the refusal is said without them.
  }
  return found;
}
