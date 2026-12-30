// The shell's realtime client (spec A-05 criterion 19; slice A-05-05; ADR-0015): one Centrifugo
// connection per provider, opened with the staff token of `GET /realtime/token` for the session's
// current branch (key the provider by branch: a switch reconnects with a new token). Centrifugo
// subscribes the client to the branch's channel itself; the client asks for nothing. Signals are
// parsed against the strict staff schema (anything else is dropped) and handed to the hooks; a
// reconnect whose history recovery failed tells them to refetch everything. `live` is false while
// disconnected (or when the server runs without Centrifugo: the token answers 503), and the hooks
// then poll. The token is fetched again whenever the client asks (refresh before expiry).
// `off` (a session with no branch: an owner on «كل الفروع») fetches no token at all: its token
// carries the member's own channel alone (A-09-02), which no hook here reads yet; the hooks poll.
import { type RealtimeToken, StaffSignal } from '@shifa/contracts';
import { Centrifuge } from 'centrifuge';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { errorFacts } from '../client.ts';
import { jittered } from '../deadline.ts';
import { useShell } from '../providers.tsx';
import { emitToBus, joinBus } from './bus.ts';

/** What the provider needs of a Centrifuge client (tests pass a fake). */
export interface RealtimeClientLike {
  on(event: string, fn: (ctx: never) => void): unknown;
  connect(): void;
  disconnect(): void;
}

/**
 * The member handed one of their devices to a patient (B-02-09). The server cuts all of their connections,
 * which it cannot tell apart: this page asks for a token again, and gets one unless it is that device.
 */
const WITH_PATIENT = 3502;

export type RealtimeClientFactory = (
  url: string,
  token: string,
  getToken: () => Promise<string>,
) => RealtimeClientLike;

export type RealtimeEvent = { type: 'signal'; signal: StaffSignal } | { type: 'resync' };

interface RealtimeContextValue {
  live: boolean;
  listen: (listener: (event: RealtimeEvent) => void) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  live: false,
  listen: () => () => undefined,
});

const defaultClient: RealtimeClientFactory = (url, token, getToken) =>
  new Centrifuge(url, { token, getToken });

/** `ws(s)://<origin host><path>` of the token's WebSocket path, on the page's own origin. */
export function socketUrl(origin: string, path: string): string {
  const url = new URL(path, origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

/**
 * The token through the shell's client: null when the server runs without Centrifugo (503
 * `realtime_unavailable`). Any other 503 is an outage that passes, so it is tried again.
 * `visitId`: the open visit, whose own channel it then hears too (A-07-11); `chartId`: the open
 * chart's, for its files (A-07-14).
 */
export function useShellRealtimeToken(
  visitId?: string,
  chartId?: string,
): () => Promise<RealtimeToken | null> {
  const { shell } = useShell();
  return useMemo(
    () => async () => {
      const { data, error, response } = await shell.api.GET('/realtime/token', {
        params: {
          query: {
            ...(visitId === undefined ? {} : { visitIds: visitId }),
            ...(chartId === undefined ? {} : { chartIds: chartId }),
          },
        },
      });
      if (response.status === 503 && errorFacts(error).code === 'realtime_unavailable') return null;
      if (!data) throw new Error(`GET /realtime/token answered ${String(response.status)}`);
      return data;
    },
    [shell, visitId, chartId],
  );
}

export function RealtimeProvider({
  children,
  fetchToken,
  createClient = defaultClient,
  origin,
  off = false,
  frame = false,
}: {
  children: ReactNode;
  /** The staff token, or null when realtime is unavailable (`useShellRealtimeToken()`). */
  fetchToken: () => Promise<RealtimeToken | null>;
  createClient?: RealtimeClientFactory;
  /** The page's origin; `location.origin` by default (tests pass one). */
  origin?: string;
  /** No token fetch and no connection (the session has no branch); the hooks poll. */
  off?: boolean;
  /** The frame's own connection, opened only while the page has none (`bus.ts`). */
  frame?: boolean;
}) {
  const [live, setLive] = useState(false);
  const [listeners] = useState(() => new Set<(event: RealtimeEvent) => void>());

  useEffect(() => {
    if (off) return;
    let cancelled = false;
    let client: RealtimeClientLike | undefined;
    const bus = frame ? null : joinBus();
    const emit = (event: RealtimeEvent) => {
      for (const listener of listeners) listener(event);
      if (bus) emitToBus(event);
    };
    const nowLive = (up: boolean) => {
      setLive(up);
      bus?.setLive(up);
    };
    const refresh = async () => {
      const next = await fetchToken();
      if (!next) throw new Error('realtime unavailable');
      return next.token;
    };
    let retry: ReturnType<typeof setTimeout> | undefined;
    // A failed first fetch (the API restarting, a LAN blip) is tried again, 1 s doubling to
    // 30 s; only a null means no realtime here (review N1). The hooks poll meanwhile.
    const first = (delay: number): Promise<RealtimeToken | null> =>
      fetchToken().catch(
        () =>
          new Promise<RealtimeToken | null>((resolve) => {
            if (cancelled) {
              resolve(null);
              return;
            }
            retry = setTimeout(() => {
              resolve(first(Math.min(delay * 2, 30_000)));
            }, jittered(delay));
          }),
      );
    const open = (again: boolean) => {
      let missed = again;
      return first(1000).then((first) => {
        if (cancelled || !first) return;
        client = createClient(
          socketUrl(origin ?? location.origin, first.url),
          first.token,
          refresh,
        );
        client.on('connected', () => {
          nowLive(true);
          // What was said in between was not heard.
          if (missed) emit({ type: 'resync' });
          missed = false;
        });
        client.on('connecting', () => {
          nowLive(false);
        });
        client.on('disconnected', (ctx: { code?: number } | undefined) => {
          nowLive(false);
          if (ctx?.code === WITH_PATIENT && !cancelled) begin(true);
        });
        client.on('publication', (ctx: { data: unknown }) => {
          const parsed = StaffSignal.safeParse(ctx.data);
          if (parsed.success) emit({ type: 'signal', signal: parsed.data });
        });
        client.on('subscribed', (ctx: { wasRecovering?: boolean; recovered?: boolean }) => {
          if (ctx.wasRecovering === true && ctx.recovered !== true) emit({ type: 'resync' });
        });
        client.connect();
      });
    };
    const begin = (again: boolean) => {
      open(again).catch(() => {
        // No token (refused, offline): no connection; the hooks poll.
      });
    };
    begin(false);
    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      client?.disconnect();
      bus?.leave();
    };
  }, [fetchToken, createClient, origin, listeners, off, frame]);

  const value = useMemo<RealtimeContextValue>(
    () => ({
      live,
      listen: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    }),
    [live, listeners],
  );
  return <RealtimeContext value={value}>{children}</RealtimeContext>;
}

export function useRealtimeContext(): RealtimeContextValue {
  return useContext(RealtimeContext);
}
