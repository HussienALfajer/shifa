// Slice A-07-11: when an open visit is read again (spec A-07 criterion 29; each read is audited): at
// a change another device made, once; never at the signal of its own save, nor of a signed visit
// whose version is on the screen; held while a write of this screen is on its way; and once after
// what was missed, however many signs of it there are.
import { RealtimeToken } from '@shifa/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { visitKey } from '../src/clinical/data.ts';
import { useUnsignedSignal } from '../src/clinical/unsigned/data.ts';
import { NoteSaver } from '../src/clinical/visit/note-saver.ts';
import { useVisitSignals } from '../src/clinical/visit/use-note.ts';
import { type RealtimeClientLike, RealtimeProvider } from '../src/realtime/index.ts';
import { TENANT } from './a04-support.ts';
import { signedVisit, VISIT_ID, type Visit, visit } from './a07-visit-support.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CHANNEL = `clinical:${TENANT}:${VISIT_ID}`;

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
  expiresAt: '2026-12-03T09:05:00.000Z',
  channels: [CHANNEL],
  url: '/connection/websocket',
});

let client: FakeClient;
let reads: number;
let unmount: () => Promise<void>;
let during: ReturnType<typeof useVisitSignals>['during'];
let saver: NoteSaver;

let lists: number;

function Probe({ shown }: { shown: Visit }) {
  useUnsignedSignal(true, () => {
    lists += 1;
  });
  during = useVisitSignals(TENANT, shown, saver).during;
  return null;
}

async function mount(shown: Visit = visit()): Promise<void> {
  const queryClient = new QueryClient();
  queryClient.setQueryData(visitKey(TENANT, VISIT_ID), shown);
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(() => {
    reads += 1;
    return Promise.resolve();
  });
  saver = new NoteSaver({
    sections: shown.sections,
    updatedAt: shown.updatedAt,
    send: (body) =>
      Promise.resolve({
        kind: 'saved',
        version: 4,
        at: shown.updatedAt,
        sections: body.sections.map((s) => ({
          linkId: s.linkId,
          text: s.text,
          version: s.baseVersion + 1,
          copiedFrom: null,
        })),
      }),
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
          createClient={() => client}
        >
          <Probe shown={shown} />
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
    client.emit(event, ctx);
    await Promise.resolve();
  });
const changed = (version: number, visitId = VISIT_ID) =>
  emit('publication', { channel: CHANNEL, data: { kind: 'clinical.visit', visitId, version } });
const missed = () =>
  emit('subscribed', { channel: CHANNEL, wasRecovering: true, recovered: false });
const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  vi.useFakeTimers();
  client = new FakeClient();
  reads = 0;
  lists = 0;
  unmount = () => Promise.resolve();
});

afterEach(async () => {
  await unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('«بانتظار التوقيع» is read again', () => {
  it('at its own signal and after what was missed, not at a visit’s', async () => {
    await mount();
    await changed(9);
    expect(lists).toBe(0);
    await emit('publication', {
      channel: CHANNEL,
      data: { kind: 'clinical.unsigned', memberId: VISIT_ID },
    });
    expect(lists).toBe(1);
    await missed();
    expect(lists).toBe(2);
  });
});

describe('an open visit is read again', () => {
  it('at another device’s change, never at its own save’s', async () => {
    await mount();
    saver.edit('plan', 'راحة');
    await act(async () => {
      await saver.flush();
    });
    await changed(4);
    expect(reads).toBe(0);
    await changed(5);
    expect(reads).toBe(1);
    await changed(6, TENANT);
    expect(reads).toBe(1);
  });

  it('for a change of its services, which moves no version of a draft', async () => {
    await mount();
    await changed(3);
    expect(reads).toBe(1);
  });

  it('for a prescription of its own, not of another visit (A-08-06)', async () => {
    await mount();
    const prescription = (visitId: string) =>
      emit('publication', {
        channel: CHANNEL,
        data: { kind: 'clinical.prescription', visitId, prescriptionId: TENANT, version: 1 },
      });
    await prescription(TENANT);
    expect(reads).toBe(0);
    // A draft being written is saved every few seconds, and each read here is audited: they are
    // gathered for five.
    await prescription(VISIT_ID);
    await wait(400);
    expect(reads).toBe(0);
    await wait(5000);
    expect(reads).toBe(1);
  }, 10_000);

  it('signed: only at a version that is not on the screen', async () => {
    await mount(signedVisit());
    await changed(4);
    expect(reads).toBe(0);
    await changed(5);
    expect(reads).toBe(1);
  });

  it('after a write of this screen, whose signal may come first', async () => {
    await mount();
    let done: () => void = () => undefined;
    const write = during(
      () =>
        new Promise<void>((resolve) => {
          done = resolve;
        }),
    );
    await changed(7);
    expect(reads).toBe(0);
    await act(async () => {
      saver.made(7);
      done();
      await write;
    });
    expect(reads).toBe(0);
  });

  it('once for all that was missed, and not after it is closed', async () => {
    await mount();
    await missed();
    await missed();
    expect(reads).toBe(0);
    await wait(400);
    expect(reads).toBe(1);
    await missed();
    await unmount();
    unmount = () => Promise.resolve();
    await wait(400);
    expect(reads).toBe(1);
  });
});
