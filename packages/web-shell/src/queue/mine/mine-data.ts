// «دوري»'s read (slice A-05-15; screen contract row «My queue»): `GET /queue/mine` for the active
// branch, or the branch an id in the URL names. Keyed under the clinic's queue keys
// (`['clinic', tenantId, 'queue', 'mine', …]`), so the realtime hooks find it and the router drops
// it on any switch; never retried or refetched by itself. A press draws the card it answers into
// this read at once (`mineStore`), as the board does with its day.
import type { Schemas } from '@shifa/api-client-ts';
import { type QueryClient, useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import type { QueueCard } from '../data.ts';
import { queueKey } from '../data.ts';
import type { CardStore } from '../use-board.ts';

export type QueueMine = Schemas['QueueMine'];

/** The read with when it arrived (the clock counts from the server's `now`). */
export interface MineRead {
  mine: QueueMine;
  receivedAt: number;
}

export const mineKey = (tenantId: string, branchId: string | null) =>
  [...queueKey(tenantId), 'mine', branchId ?? 'active'] as const;

export function useQueueMine(tenantId: string, branchId: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: mineKey(tenantId, branchId),
    queryFn: async (): Promise<MineRead> => {
      const { data } = await shell.api.GET('/queue/mine', {
        params: { query: branchId === null ? {} : { branchId } },
      });
      if (!data) throw new Error('GET /queue/mine failed');
      return { mine: data, receivedAt: Date.now() };
    },
    enabled: tenantId !== '',
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** The doctor's card held in the read: drawn at once, never replaced by an older version. */
export function mineStore(queryClient: QueryClient, key: ReturnType<typeof mineKey>): CardStore {
  const held = () => queryClient.getQueryData<MineRead>(key)?.mine.card ?? null;
  return {
    draw: (card: QueueCard) => {
      queryClient.setQueryData<MineRead>(key, (read) => {
        if (!read) return read;
        const old = read.mine.card;
        if (old?.queueId === card.queueId && old.version > card.version) return read;
        return { ...read, mine: { ...read.mine, card } };
      });
    },
    versionOf: (queueId) => {
      const card = held();
      return card?.queueId === queueId ? card.version : 0;
    },
    refetch: () => queryClient.invalidateQueries({ queryKey: key }),
  };
}
