// The reads of «الرسائل» (slice A-09-06; the screen contract's rows of «بطاقة الرسائل»). Reading them
// is an audited read of the chart: once an opening, never again by a signal or a clock; what the
// member sends from the card reads them again. A text is asked for when it is opened and not kept.
import type { Schemas } from '@shifa/api-client-ts';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import type { SessionView } from '../../session.ts';
import { messagingKey, QUIET } from '../data.ts';
import { historyKey } from '../reception-data.ts';

export type MessageHistory = Schemas['MessageHistory'];

/** Whose messages: a chart's, or one appointment's. */
export interface HistoryOf {
  kind: 'patient' | 'appointment';
  id: string;
}

/** Going to another tab of the chart and back is the same opening. */
const OPENING_MS = 60_000;

export const seesMessages = (session: SessionView | undefined) =>
  session?.permissions.includes('messages.view') === true;

export function useMessageHistory(tenantId: string, { kind, id }: HistoryOf, enabled: boolean) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...historyKey(tenantId), kind, id],
    queryFn: async ({ pageParam }): Promise<MessageHistory> => {
      const path = { id };
      const query = pageParam === null ? {} : { cursor: pageParam };
      const { data } =
        kind === 'patient'
          ? await shell.api.GET('/patients/{id}/messages', { params: { path, query } })
          : await shell.api.GET('/appointments/{id}/messages', { params: { path } });
      if (!data) throw new Error('GET messages failed');
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: enabled && tenantId !== '',
    ...QUIET,
    staleTime: OPENING_MS,
    gcTime: OPENING_MS,
  });
}

export function useMessageText(tenantId: string, id: string, open: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...messagingKey(tenantId), 'text', id],
    queryFn: async () => {
      const { data } = await shell.api.GET('/messaging/messages/{id}/text', {
        params: { path: { id } },
      });
      if (!data) throw new Error('GET message text failed');
      return data.text;
    },
    enabled: open,
    ...QUIET,
    gcTime: 0,
  });
}
