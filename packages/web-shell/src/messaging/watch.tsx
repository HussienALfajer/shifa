// Keeps the menu's count, the bell and reception's lists true on every page (slice A-09-06; spec A-09
// criterion 43; the contract's "Live updates"): a signal reads them again. The page's own realtime
// connection is heard over the bus; a page without one gets the frame's, a moment later, so that no
// page has two. Without a connection they are read from time to time.
import { REALTIME_RULES, type StaffSignal } from '@shifa/contracts';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { calendarKey } from '../appointments/data.ts';
import { requestLists } from '../online-requests/data.ts';
import { queueKey } from '../queue/data.ts';
import {
  listenToBus,
  RealtimeProvider,
  usePageRealtime,
  useQueueSignals,
  useRealtimeLive,
  useShellRealtimeToken,
} from '../realtime/index.ts';
import type { SessionView } from '../session.ts';
import { messagingKey } from './data.ts';
import { followUpsKey, repliesKey, tasksKey } from './reception-data.ts';

/** A page opens its own connection right after it is drawn: after this it has none. */
const OWN_AFTER_MS = 2000;
/** Of a branch nobody named the server's channel for (an owner on all branches). */
const UNHEARD_POLL_MS = 60_000;

/** What each signal makes old. */
function reads(queryClient: QueryClient, tenantId: string) {
  const old = (...keys: readonly (readonly unknown[])[]) => {
    for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey });
  };
  const under = (name: string) => [...messagingKey(tenantId), name];
  const tasks = () => {
    // Never «الرسائل» of an open chart: each read of it is audited (history/data.ts).
    old(tasksKey(tenantId), under('task-count'), followUpsKey(tenantId));
  };
  const notices = () => {
    old(under('notices'));
  };
  const requests = () => {
    // The day list and the board wear «ينتظر موافقتك» too.
    old(...requestLists(tenantId), calendarKey(tenantId), queueKey(tenantId));
  };
  const replies = () => {
    // The board's rows and the calendar's cards wear the reply's mark.
    old(repliesKey(tenantId), queueKey(tenantId), calendarKey(tenantId));
    notices();
  };
  return {
    on: ({ kind }: StaffSignal) => {
      if (kind === 'messaging.tasks') tasks();
      else if (kind === 'messaging.replies') replies();
      else if (kind === 'notices') notices();
      else if (kind === 'booking.requests') requests();
    },
    all: () => {
      tasks();
      old(repliesKey(tenantId), ...requestLists(tenantId));
      notices();
    },
  };
}

type Reads = ReturnType<typeof reads>;

function Own({ again, onLive }: { again: Reads; onLive: (live: boolean) => void }) {
  const live = useRealtimeLive();
  useQueueSignals(again.on, again.all);
  useEffect(() => {
    onLive(live);
    return () => {
      onLive(false);
    };
  }, [live, onLive]);
  return null;
}

export function MessagingWatch({ session }: { session: SessionView }) {
  const queryClient = useQueryClient();
  const tenantId = session.tenantId ?? '';
  const again = useMemo(() => reads(queryClient, tenantId), [queryClient, tenantId]);
  const page = usePageRealtime();
  const [own, setOwn] = useState(false);
  const [ownLive, setOwnLive] = useState(false);
  const shellToken = useShellRealtimeToken();
  const [refused, setRefused] = useState(false);
  // A member of a branch who has none open is refused a token: no connection then, not one asked
  // for again and again.
  const fetchToken = useCallback(async () => {
    try {
      return await shellToken();
    } catch (error) {
      if (error instanceof Error && error.message.endsWith(' 403')) {
        setRefused(true);
        return null;
      }
      throw error;
    }
  }, [shellToken]);
  const mayConnect = session.permissions.includes('queue.view') && !refused;

  useEffect(
    () =>
      listenToBus((event) => {
        if (event.type === 'signal') again.on(event.signal);
        else again.all();
      }),
    [again],
  );

  useEffect(() => {
    if (page !== 'none' || !mayConnect) {
      setOwn(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setOwn(true);
    }, OWN_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [page, mayConnect]);

  const live = page === 'live' || ownLive;
  // An owner on all branches hears their own channel, not the branch's.
  const every = live ? (session.branchId === null ? UNHEARD_POLL_MS : null) : REALTIME_RULES.pollMs;
  useEffect(() => {
    if (every === null) return undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      timer = setInterval(again.all, every);
    }, REALTIME_RULES.offlineBeforePollMs);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [every, again]);

  return own ? (
    <RealtimeProvider key={session.branchId ?? 'all'} frame fetchToken={fetchToken}>
      <Own again={again} onLive={setOwnLive} />
    </RealtimeProvider>
  ) : null;
}
