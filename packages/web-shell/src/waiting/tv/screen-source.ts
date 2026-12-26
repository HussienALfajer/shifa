// The paired TV's numbers (spec A-05 criteria 17, 19, 20; contract rows «شاشة الانتظار» Numbers,
// Live and polling, Test flash; slice A-05-12): GET /screen/state with `Authorization: Screen
// <token>`, never a cookie. A Centrifugo connection on the screen's own channel (its token from
// GET /screen/realtime-token) carries signals only: `screen` and `call` read again, `test` shows
// «اختبار», or sounds it (A-10-04, where `voice` also reads the clips' list again). While it is up the screen reads with `live=true` at least every 60 s (the reception's
// strip shows «متصلة»); down for 5 s, or never up (503: no realtime here), it polls every 15 s and
// shows the dot. A read that fails keeps the last numbers (G21); 401 means revoked or replaced.
// Nothing of the session is imported: this file runs in the `/tv` chunk.
import type { ScreenRealtimeToken, ScreenState } from '@shifa/contracts';
import { Centrifuge } from 'centrifuge';
import { useEffect, useRef, useState } from 'react';
import { jittered } from '../../deadline.ts';
import { publicFetch } from '../public-frame.tsx';
import { isScreenState, TV_RULES } from './tv-model.ts';

/** What the screen needs of a Centrifuge client (tests pass a fake). */
export interface ScreenClientLike {
  on(event: string, fn: (ctx: never) => void): unknown;
  connect(): void;
  disconnect(): void;
}

export type ScreenClientFactory = (
  url: string,
  token: string,
  getToken: () => Promise<string>,
) => ScreenClientLike;

export const defaultScreenClient: ScreenClientFactory = (url, token, getToken) =>
  new Centrifuge(url, { token, getToken });

/** `ws(s)://<host><path>` on the page's own origin. */
function socketUrl(origin: string, path: string): string {
  const url = new URL(path, origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

export type ScreenConnection = 'live' | 'connecting' | 'polling';

export interface DeviceScreen {
  state: ScreenState | null;
  /** The last read failed: the numbers shown may be old. */
  failed: boolean;
  connection: ScreenConnection;
  /** «اختبار» is on screen (the plain test, without sound). */
  test: boolean;
  /** Another value: the clips to say calls with may have changed (a signal, a reconnection). */
  voiceKey: number;
}

const SIGNAL_KINDS = new Set(['screen', 'call', 'voice']);

export function useDeviceScreen({
  token,
  createClient = defaultScreenClient,
  origin,
  onRevoked,
  onSoundTest,
}: {
  token: string;
  createClient?: ScreenClientFactory | undefined;
  origin?: string | undefined;
  onRevoked: () => void;
  /** «اختبار الصوت» (A-10-04). */
  onSoundTest: () => void;
}): DeviceScreen {
  const [state, setState] = useState<ScreenState | null>(null);
  const [failed, setFailed] = useState(false);
  const [connection, setConnection] = useState<ScreenConnection>('connecting');
  const [test, setTest] = useState(false);
  const revoked = useRef(onRevoked);
  revoked.current = onRevoked;
  const [voiceKey, setVoiceKey] = useState(0);
  const soundTest = useRef(onSoundTest);
  soundTest.current = onSoundTest;

  useEffect(() => {
    let stopped = false;
    let live = false;
    let wasLive = false;
    let next: ReturnType<typeof setTimeout> | undefined;
    let down: ReturnType<typeof setTimeout> | undefined;
    let testTimer: ReturnType<typeof setTimeout> | undefined;
    let tokenRetry: ReturnType<typeof setTimeout> | undefined;
    let client: ScreenClientLike | undefined;
    const auth = { authorization: `Screen ${token}` };

    const schedule = () => {
      clearTimeout(next);
      if (stopped) return;
      next = setTimeout(
        () => {
          void read();
        },
        live ? TV_RULES.liveReadMs : TV_RULES.pollMs,
      );
    };

    let asked = 0;
    let drawn = 0;
    const read = async (): Promise<void> => {
      clearTimeout(next);
      asked += 1;
      const mine = asked;
      try {
        const { status, body } = await publicFetch(
          live ? '/screen/state?live=true' : '/screen/state',
          {
            headers: auth,
          },
        );
        if (stopped) return;
        if (status === 401) {
          stopped = true;
          revoked.current();
          return;
        }
        if (status !== 200 || !isScreenState(body)) throw new Error(String(status));
        // Two signals close together: the answer to the older question may land last.
        if (mine > drawn) {
          drawn = mine;
          setState(body);
        }
        setFailed(false);
      } catch {
        if (stopped) return;
        setFailed(true);
      }
      schedule();
    };

    const fetchToken = async (): Promise<ScreenRealtimeToken | null> => {
      const { status, body } = await publicFetch('/screen/realtime-token', { headers: auth });
      if (status === 401) {
        stopped = true;
        revoked.current();
        return null;
      }
      return status === 200 ? (body as ScreenRealtimeToken) : null;
    };

    const goDown = () => {
      live = false;
      clearTimeout(down);
      down = setTimeout(() => {
        if (stopped || live) return;
        setConnection('polling');
        void read();
      }, TV_RULES.downBeforePollMs);
    };

    const connect = (first: ScreenRealtimeToken) => {
      client = createClient(
        socketUrl(origin ?? location.origin, first.url),
        first.token,
        async () => {
          const again = await fetchToken();
          if (!again) throw new Error('screen realtime unavailable');
          return again.token;
        },
      );
      client.on('connected', () => {
        if (stopped) return;
        live = true;
        clearTimeout(down);
        setConnection('live');
        // What was missed meanwhile, on the first connection too: a call after the first read, or
        // the screen unpaired, which cuts a connected socket only. The clips were read just now.
        void read();
        if (wasLive) setVoiceKey((n) => n + 1);
        wasLive = true;
      });
      client.on('connecting', goDown);
      client.on('disconnected', goDown);
      client.on('publication', (ctx: { data?: unknown }) => {
        const signal = ctx.data as { kind?: unknown; sound?: unknown } | null | undefined;
        const kind = signal?.kind;
        if (typeof kind !== 'string') return;
        if (kind === 'voice') setVoiceKey((n) => n + 1);
        if (SIGNAL_KINDS.has(kind)) void read();
        else if (kind === 'test' && signal?.sound === true) soundTest.current();
        else if (kind === 'test') {
          setTest(true);
          clearTimeout(testTimer);
          testTimer = setTimeout(() => {
            setTest(false);
          }, TV_RULES.testMs);
        }
      });
      client.connect();
      // Not connected within the grace time: poll meanwhile.
      if (!live) goDown();
    };

    // No token (realtime down, or no network at boot): poll, and ask again later, so the
    // socket stays the main path once it can be reached (criterion 19).
    const startRealtime = (): void => {
      if (stopped) return;
      const retry = () => {
        if (stopped) return;
        setConnection('polling');
        clearTimeout(tokenRetry);
        tokenRetry = setTimeout(startRealtime, jittered(TV_RULES.tokenRetryMs));
      };
      fetchToken()
        .then((first) => {
          if (stopped) return;
          if (first) connect(first);
          else retry();
        })
        .catch(retry);
    };

    void read();
    startRealtime();

    return () => {
      stopped = true;
      clearTimeout(next);
      clearTimeout(down);
      clearTimeout(testTimer);
      clearTimeout(tokenRetry);
      client?.disconnect();
    };
  }, [token, createClient, origin]);

  return { state, failed, connection, test, voiceKey };
}
