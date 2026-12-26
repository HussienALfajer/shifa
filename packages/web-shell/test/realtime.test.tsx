// Slice A-05-05 step 6 (spec A-05 criterion 19; screen contract "Live updates"): the shell's
// realtime client with a fake Centrifuge. A queue signal with a newer version invalidates the
// query; an older or equal one is ignored; a reconnect whose recovery failed refetches every queue
// query (every key holding QUEUE_KEY); `live` is false while disconnected; after 5 s offline (or with realtime unavailable) the
// query refetches every 15 s, and stops once live again; the token comes from GET /realtime/token
// and is fetched again when the client asks (refresh).
import { RealtimeToken } from '@shifa/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import {
  QUEUE_KEY,
  type RealtimeClientLike,
  RealtimeProvider,
  useRealtimeLive,
  useRefetchOnSignal,
} from '../src/realtime/index.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const QUEUE = '0b9d3f6e-8a4c-4f2d-b1e7-3c5a9d8e2f40';
const OTHER_QUEUE = '6f1c1a52-2b8e-4b51-9a0e-6c2d1f0a7e11';
const CHANNEL = 'queue:6f1c1a52-2b8e-4b51-9a0e-6c2d1f0a7e11:0b9d3f6e-8a4c-4f2d-b1e7-3c5a9d8e2f40';
const KEY = ['clinic', 't', 'queue', 'today', 'branch'];

class FakeClient implements RealtimeClientLike {
  handlers = new Map<string, ((ctx: unknown) => void)[]>();
  connects = 0;
  disconnects = 0;
  constructor(
    readonly url: string,
    readonly token: string,
    readonly getToken: () => Promise<string>,
  ) {}
  on(event: string, fn: (ctx: never) => void): this {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn as (ctx: unknown) => void]);
    return this;
  }
  emit(event: string, ctx: unknown) {
    for (const fn of this.handlers.get(event) ?? []) fn(ctx);
  }
  connect() {
    this.connects += 1;
  }
  disconnect() {
    this.disconnects += 1;
  }
}

const token = (n = 1): RealtimeToken =>
  RealtimeToken.parse({
    token: `t${String(n)}.t.t`,
    expiresAt: '2026-12-02T09:05:00.000Z',
    channels: [CHANNEL],
    url: '/connection/websocket',
  });

let clients: FakeClient[];
let queryClient: QueryClient;
let invalidated: unknown[][];
let live: boolean[];
let unmount: () => Promise<void>;
let spy: MockInstance<QueryClient['invalidateQueries']>;

function Probe({ versionOf }: { versionOf?: (queueId: string) => number | undefined }) {
  useRefetchOnSignal(KEY, versionOf ? { versionOf } : {});
  live.push(useRealtimeLive());
  return null;
}

async function mount(
  fetchToken: () => Promise<RealtimeToken | null>,
  child: ReactNode = <Probe />,
): Promise<void> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <RealtimeProvider
          fetchToken={fetchToken}
          origin="https://clinic.test"
          createClient={(url, t, getToken) => {
            const client = new FakeClient(url, t, getToken);
            clients.push(client);
            return client;
          }}
        >
          {child}
        </RealtimeProvider>
      </QueryClientProvider>,
    );
    await Promise.resolve();
  });
  unmount = async () => {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    container.remove();
  };
}

const run = async (fn: () => void) => {
  await act(async () => {
    fn();
    await Promise.resolve();
  });
};
const client = () => {
  const c = clients.at(-1);
  if (!c) throw new Error('no client');
  return c;
};
const signal = (data: unknown) =>
  run(() => {
    client().emit('publication', { channel: CHANNEL, data });
  });
const queueSignal = (version: number, queueId = QUEUE) =>
  signal({ kind: 'queue', queueId, version });
const emit = (event: string, ctx: unknown = {}) =>
  run(() => {
    client().emit(event, ctx);
  });
const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  clients = [];
  live = [];
  invalidated = [];
  queryClient = new QueryClient();
  spy = vi.spyOn(queryClient, 'invalidateQueries').mockImplementation((filters) => {
    invalidated.push([...((filters?.queryKey as unknown[] | undefined) ?? [])]);
    return Promise.resolve();
  });
  unmount = () => Promise.resolve();
});

