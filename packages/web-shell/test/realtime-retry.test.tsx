// Slice A-05-05 review N1: a failed first token fetch (the API restarting, a LAN blip) is tried
// again with back-off (1 s, 2 s, …) until it answers; only a 503 (null) means no realtime.
import { RealtimeToken } from '@shifa/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type RealtimeClientLike, RealtimeProvider } from '../src/realtime/index.ts';
import { useRealtimeContext } from '../src/realtime/provider.tsx';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TOKEN = RealtimeToken.parse({
  token: 'a.b.c',
  expiresAt: '2026-12-02T09:05:00.000Z',
  channels: ['queue:6f1c1a52-2b8e-4b51-9a0e-6c2d1f0a7e11:0b9d3f6e-8a4c-4f2d-b1e7-3c5a9d8e2f40'],
  url: '/connection/websocket',
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the first token fetch', () => {
  it('is retried with back-off until it succeeds, then connects once', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const fetchToken = () => {
      calls += 1;
      return calls < 3 ? Promise.reject(new Error('offline')) : Promise.resolve(TOKEN);
    };
    const created: RealtimeClientLike[] = [];
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <RealtimeProvider
            fetchToken={fetchToken}
            origin="https://clinic.test"
            createClient={() => {
              const client = {
                on: () => client,
                connect: () => undefined,
                disconnect: () => undefined,
              };
              created.push(client);
              return client;
            }}
          >
            {null}
          </RealtimeProvider>
        </QueryClientProvider>,
      );
      await Promise.resolve();
    });
    expect(calls).toBe(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(calls).toBe(2);
    expect(created).toHaveLength(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(calls).toBe(3);
    expect(created).toHaveLength(1);
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
  });

  it('is never made when the session has no branch (`off`, backlog: token without a branch)', async () => {
    vi.useFakeTimers();
    const fetchToken = vi.fn(() => Promise.resolve(TOKEN));
    const createClient = vi.fn();
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <RealtimeProvider
            off
            fetchToken={fetchToken}
            origin="https://clinic.test"
            createClient={createClient}
          >
            {null}
          </RealtimeProvider>
        </QueryClientProvider>,
      );
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(fetchToken).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
  });
});

describe('a device of the member that went to a patient (code 3502, B-02-09)', () => {
  it('this page asks for a new token until it gets one, connects again and reads everything again', async () => {
    vi.useFakeTimers();
    let locked = false;
    const fetchToken = vi.fn(() =>
      locked ? Promise.reject(new Error('423')) : Promise.resolve(TOKEN),
    );
    const clients: Map<string, (ctx: never) => void>[] = [];
    const heard: string[] = [];
    function Hears() {
      const { listen } = useRealtimeContext();
      useEffect(() => listen((event) => heard.push(event.type)), [listen]);
      return null;
    }
    const root = createRoot(document.createElement('div'));
    const say = (event: string, ctx?: object) =>
      act(async () => {
        clients.at(-1)?.get(event)?.(ctx as never);
        await vi.advanceTimersByTimeAsync(0);
      });
    await act(async () => {
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <RealtimeProvider
            fetchToken={fetchToken}
            origin="https://clinic.test"
            createClient={() => {
              const on = new Map<string, (ctx: never) => void>();
              clients.push(on);
              const client = {
                on: (event: string, fn: (ctx: never) => void) => on.set(event, fn),
                connect: () => undefined,
                disconnect: () => undefined,
              };
              return client;
            }}
          >
            <Hears />
          </RealtimeProvider>
        </QueryClientProvider>,
      );
      await vi.advanceTimersByTimeAsync(0);
    });
    await say('connected');
    expect([clients.length, heard]).toEqual([1, []]);
    // Any other end of the connection stays an end.
    await say('disconnected', { code: 3501 });
    expect(clients).toHaveLength(1);

    locked = true;
    await say('disconnected', { code: 3502 });
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(clients).toHaveLength(1);
    expect(fetchToken.mock.calls.length).toBeGreaterThan(2);
    locked = false;
    await act(() => vi.advanceTimersByTimeAsync(35_000));
    expect(clients).toHaveLength(2);
    await say('connected');
    await say('connected');
    expect(heard).toEqual(['resync']);
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
  });
});
