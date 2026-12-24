// Slice A-08-06: when an open prescription is read again (each read is audited): at a version another
// device made, once; never at the signal of its own save, which may come before the answer; and
// after what was missed.
import { RealtimeToken } from '@shifa/contracts';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type DraftAnswer, DraftSaver } from '../src/clinical/prescription/draft-saver.ts';
import { useDraftSignals } from '../src/clinical/prescription/use-draft.ts';
import { type RealtimeClientLike, RealtimeProvider } from '../src/realtime/index.ts';
import { TENANT } from './a04-support.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import { prescription, RX_ID } from './a08-prescription-support.ts';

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

const client = new FakeClient();
const reread = vi.fn();
let saver: DraftSaver;
let answer: (a: DraftAnswer) => void;
let unmount: () => Promise<void>;

function Probe() {
  useDraftSignals(saver, RX_ID, reread);
  return null;
}

beforeEach(async () => {
  client.handlers.clear();
  reread.mockClear();
  saver = new DraftSaver({
    prescription: prescription(),
    send: () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  });
  const root = createRoot(document.createElement('div'));
  await act(async () => {
    root.render(
      <RealtimeProvider
        fetchToken={() => Promise.resolve(token)}
        origin="https://clinic.test"
        createClient={() => client}
      >
        <Probe />
      </RealtimeProvider>,
    );
    await Promise.resolve();
  });
  unmount = () =>
    act(async () => {
      root.unmount();
      await Promise.resolve();
    });
});
afterEach(() => unmount());

const emit = (event: string, ctx: unknown) =>
  act(async () => {
    client.emit(event, ctx);
    await Promise.resolve();
  });
const changed = (version: number, prescriptionId = RX_ID) =>
  emit('publication', {
    channel: CHANNEL,
    data: { kind: 'clinical.prescription', visitId: VISIT_ID, prescriptionId, version },
  });

it('at a version it does not have, never for another prescription of the visit', async () => {
  await changed(2);
  await changed(9, TENANT);
  expect(reread).not.toHaveBeenCalled();
  await changed(3);
  expect(reread).toHaveBeenCalledTimes(1);
});

it('never for its own save, whose signal comes before its answer', async () => {
  saver.change((c) => ({ ...c, advice: 'راحة' }));
  const saved = saver.flush();
  await changed(3);
  expect(reread).not.toHaveBeenCalled();
  await act(async () => {
    answer({
      kind: 'saved',
      prescription: prescription(undefined, { version: 3, advice: 'راحة' }),
    });
    await saved;
  });
  expect(reread).not.toHaveBeenCalled();
});

it('after what was missed', async () => {
  await emit('subscribed', { channel: CHANNEL, wasRecovering: true, recovered: false });
  expect(reread).toHaveBeenCalledTimes(1);
});
