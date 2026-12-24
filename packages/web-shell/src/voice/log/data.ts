// «سجل النداءات»'s read (slice A-10-05; the screen contract's row): today's calls by pages of fifty,
// newest first, read again on each call and each screen's word on one; and, for a call that still
// waits for its screen, once more when the wait is over.
import type { Schemas } from '@shifa/api-client-ts';
import { VOICE_SOUND_RULES } from '@shifa/contracts';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { QUIET } from '../../appointments/data.ts';
import { useShell } from '../../providers.tsx';
import { queueKey } from '../../queue/data.ts';
import { useQueueSignals, useRefetchOnSignal } from '../../realtime/index.ts';

export type CallLogPage = Schemas['CallLog'];

export interface LogFilter {
  memberId: string | null;
  unheard: boolean;
}

/** After the server's own 15 seconds. */
const SLACK_MS = 1000;

export function useCallLog(tenantId: string, branchId: string, filter: LogFilter) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const all = [...queueKey(tenantId), 'calls', branchId] as const;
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
  useQueueSignals((signal) => {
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
    const timer = setTimeout(
      () => void refetch(),
      VOICE_SOUND_RULES.confirmSeconds * 1000 + SLACK_MS,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [waits, dataUpdatedAt, refetch]);
  return read;
}
