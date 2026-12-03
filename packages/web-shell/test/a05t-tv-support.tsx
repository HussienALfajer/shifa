// Slice A-05-12: the paired TV's test harness (tier 2): a fake Centrifuge client, the routes, the
// realtime token, and `openTv()` rendering the TV with fake timers on the drawings' clock.
import { afterEach, beforeEach, vi } from 'vitest';
import { PublicFrame } from '../src/waiting/public-frame.tsx';
import type { ScreenClientLike } from '../src/waiting/tv/screen-source.ts';
import { TV_TOKEN_KEY, TvApp } from '../src/waiting/tv/tv-app.tsx';
import { DEVICE_TOKEN, type Mounted, mount, NOW, settle } from './a05t-support.tsx';

export class FakeScreenClient implements ScreenClientLike {
  handlers = new Map<string, ((ctx: unknown) => void)[]>();
  disconnected = false;
  on(event: string, fn: (ctx: never) => void) {
    const list = this.handlers.get(event) ?? [];
    list.push(fn as (ctx: unknown) => void);
    this.handlers.set(event, list);
    return this;
  }
  connect() {
    return undefined;
  }
  disconnect() {
    this.disconnected = true;
  }
  emit(event: string, ctx: unknown = {}) {
    for (const fn of this.handlers.get(event) ?? []) fn(ctx);
  }
}

export const STATE = 'GET /api/screen/state';
export const RT = 'GET /api/screen/realtime-token';
export const CODES = 'POST /api/screen-devices/pairing-codes';
export const POLL = 'POST /api/screen-devices/pairing-codes/poll';
export const RT_TOKEN = {
  token: 'jwt',
  expiresAt: '2026-12-02T07:45:00.000Z',
  channels: ['screen:6f1c1a52-2b8e-4b51-9a0e-6c2d1f0a7e11:0b9d3f6e-8a4c-4f2d-b1e7-3c5a9d8e2f40'],
  url: '/connection/websocket',
};

/** Registers the hooks; `clients()` lists the fake clients the TV opened, in order. */
export function useTvHarness() {
  let page: Mounted | undefined;
  let clients: FakeScreenClient[] = [];
  const createClient = () => {
    const client = new FakeScreenClient();
    clients.push(client);
    return client;
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(NOW) });
    localStorage.clear();
    clients = [];
  });

  afterEach(async () => {
    await page?.unmount();
    page = undefined;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  return {
    clients: () => clients,
    paired: () => {
      localStorage.setItem(TV_TOKEN_KEY, DEVICE_TOKEN);
    },
    open: async () => {
      page = await mount(
        <PublicFrame theme="dark">
          <TvApp
            tier={{ kind: 'device' }}
            storage={localStorage}
            createClient={createClient}
            origin="https://clinic.example.test"
          />
        </PublicFrame>,
      );
      await settle();
      return page.container;
    },
  };
}

export const columns = (root: HTMLElement) =>
  [...root.querySelectorAll('[data-slot="tv-column"]')].map((c) => c.getAttribute('aria-label'));
export const flash = (root: HTMLElement) => root.querySelector('[data-slot="call-flash"]');
