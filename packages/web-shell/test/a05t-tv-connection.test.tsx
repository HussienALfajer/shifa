// Slice A-05-12 (spec A-05 criteria 19, 45; contract rows «شاشة الانتظار» Live and polling;
// drawing A05Tv states `polling`, `notConnected`): the paired TV polls every 15 s while its socket
// is down (the dot), reads with `live=true` at least every 60 s while it is up, keeps its numbers
// with the corner badge when a read fails, scales to its window and shifts a few pixels every few
// minutes against burn-in (I25).
import { describe, expect, it } from 'vitest';
import { TV_TOKEN_KEY } from '../src/waiting/tv/tv-app.tsx';
import { advance, error, fakeFetch, json, screenState, settle, text } from './a05t-support.tsx';
import { CODES, columns, RT, RT_TOKEN, STATE, useTvHarness } from './a05t-tv-support.tsx';

const tv = useTvHarness();

describe('TV: connection', () => {
  it('without a socket polls every 15 s and shows the polling dot', async () => {
    tv.paired();
    const api = fakeFetch({
      [STATE]: () => json(200, screenState()),
      [RT]: () => error(503, 'realtime_unavailable'),
    });
    const root = await tv.open();
    expect(root.querySelector('[data-slot="tv-polling"]')).not.toBeNull();
    const reads = () => api.calls.filter((c) => c.url.startsWith('/api/screen/state'));
    expect(reads()).toHaveLength(1);
    expect(reads()[0]?.url).not.toContain('live=true');
    await advance(15_000);
    expect(reads()).toHaveLength(2);
    await advance(15_000);
    expect(reads()).toHaveLength(3);
  });

  it('with the socket up reads with live=true at least every 60 s, and no dot', async () => {
    tv.paired();
    const api = fakeFetch({
      [STATE]: () => json(200, screenState()),
      [RT]: () => json(200, RT_TOKEN),
    });
    const root = await tv.open();
    tv.clients()[0]?.emit('connected');
    await settle();
    expect(root.querySelector('[data-slot="tv-polling"]')).toBeNull();
    await advance(60_000);
    const reads = api.calls.filter((c) => c.url.startsWith('/api/screen/state'));
    expect(reads.at(-1)?.url).toContain('live=true');
    expect(reads.length).toBeGreaterThanOrEqual(2);
    expect(reads.length).toBeLessThanOrEqual(3);
  });

  it('unpaired while its socket was being made, it leaves the queue once connected', async () => {
    tv.paired();
    let unpaired = false;
    fakeFetch({
      [STATE]: () => (unpaired ? error(401, 'screen_revoked') : json(200, screenState())),
      [RT]: () => json(200, RT_TOKEN),
      [CODES]: () => error(503, 'unavailable'),
    });
    const root = await tv.open();
    expect(columns(root)).toHaveLength(4);
    // The server cuts a connected socket only: this one hears nothing of it.
    unpaired = true;
    tv.clients()[0]?.emit('connected');
    await settle();
    expect(columns(root)).toHaveLength(0);
    expect(localStorage.getItem(TV_TOKEN_KEY)).toBeNull();
  });

  it('a socket that drops falls back to polling', async () => {
    tv.paired();
    const api = fakeFetch({
      [STATE]: () => json(200, screenState()),
      [RT]: () => json(200, RT_TOKEN),
    });
    const root = await tv.open();
    tv.clients()[0]?.emit('connected');
    await settle();
    tv.clients()[0]?.emit('disconnected');
    await advance(5_000);
    expect(root.querySelector('[data-slot="tv-polling"]')).not.toBeNull();
    const before = api.calls.length;
    await advance(15_000);
    expect(api.calls.length).toBeGreaterThan(before);
  });

  it('a failed read keeps the numbers with the corner badge', async () => {
    tv.paired();
    let down = false;
    fakeFetch({
      [STATE]: () => (down ? Promise.reject(new TypeError('offline')) : json(200, screenState())),
      [RT]: () => error(503, 'realtime_unavailable'),
    });
    const root = await tv.open();
    down = true;
    await advance(15_000);
    const badge = root.querySelector('[data-slot="tv-offline"]');
    expect(text(badge)).toContain('غير متصل');
    expect(text(badge)).toContain('آخر تحديث 10:40');
    expect(columns(root)).toHaveLength(4);
    down = false;
    await advance(15_000);
    expect(root.querySelector('[data-slot="tv-offline"]')).toBeNull();
  });

  it('booted without a network says «غير متصل», then shows the numbers once a read answers', async () => {
    tv.paired();
    let down = true;
    fakeFetch({
      [STATE]: () => (down ? Promise.reject(new TypeError('offline')) : json(200, screenState())),
      [RT]: () => Promise.reject(new TypeError('offline')),
    });
    const root = await tv.open();
    expect(text(root)).toContain('غير متصل');
    expect(text(root)).toContain('تعيد الشاشة المحاولة من تلقاء نفسها');
    down = false;
    await advance(15_000);
    expect(text(root)).not.toContain('غير متصل');
    expect(columns(root)).toHaveLength(4);
  });
});

describe('TV: the picture', () => {
  it('scales to the window and shifts a few pixels every few minutes', async () => {
    tv.paired();
    fakeFetch({ [STATE]: () => json(200, screenState()), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    const screen = root.querySelector<HTMLElement>('[data-slot="tv-screen"]');
    expect(screen?.style.getPropertyValue('--tv-scale')).not.toBe('');
    const first = screen?.style.transform;
    await advance(3 * 60_000);
    expect(screen?.style.transform).not.toBe(first);
    const match = /translate\((-?\d+)px, (-?\d+)px\)/.exec(screen?.style.transform ?? '');
    expect(Math.abs(Number(match?.[1]))).toBeLessThanOrEqual(4);
    expect(Math.abs(Number(match?.[2]))).toBeLessThanOrEqual(4);
  });
});