afterEach(async () => {
  await unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the realtime client', () => {
  it('connects to the token’s path on the page’s origin and refetches the token on refresh', async () => {
    let n = 0;
    await mount(() => {
      n += 1;
      return Promise.resolve(token(n));
    });
    expect(client().url).toBe('wss://clinic.test/connection/websocket');
    expect(client().token).toBe('t1.t.t');
    expect(client().connects).toBe(1);
    expect(await client().getToken()).toBe('t2.t.t');
  });

  it('is live only while connected', async () => {
    await mount(() => Promise.resolve(token()));
    expect(live.at(-1)).toBe(false);
    await emit('connected');
    expect(live.at(-1)).toBe(true);
    await emit('disconnected', { code: 3, reason: 'transport closed' });
    expect(live.at(-1)).toBe(false);
  });

  it('reads once more when first connected: what changed since the first read was told to nobody', async () => {
    queryClient.setQueryData(KEY, 'read before the connection');
    await mount(() => Promise.resolve(token()));
    expect(invalidated).toEqual([]);
    await emit('connected');
    expect(invalidated).toEqual([KEY]);
    // A reconnection is told by its own recovery.
    await emit('connecting');
    await emit('connected');
    expect(invalidated).toHaveLength(1);
  });

  it('reads again after a first read still on its way at the connection', async () => {
    const wait = Promise.withResolvers<string>();
    const reading = queryClient.query({ queryKey: KEY, queryFn: () => wait.promise });
    await mount(() => Promise.resolve(token()));
    await emit('connected');
    wait.resolve('what was true before');
    await run(() => undefined);
    await reading;
    expect(invalidated).toEqual([KEY, KEY]);
  });

  it('invalidates on a newer version and ignores an older or equal one', async () => {
    await mount(() => Promise.resolve(token()));
    await emit('connected');
    await queueSignal(3);
    expect(invalidated).toEqual([KEY]);
    await queueSignal(3);
    await queueSignal(2);
    expect(invalidated).toHaveLength(1);
    await queueSignal(4);
    await queueSignal(1, OTHER_QUEUE);
    expect(invalidated).toHaveLength(3);
  });

  it('ignores a signal no newer than the version the cache already holds', async () => {
    await mount(
      () => Promise.resolve(token()),
      <Probe versionOf={(id) => (id === QUEUE ? 7 : undefined)} />,
    );
    await emit('connected');
    await queueSignal(7);
    expect(invalidated).toEqual([]);
    await queueSignal(8);
    expect(invalidated).toHaveLength(1);
  });

  it('ignores a payload outside the staff signal schema', async () => {
    await mount(() => Promise.resolve(token()));
    await emit('connected');
    await signal({ kind: 'queue', queueId: QUEUE, version: 2, name: 'x' });
    await signal({ kind: 'call', callId: QUEUE });
    await signal('queue');
    expect(invalidated).toEqual([]);
  });

  it('refetches every queue query when a reconnect could not recover', async () => {
    await mount(() => Promise.resolve(token()));
    await emit('connected');
    await emit('subscribed', { channel: CHANNEL, wasRecovering: true, recovered: true });
    expect(invalidated).toEqual([]);
    await emit('subscribed', { channel: CHANNEL, wasRecovering: true, recovered: false });
    const predicate = spy.mock.calls.map(([f]) => f?.predicate).find((p) => p !== undefined);
    expect(predicate).toBeDefined();
    const matches = (queryKey: unknown[]) =>
      predicate?.({ queryKey } as unknown as Parameters<NonNullable<typeof predicate>>[0]);
    // Tenant keys lead with the clinic (web-shell rule): every key holding QUEUE_KEY matches.
    expect(matches(['clinic', 't', QUEUE_KEY, 'today', 'b'])).toBe(true);
    expect(matches(['clinic', 't', QUEUE_KEY, 'mine'])).toBe(true);
    expect(matches(['clinic', 't', 'patients'])).toBe(false);
  });

  it('polls every 15 s after 5 s offline, and stops once live', async () => {
    vi.useFakeTimers();
    await mount(() => Promise.resolve(token()));
    await emit('connected');
    await emit('disconnected', { code: 3, reason: 'x' });
    await advance(4_900);
    expect(invalidated).toEqual([]);
    await advance(15_200);
    expect(invalidated.length).toBeGreaterThanOrEqual(1);
    const polled = invalidated.length;
    await advance(15_000);
    expect(invalidated.length).toBe(polled + 1);
    await emit('connected');
    const after = invalidated.length;
    await advance(60_000);
    // Live again: at most one refetch for what was missed, then no polling.
    expect(invalidated.length).toBeLessThanOrEqual(after + 1);
  });

  it('polls without a connection when realtime is unavailable (503)', async () => {
    vi.useFakeTimers();
    await mount(() => Promise.resolve(null));
    expect(clients).toEqual([]);
    expect(live.at(-1)).toBe(false);
    await advance(20_100);
    expect(invalidated).toContainEqual(KEY);
  });

  it('disconnects on unmount', async () => {
    await mount(() => Promise.resolve(token()));
    const c = client();
    await unmount();
    unmount = () => Promise.resolve();
    expect(c.disconnects).toBe(1);
  });
});
