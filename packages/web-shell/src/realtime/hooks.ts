// The realtime hooks (slice A-05-05; screen contract "Live updates"): staff screens (A-05-11,
// A-05-15) refetch on a queue signal newer than what they hold, refetch every queue query after a
// failed recovery, and poll every 15 s while the socket has been down for 5 s (criterion 19's
// fallback). A signal carries no data: the refetch is refused if the member may no longer read.
import { REALTIME_RULES, type StaffSignal } from '@shifa/contracts';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { type RealtimeEvent, useRealtimeContext } from './provider.tsx';

/** The word every queue query key holds (keys lead with the clinic: `['clinic', id, 'queue', …]`). */
export const QUEUE_KEY = 'queue';

/** False while disconnected or without realtime. */
export function useRealtimeLive(): boolean {
  return useRealtimeContext().live;
}

/** Calls `onSignal` for each staff signal (and `onResync` after a failed recovery). */
export function useQueueSignals(
  onSignal: (signal: StaffSignal) => void,
  onResync?: () => void,
): void {
  const { listen } = useRealtimeContext();
  const latest = useRef({ onSignal, onResync });
  latest.current = { onSignal, onResync };
  useEffect(
    () =>
      listen((event: RealtimeEvent) => {
        if (event.type === 'signal') latest.current.onSignal(event.signal);
        else latest.current.onResync?.();
      }),
    [listen],
  );
}

export interface RefetchOptions {
  /** The version the cache holds for an occurrence (a signal not newer is ignored). */
  versionOf?: (queueId: string) => number | undefined;
}

/**
 * Invalidates `queryKey` on a queue signal newer than the version known for its occurrence, and once
 * when first connected; every queue query after a failed recovery; and `queryKey` every 15 s while
 * offline for 5 s.
 */
export function useRefetchOnSignal(queryKey: QueryKey, { versionOf }: RefetchOptions = {}): void {
  const queryClient = useQueryClient();
  const known = useRef(new Map<string, number>());
  const key = useRef(queryKey);
  key.current = queryKey;
  const live = useRealtimeLive();

  useQueueSignals(
    (signal) => {
      if (signal.kind !== 'queue') return;
      const held = Math.max(
        known.current.get(signal.queueId) ?? -1,
        versionOf?.(signal.queueId) ?? -1,
      );
      if (signal.version <= held) return;
      known.current.set(signal.queueId, signal.version);
      void queryClient.invalidateQueries({ queryKey: key.current });
    },
    () => {
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.includes(QUEUE_KEY),
      });
    },
  );

  // What changed between the first read and the first connection was told to nobody here: read once
  // more (a read still on its way may answer what was true before it). A hook drawn while live has
  // missed nothing, a reconnection is told by its recovery.
  const connected = useRef(live);
  useEffect(() => {
    if (!live || connected.current) return;
    connected.current = true;
    const held = queryClient.getQueryCache().findAll({ queryKey: key.current });
    if (held.length === 0) return;
    const again = () => queryClient.invalidateQueries({ queryKey: key.current });
    const first = held.some((q) => q.state.data === undefined && q.state.fetchStatus !== 'idle');
    const read = again();
    if (first) void read.then(again);
  }, [live, queryClient]);

  useEffect(() => {
    if (live) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      interval = setInterval(() => {
        void queryClient.invalidateQueries({ queryKey: key.current });
      }, REALTIME_RULES.pollMs);
    }, REALTIME_RULES.offlineBeforePollMs);
    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, [live, queryClient]);
}
