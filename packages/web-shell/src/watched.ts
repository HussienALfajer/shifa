// A list that waits for someone, read again each minute by itself while its page is open (slices B-02-05,
// B-02-08): what the page asks for by itself is marked, so that it keeps no session alive.
import { onlineManager, type QueryKey, useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { BACKGROUND } from './background.ts';
import { QUIET } from './messaging/data.ts';

const REFRESH_MS = 60_000;

export interface Asking {
  /** On the reads that nobody asked for. */
  readonly mark: { readonly header?: typeof BACKGROUND };
  readonly signal: AbortSignal;
}

export function useWatched<T>({
  queryKey,
  read,
  enabled,
  asksAgain,
}: {
  queryKey: QueryKey;
  read: (asking: Asking) => Promise<T>;
  enabled: boolean;
  /** False: only when a person asks (a support session, whose every read is in the clinic's record). */
  asksAgain: boolean;
}) {
  /** The next read is the page's own. */
  const own = useRef(false);
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => {
      const isOwn = own.current;
      own.current = false;
      return read({ mark: isOwn ? { header: BACKGROUND } : {}, signal });
    },
    enabled,
    ...QUIET,
    staleTime: 0,
  });
  const { refetch } = query;
  useEffect(() => {
    if (!asksAgain) return undefined;
    const refresh = () => {
      if (document.visibilityState === 'hidden' || !onlineManager.isOnline()) return;
      own.current = true;
      void refetch({ cancelRefetch: false });
      // Taken at once by the read it started; one already under way is left as it was.
      own.current = false;
    };
    const timer = setInterval(refresh, REFRESH_MS);
    const back = onlineManager.subscribe((on) => {
      if (on) refresh();
    });
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      back();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [asksAgain, refetch]);
  return query;
}
