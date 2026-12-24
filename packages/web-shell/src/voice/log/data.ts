// «سجل النداءات»'s read (slice A-10-05; the screen contract's row): today's calls by pages of fifty,
// newest first, read again on each call and each screen's word on one; and, for a call that still
// waits for its screen, once more when the wait is over.
import type { Schemas } from '@shifa/api-client-ts';
import { VOICE_SOUND_RULES } from '@shifa/contracts';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { QUIET } from '../../appointments/data.ts';
import { useShell } from '../../providers.tsx';
import { queueKey } from '../../queue/data.ts';
import { useQueueSignals, useRefetchOnSignal } from '../../realtime/index.ts';

export type CallLogPage = Schemas['CallLog'];

export interface LogFilter {
  memberId: string | null;
  unheard: boolean;
}

type CallLogItem = CallLogPage['items'][number];

/** The server's own 15 seconds, and one more. */
const WAIT_MS = VOICE_SOUND_RULES.confirmSeconds * 1000 + 1000;

const logKey = (tenantId: string, branchId: string) =>
  [...queueKey(tenantId), 'calls', branchId] as const;

/** Runs `then` once a call made now can wait no more; each ask runs. */
function useAfterWait(then: () => unknown): () => void {
  const latest = useRef(then);
  latest.current = then;
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const held = timers.current;
    return () => {
      for (const timer of held) clearTimeout(timer);
      held.clear();
    };
  }, []);
  return useCallback(() => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      void latest.current();
    }, WAIT_MS);
    timers.current.add(timer);
  }, []);
}

/** The pages read before the link went, of this filter or wider: the newest first, each call once. */
export function useReadBefore(tenantId: string, branchId: string, memberId: string | null) {
  const queryClient = useQueryClient();
  return () => {
    const held = queryClient
      .getQueryCache()
      .findAll({ queryKey: logKey(tenantId, branchId) })
      .flatMap((query) => {
        const of = query.queryKey.at(-1) as LogFilter;
        const data = query.state.data as { pages: CallLogPage[] } | undefined;
        if (!data || (of.memberId !== null && of.memberId !== memberId)) return [];
        return [{ whole: of.memberId === null, at: query.state.dataUpdatedAt, pages: data.pages }];
      })
      .sort((a, b) => b.at - a.at);
    const calls = new Map<string, { call: CallLogItem; whole: boolean }>();
    for (const { whole, pages } of held)
      for (const call of pages.flatMap((page) => page.items))
        if (!calls.has(call.callId)) calls.set(call.callId, { call, whole });
    return { page: held[0]?.pages[0], calls: [...calls.values()] };
  };
}

export function useCallLog(tenantId: string, branchId: string, filter: LogFilter) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const all = logKey(tenantId, branchId);
  const read = useInfiniteQuery({
    queryKey: [...all, filter],
    queryFn: async ({ pageParam }): Promise<CallLogPage> => {
      const { data } = await shell.api.GET('/queue/calls', {
        params: {
          query: {
            branchId,
            ...(filter.memberId === null ? {} : { memberId: filter.memberId }),
            ...(filter.unheard ? { unheard: 'true' } : {}),
            ...(pageParam === null ? {} : { cursor: pageParam }),
          },
        },
      });
      if (!data) throw new Error('GET /queue/calls failed');
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    ...QUIET,
  });
  useRefetchOnSignal(all);
  const { unheard } = filter;
  const afterWait = useAfterWait(read.refetch);
  // The unheard alone hold no waiting call: each word may end in one more of them.
  useEffect(() => {
    if (unheard) afterWait();
  }, [unheard, afterWait]);
  useQueueSignals((signal) => {
    if (unheard) afterWait();
    if (signal.kind === 'call_result' || signal.kind === 'screens') {
      void queryClient.invalidateQueries({ queryKey: all });
    }
  });

  const { data, dataUpdatedAt, refetch } = read;
  const waits = data?.pages.some((p) => p.items.some((c) => c.state === 'waiting')) === true;
  // `dataUpdatedAt`: each answer starts the wait again while a call is still open.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  useEffect(() => {
    if (!waits) return undefined;
    const timer = setTimeout(() => void refetch(), WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [waits, dataUpdatedAt, refetch]);
  return read;
}
