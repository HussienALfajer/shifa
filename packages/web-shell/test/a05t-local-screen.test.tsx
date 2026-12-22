// Slice A-05-12 (spec A-05 criteria 17, 18; contract row "Tier 1"): the reception's second window.
// The reception builds the screen from its own day (`GET /queue/today` or, offline, the device
// store) with numbers and labels only, and posts it on a BroadcastChannel of the branch; the
// window `/tv?local=<branch>` says hello, draws what it receives, flashes new calls and «اختبار»,
// and needs no network. The reception sees whether the window is open.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LocalScreenHost,
  localChannelName,
  openLocalScreen,
  screenFromToday,
  useLocalScreenOpen,
} from '../src/waiting/local-screen.tsx';
import { PublicFrame } from '../src/waiting/public-frame.tsx';
import { TvApp } from '../src/waiting/tv/tv-app.tsx';
import {
  BRANCH,
  card,
  fakeFetch,
  type Mounted,
  mount,
  settle,
  text,
  today,
} from './a05t-support.tsx';

const PLACE = { clinicName: 'مجمع النجار الطبي', branchName: 'فرع الشهباء' };
const pages: Mounted[] = [];

afterEach(async () => {
  for (const p of pages.splice(0)) await p.unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Real timers: BroadcastChannel delivers between instances asynchronously. */
const wait = async (ms = 30) => {
  await settle();
  await new Promise((resolve) => setTimeout(resolve, ms));
  await settle();
};

describe('screenFromToday', () => {
  const day = today([
    card({
      queueId: '0b9d3f6e-0000-4000-8000-000000000001',
      doctor: 'د. لينا العلي',
      room: 'العيادة 1',
      now: 8,
      waiting: [9, 10, 11, 17],
    }),
    card({
      queueId: '0b9d3f6e-0000-4000-8000-000000000002',
      doctor: 'د. باسل الخطيب',
      room: null,
      now: 3,
      waiting: [6],
      delay: 15,
      lastCall: { number: 3, at: '2026-12-02T07:39:30.000Z' },
    }),
    card({
      queueId: '0b9d3f6e-0000-4000-8000-000000000003',
      doctor: 'د. ديما الأحمد',
      room: 'العيادة 4',
      state: 'before',
      now: null,
      waiting: [],
      lastCall: null,
      start: '2026-12-02T08:00:00.000Z',
    }),
  ]);
  const screen = screenFromToday(day, PLACE);

  it('builds a column per doctor: room or doctor, now, the next three, the count, the delay', () => {
    expect(screen.clinicName).toBe('مجمع النجار الطبي');
    expect(screen.timeZone).toBe('Asia/Damascus');
    expect(screen.columns).toEqual([
      expect.objectContaining({
        label: 'العيادة 1',
        doctorName: 'د. لينا العلي',
        nowNumber: 8,
        next: [9, 10, 11],
        waitingCount: 4,
        delayMinutes: null,
        state: 'live',
      }),
      expect.objectContaining({
        label: 'د. باسل الخطيب',
        doctorName: null,
        nowNumber: 3,
        next: [6],
        delayMinutes: 15,
      }),
      expect.objectContaining({
        label: 'العيادة 4',
        state: 'before',
        startsAt: '2026-12-02T08:00:00.000Z',
        nowNumber: null,
      }),
    ]);
  });

  it('lists the last calls newest first with a stable id per call', () => {
    expect(screen.lastCalls.map((c) => [c.ticketNumber, c.label])).toEqual([
      [3, 'د. باسل الخطيب'],
      [8, 'العيادة 1'],
    ]);
    expect(screenFromToday(day, PLACE).lastCalls[0]?.callId).toBe(screen.lastCalls[0]?.callId);
  });

  it('carries no patient name, file number or appointment id', () => {
    const out = JSON.stringify(screen);
    expect(out).not.toContain('ريم أحمد');
    expect(out).not.toContain('F-1');
    expect(out).not.toContain('9a8b7c6d');
  });

  it('names the next shift when no column is live', () => {
    const quiet = screenFromToday(
      today([
        card({
          doctor: 'د. ديما الأحمد',
          room: 'العيادة 4',
          state: 'before',
          now: null,
          waiting: [],
          lastCall: null,
          start: '2026-12-02T08:00:00.000Z',
        }),
      ]),
      PLACE,
    );
    expect(quiet.nextShift).toEqual({ startsAt: '2026-12-02T08:00:00.000Z', label: 'العيادة 4' });
  });
});

describe('tier 1: the reception window and the screen window', () => {
  it('the window says hello, receives the reception’s screen and follows its changes', async () => {
    const api = fakeFetch({});
    let state = screenFromToday(today([card({ now: 12, waiting: [13, 15] })]), PLACE);
    const host = await mount(<LocalScreenHost branchId={BRANCH} screen={state} />);
    pages.push(host);
    const tv = await mount(
      <PublicFrame theme="dark">
        <TvApp tier={{ kind: 'local', branchId: BRANCH }} />
      </PublicFrame>,
    );
    pages.push(tv);
    await wait();
    expect(text(tv.container)).toContain('العيادة 3');
    expect(text(tv.container.querySelector('[data-slot="tv-now"]'))).toContain('12');

    state = screenFromToday(
      today([
        card({ now: 13, waiting: [15], lastCall: { number: 13, at: new Date().toISOString() } }),
      ]),
      PLACE,
    );
    await host.unmount();
    pages.splice(pages.indexOf(host), 1);
    pages.push(await mount(<LocalScreenHost branchId={BRANCH} screen={state} />));
    await wait();
    expect(text(tv.container.querySelector('[data-slot="tv-now"]'))).toContain('13');
    // A fresh call flashes on the window too.
    expect(text(tv.container.querySelector('[data-slot="call-flash"]'))).toContain('13');
    // The window needs no network.
    expect(api.calls).toEqual([]);
  });

  it('waits for the reception before anything arrives', async () => {
    fakeFetch({});
    const tv = await mount(
      <PublicFrame theme="dark">
        <TvApp tier={{ kind: 'local', branchId: '11111111-2222-4333-8444-555555555555' }} />
      </PublicFrame>,
    );
    pages.push(tv);
    await wait();
    expect(text(tv.container)).toContain('بانتظار نافذة الاستقبال');
  });

  it('the reception sees the window open, then closed', async () => {
    const seen: boolean[] = [];
    function Probe() {
      seen.push(useLocalScreenOpen(BRANCH, 200));
      return null;
    }
    pages.push(await mount(<Probe />));
    await wait();
    expect(seen.at(-1)).toBe(false);
    const channel = new BroadcastChannel(localChannelName(BRANCH));
    channel.postMessage({ type: 'hello' });
    // The message comes when the machine lets it, not within a fixed time.
    for (let i = 0; i < 60 && !seen.includes(true); i += 1) await wait();
    expect(seen).toContain(true);
    channel.close();
    await wait(400);
    expect(seen.at(-1)).toBe(false);
  });

  it('a test from the reception shows «اختبار» on the window', async () => {
    const tv = await mount(
      <PublicFrame theme="dark">
        <TvApp tier={{ kind: 'local', branchId: BRANCH }} />
      </PublicFrame>,
    );
    pages.push(tv);
    const channel = new BroadcastChannel(localChannelName(BRANCH));
    channel.postMessage({ type: 'state', screen: screenFromToday(today([card()]), PLACE) });
    channel.postMessage({ type: 'test' });
    await wait();
    expect(text(tv.container.querySelector('[data-slot="tv-test"]'))).toContain('اختبار');
    channel.close();
  });

  it('a message that is not a screen is ignored', async () => {
    const tv = await mount(
      <PublicFrame theme="dark">
        <TvApp tier={{ kind: 'local', branchId: BRANCH }} />
      </PublicFrame>,
    );
    pages.push(tv);
    const channel = new BroadcastChannel(localChannelName(BRANCH));
    channel.postMessage({ type: 'state', screen: { columns: 'x' } });
    channel.postMessage('hello');
    await wait();
    expect(text(tv.container)).toContain('بانتظار نافذة الاستقبال');
    channel.close();
  });

  it('opens the window on /tv with the branch, one per branch', () => {
    const open = vi.fn(() => null);
    vi.stubGlobal('open', open);
    openLocalScreen(BRANCH);
    expect(open).toHaveBeenCalledWith(`/tv?local=${BRANCH}`, `shifa-tv-${BRANCH}`, 'popup');
  });
});
