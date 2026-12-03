// Slice A-05-12 review fixes: one refresh loop on the QR page however «تحديث» is tapped, an
// unknown place in line shown as a dash, the TV asking for its realtime token again while it polls
// (criterion 19), and the tier-1 screen judging the 60 s rule by the server's clock (criterion 17).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screenFromToday } from '../src/waiting/local-screen.tsx';
import { PublicFrame } from '../src/waiting/public-frame.tsx';
import { QrPage } from '../src/waiting/qr/qr-page.tsx';
import {
  advance,
  card,
  error,
  fakeFetch,
  json,
  type Mounted,
  mount,
  NOW,
  screenState,
  settle,
  status,
  TOKEN,
  text,
  today,
} from './a05t-support.tsx';
import { RT, RT_TOKEN, STATE, useTvHarness } from './a05t-tv-support.tsx';

const PATH = `GET /api/public/queue/${TOKEN}`;
let page: Mounted | undefined;

const tv = useTvHarness();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
});

afterEach(async () => {
  await page?.unmount();
  page = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const meta of document.head.querySelectorAll('meta[name="robots"]')) meta.remove();
});

const openQr = async () => {
  page = await mount(
    <PublicFrame theme="system">
      <QrPage token={TOKEN} timeZone="Asia/Damascus" />
    </PublicFrame>,
  );
  await settle();
  return page.container;
};

describe('QR page: review fixes', () => {
  it('keeps one refresh loop when «تحديث» is tapped while a read is in flight', async () => {
    const pending: ((r: Response) => void)[] = [];
    let held = false;
    const api = fakeFetch({
      [PATH]: () =>
        held
          ? new Promise<Response>((resolve) => {
              pending.push(resolve);
            })
          : json(200, status()),
    });
    const root = await openQr();
    held = true;
    await advance(20_000);
    const refresh = [...root.querySelectorAll('button')].find((b) => text(b) === 'تحديث');
    refresh?.click();
    await settle();
    held = false;
    for (const resolve of pending.splice(0)) resolve(json(200, status()));
    await settle();
    const before = api.calls.length;
    await advance(20_000);
    expect(api.calls.length - before).toBe(1);
  });

  it('shows a dash, not «أنت التالي», when the place in line is unknown', async () => {
    fakeFetch({ [PATH]: () => json(200, status({ ahead: null })) });
    const root = await openQr();
    const ahead = root.querySelector('[data-tile="ahead"]');
    expect(text(ahead)).toContain('—');
    expect(text(ahead)).not.toContain('التالي');
  });
});

describe('TV: realtime token retry', () => {
  it('asks for the token again while polling and connects once it is given', async () => {
    tv.paired();
    let available = false;
    fakeFetch({
      [STATE]: () => json(200, screenState()),
      [RT]: () => (available ? json(200, RT_TOKEN) : error(503, 'realtime_unavailable')),
    });
    const root = await tv.open();
    expect(tv.clients()).toHaveLength(0);
    expect(root.querySelector('[data-slot="tv-polling"]')).not.toBeNull();
    available = true;
    await advance(60_000);
    expect(tv.clients()).toHaveLength(1);
    tv.clients()[0]?.emit('connected');
    await settle();
    expect(root.querySelector('[data-slot="tv-polling"]')).toBeNull();
  });
});

describe('tier 1: the server clock', () => {
  it('takes now from the answer plus the time since it was received', () => {
    const receivedAt = Date.now();
    vi.setSystemTime(receivedAt + 5_000);
    const day = { ...today([card({ lastCall: { number: 12, at: NOW } })]) };
    // The reception PC's clock is two minutes fast: the answer's `now` still rules.
    vi.setSystemTime(receivedAt + 5_000 + 120_000);
    const screen = screenFromToday(day, { clinicName: 'ع', branchName: 'ف' }, receivedAt + 120_000);
    expect(Date.parse(screen.now) - Date.parse(NOW)).toBe(5_000);
  });
});
