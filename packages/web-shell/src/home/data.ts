// The home page's one read (slice A-13-03; screen contract A-13, "Home, every role" and "Refresh"): the
// counts of the day and of what waits, keyed by the clinic first. Coming to the page and «إعادة
// المحاولة» are the person's own requests; the refresh of each minute, of a return to the tab and of a
// connection that came back is marked, so it keeps no session alive (criterion 4). A support session
// never refreshes: each of its requests writes a line of the clinic's record.
import type { Schemas } from '@shifa/api-client-ts';
import { onlineManager, type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { needsMovingCountKey } from '../appointments/data.ts';
import { BACKGROUND } from '../background.ts';
import { errorFacts, type ShellClient } from '../client.ts';
import { isOutage } from '../deadline.ts';
import { isSupport } from '../guard.ts';
import { noticesKey, taskCountKey } from '../messaging/reception-data.ts';
import { requestsKey } from '../online-requests/data.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';

export type Home = Schemas['Home'];
export type HomeQueue = Schemas['HomeQueue'];
export type HomeBilling = Schemas['HomeBilling'];
export type HomeItem = Schemas['HomeItem'];
export type HomeItemKey = Schemas['HomeItemKey'];
/** «ردود جديدة من التطبيق» stands beside `waiting` in the answer, and first among its rows. */
export type WaitingKey = HomeItemKey | 'plan_answers';
export type WaitingRow = Omit<HomeItem, 'key'> & { key: WaitingKey };
export type HomeBranch = Schemas['HomeBranch'];
export type HomeSetup = Schemas['HomeSetup'];

const REFRESH_MS = 60_000;
/** Without a connection it is asked for sooner: the figures come back by themselves. */
const PROBE_MS = 20_000;

/** Why there is no answer: nobody answered, or the server refused. */
export class HomeProblem extends Error {
  readonly offline: boolean;
  constructor(offline: boolean) {
    super(offline ? 'no answer' : 'home refused');
    this.offline = offline;
  }
}

export const homeKey = (tenantId: string, branchId: string | null) =>
  ['clinic', tenantId, 'home', branchId] as const;

async function readHome(
  api: ShellClient['api'],
  branchId: string | null,
  { background, signal }: { background: boolean; signal: AbortSignal },
): Promise<Home> {
  const ask = async (branch: string | null) => {
    try {
      return await api.GET('/home', {
        params: {
          query: branch === null ? {} : { branchId: branch },
          ...(background ? { header: BACKGROUND } : {}),
        },
        signal,
      });
    } catch {
      throw new HomeProblem(true);
    }
  };
  let answer = await ask(branchId);
  // The role in the branch was taken since: what the member still covers.
  if (branchId !== null && errorFacts(answer.error).code === 'branch_not_held')
    answer = await ask(null);
  if (answer.data === undefined) throw new HomeProblem(isOutage(answer.response.status));
  return answer.data;
}

/** The menu's counts and the bell stand beside the page's own: they move together. */
function refreshCounts(client: QueryClient, session: SessionView): void {
  const tenantId = session.tenantId ?? '';
  const keys = [
    needsMovingCountKey(tenantId, '').slice(0, -1),
    [...requestsKey(tenantId), 'count'],
    taskCountKey(tenantId, '').slice(0, -1),
    [...noticesKey(tenantId, session.userId), 'count'],
  ];
  for (const queryKey of keys)
    void client.refetchQueries({ queryKey, type: 'active' }, { cancelRefetch: false });
}

export interface HomeRead {
  /** The last answer; it stays while a refresh fails. */
  home: Home | undefined;
  /** No answer yet and none refused. */
  loading: boolean;
  /** The last read was refused by the server; what is shown is older, or nothing is. */
  failed: boolean;
  /** No connection, or nobody answers. */
  offline: boolean;
  /** «إعادة المحاولة»: the person's own request. */
  retry: () => void;
  /** Read again because something changed, not because the person asked. */
  refresh: () => void;
}

export function useHome(session: SessionView, online: boolean): HomeRead {
  const { shell } = useShell();
  const client = useQueryClient();
  const support = isSupport(session);
  const branchId = session.branchId ?? null;
  /** The next read is the page's own. */
  const own = useRef(false);
  const read = useQuery({
    queryKey: homeKey(session.tenantId ?? '', branchId),
    queryFn: ({ signal }) => {
      const background = own.current;
      own.current = false;
      return readHome(shell.api, branchId, { background, signal });
    },
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Offline the read fails and says so.
    networkMode: 'always',
  });
  const { refetch } = read;
  // A read under way forgets the error of the one before it: what is known stays until this one ends.
  const before = useRef<{ branchId: string | null; error: Error } | null>(null);
  if (read.error !== null) before.current = { branchId, error: read.error };
  else if (read.isSuccess || before.current?.branchId !== branchId) before.current = null;
  const problem = before.current?.error ?? null;
  const offline = !online || (problem instanceof HomeProblem && problem.offline);
  const kept = useRef(session);
  kept.current = session;
  // `anew`: one already under way was asked before the change, so it is not enough.
  const again = useCallback(
    (anew: boolean) => {
      own.current = true;
      void refetch({ cancelRefetch: anew });
      // Taken at once by the read it started; one already under way is left as it was.
      own.current = false;
      refreshCounts(client, kept.current);
    },
    [client, refetch],
  );
  useEffect(() => {
    if (support) return undefined;
    const refresh = () => {
      if (document.visibilityState === 'hidden' || !onlineManager.isOnline()) return;
      again(false);
    };
    const timer = setInterval(refresh, offline ? PROBE_MS : REFRESH_MS);
    const back = onlineManager.subscribe((on) => {
      if (on) refresh();
    });
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      back();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [support, offline, again]);
  return {
    home: read.data,
    loading: read.data === undefined && problem === null && !offline,
    failed: problem !== null && !offline,
    offline,
    retry: () => {
      // The person's own request shows that it is under way.
      before.current = null;
      void refetch();
    },
    refresh: () => {
      again(true);
    },
  };
}

/** Minutes since `on` turned true; null while it is not. */
export function useMinutesSince(on: boolean): number | null {
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) {
      setSince(null);
      return undefined;
    }
    const start = Date.now();
    setSince(start);
    setNow(start);
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 15_000);
    return () => {
      clearInterval(timer);
    };
  }, [on]);
  return since === null ? null : Math.max(0, Math.floor((now - since) / 60_000));
}
