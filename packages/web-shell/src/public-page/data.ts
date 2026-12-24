// The reads and writes of «الصفحة العامة», «الملصق», «الحجز عبر الإنترنت» and «ظهوري للمرضى» (slice
// A-11a-03; the screen contract's rows of those names). Keyed by the clinic first, so the router drops
// them when the person or clinic changes. Every write carries a `commandId`: sent again after a lost
// answer, it answers the same.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { type ClinicalResult, clinicalResult } from '../clinical/data.ts';
import { useShell } from '../providers.tsx';

export type PublicPage = Schemas['PublicPage'];
export type PublicPageDoctor = Schemas['PublicPageDoctor'];
export type PublicPageCheck = Schemas['PublicPageCheck'];
export type Listing = Schemas['Listing'];
export type OnlineRule = Schemas['OnlineRule'];

/** Read again at each opening; offline the last read is kept on the screen, no more. */
export const FRESH = {
  staleTime: 0,
  gcTime: 0,
  networkMode: 'always',
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const publicPageKey = (tenantId: string) => ['clinic', tenantId, 'public-page'] as const;
export const onlineRulesKey = (tenantId: string) => ['clinic', tenantId, 'online-rules'] as const;

export function usePublicPage(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: publicPageKey(tenantId),
    queryFn: async (): Promise<PublicPage> => {
      const { data } = await shell.api.GET('/public-page');
      if (!data) throw new Error('GET /public-page failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...FRESH,
  });
}

export function usePageFigures(tenantId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...publicPageKey(tenantId), 'figures'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/public-page/figures');
      if (!data) throw new Error('GET /public-page/figures failed');
      return data;
    },
    ...FRESH,
  });
}

/** Null: the page is not published, so there is nothing a poster could lead to. */
export function usePosterData(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...publicPageKey(tenantId), 'poster'],
    queryFn: async (): Promise<Schemas['PublicPoster'] | null> => {
      const { data, response } = await shell.api.GET('/public-page/poster');
      if (response.status === 409) return null;
      if (!data) throw new Error('GET /public-page/poster failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...FRESH,
  });
}

/** The rules of these branches, one after another as the page lists them. */
export function useOnlineRules(tenantId: string, branchIds: readonly string[]) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...onlineRulesKey(tenantId), ...branchIds],
    queryFn: async (): Promise<OnlineRule[]> => {
      const lists = await Promise.all(
        branchIds.map(async (branchId) => {
          const { data } = await shell.api.GET('/booking/online-rules', {
            params: { query: { branchId } },
          });
          if (!data) throw new Error('GET /booking/online-rules failed');
          return data.items;
        }),
      );
      return lists.flat();
    },
    enabled: tenantId !== '' && branchIds.length > 0,
    ...FRESH,
  });
}

/** Why a write did not go through, as the page says it. */
export type Refused = 'lost' | 'stale' | 'feature' | 'notReady' | 'refused';

export function refusedOf(result: Exclude<ClinicalResult<unknown>, { kind: 'ok' }>): Refused {
  if (result.kind === 'noAnswer') return 'lost';
  if (result.code === 'stale') return 'stale';
  if (result.code === 'not_ready') return 'notReady';
  return result.code === 'feature_unavailable' ? 'feature' : 'refused';
}

/** One id per thing asked for: the same until it is answered, so a second press is the first one. */
export function useCommandId() {
  const last = useRef<{ what: string; id: string } | null>(null);
  return {
    of: (what: unknown): string => {
      const words = JSON.stringify(what);
      if (last.current?.what !== words) last.current = { what: words, id: crypto.randomUUID() };
      return last.current.id;
    },
    settled: () => {
      last.current = null;
    },
  };
}

interface PageAnswer {
  data?: PublicPage | undefined;
  error?: unknown;
  response: Response;
}

/**
 * A write that answers the whole page. `busy` names the one under way; anything refused is read
 * again, since the page it was pressed on may be old.
 */
export function usePageWrite(tenantId: string) {
  const queryClient = useQueryClient();
  const command = useCommandId();
  const [busy, setBusy] = useState<string | null>(null);
  const [refused, setRefused] = useState<Refused | null>(null);

  async function send(
    name: string,
    what: unknown,
    ask: (commandId: string) => Promise<PageAnswer>,
  ): Promise<ClinicalResult<PublicPage>> {
    setBusy(name);
    setRefused(null);
    const id = command.of([name, what]);
    const result = await clinicalResult(() => ask(id));
    if (result.kind !== 'noAnswer') command.settled();
    if (result.kind === 'ok') queryClient.setQueryData(publicPageKey(tenantId), result.value);
    else {
      setRefused(refusedOf(result));
      if (result.kind === 'refused') {
        await queryClient.invalidateQueries({ queryKey: publicPageKey(tenantId), exact: true });
      }
    }
    setBusy(null);
    return result;
  }
  return {
    busy,
    refused,
    clear: () => {
      setRefused(null);
    },
    send,
  };
}
export type PageWrite = ReturnType<typeof usePageWrite>;
