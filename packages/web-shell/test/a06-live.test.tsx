// Slice A-06-10 (screen contract `A06Rates`, row «سعر جديد»; improvement 3): a `billing.rates`
// signal on the branch's channel refetches `GET /billing/rates/now` (a newer version only); a
// queue signal does not; a failed recovery refetches. The toast's words come from what changed
// (`newRates`, a06-format.test.ts).
import { RealtimeToken } from '@shifa/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ratesNowKey } from '../src/billing/data.ts';
import { useRatesSignal } from '../src/billing/live.ts';
import { type RealtimeClientLike, RealtimeProvider } from '../src/realtime/index.ts';
import { SHAHBA, TENANT } from './a06-support.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CHANNEL = `queue:${TENANT}:${SHAHBA}`;

class FakeClient implements RealtimeClientLike {
  handlers = new Map<string, ((ctx: unknown) => void)[]>();
  on(event: string, fn: (ctx: never) => void): this {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn as (ctx: unknown) => void]);
    return this;
  }
  emit(event: string, ctx: unknown) {
    for (const fn of this.handlers.get(event) ?? []) fn(ctx);
  }
  connect() {
    /* nothing to connect to */
  }
  disconnect() {
    /* nothing to close */
  }
}

const token = RealtimeToken.parse({
  token: 't.t.t',
  expiresAt: '2026-12-02T09:05:00.000Z',
  channels: [CHANNEL],
  url: '/connection/websocket',
});

let clients: FakeClient[];
let invalidated: unknown[][];
let unmount: () => Promise<void>;

function Probe() {
  useRatesSignal(TENANT, SHAHBA);
  return null;
}

async function mount(): Promise<void> {
  const queryClient = new QueryClient();
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation((filters) => {
    invalidated.push([...((filters?.queryKey as unknown[] | undefined) ?? [])]);
    return Promise.resolve();
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <RealtimeProvider
          fetchToken={() => Promise.resolve(token)}
          origin="https://clinic.test"
          createClient={() => {
            const client = new FakeClient();
            clients.push(client);
            return client;
          }}
        >
          <Probe />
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

const emit = (event: string, ctx: unknown = {}) =>
  act(async () => {
    const client = clients.at(-1);
    if (!client) throw new Error('no client');
    client.emit(event, ctx);
    await Promise.resolve();
  });
const signal = (data: unknown) => emit('publication', { channel: CHANNEL, data });

beforeEach(() => {
  clients = [];
  invalidated = [];
  unmount = () => Promise.resolve();
});

afterEach(async () => {
  await unmount();
  vi.restoreAllMocks();
});

describe('«سعر جديد» from another device', () => {
  it('refetches the branch’s rates on a newer billing.rates signal only', async () => {
    await mount();
    await emit('connected');
    await signal({ kind: 'billing.rates', version: 3 });
    expect(invalidated).toEqual([[...ratesNowKey(TENANT, SHAHBA)]]);
    await signal({ kind: 'billing.rates', version: 3 });
    await signal({ kind: 'billing.rates', version: 2 });
    expect(invalidated).toHaveLength(1);
    await signal({ kind: 'billing.rates', version: 4 });
    expect(invalidated).toHaveLength(2);
  });

  it('ignores the queue’s own signals, and refetches after a failed recovery', async () => {
    await mount();
    await emit('connected');
    await signal({ kind: 'queue', queueId: SHAHBA, version: 9 });
    await signal({ kind: 'screens', version: 2 });
    expect(invalidated).toEqual([]);
    await emit('subscribed', { channel: CHANNEL, wasRecovering: true, recovered: false });
    expect(invalidated).toContainEqual([...ratesNowKey(TENANT, SHAHBA)]);
  });

  it('keys the rates by the clinic first, then the branch', () => {
    expect(ratesNowKey(TENANT, SHAHBA)).toEqual([
      'clinic',
      TENANT,
      'billing',
      'rates',
      'now',
      SHAHBA,
    ]);
  });
});
