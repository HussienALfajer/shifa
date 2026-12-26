// Slice A-05-12 (spec A-05 criteria 17, 19, 45, 47; contract rows «شاشة الانتظار»; drawing
// A05Tv): the paired TV (tier 2). Without a device token it asks for a pairing code, polls every
// 3 s with the poll token in the body, stores the device token once paired and reads its screen
// with `Authorization: Screen <token>`; columns with waiting counts, delay and «تبدأ»; paging past
// four every 10 s; the last calls; a full-screen flash once per new call (never one older than
// 60 s); «اختبار» for 3 s; «لا دوام الآن» with the next shift; a revoked token returns to pairing
// saying so. The connection and the picture: a05t-tv-connection.test.tsx.
import { describe, expect, it } from 'vitest';
import { TV_TOKEN_KEY } from '../src/waiting/tv/tv-app.tsx';
import {
  advance,
  CALL_B,
  CALL_C,
  DEVICE_TOKEN,
  error,
  fakeFetch,
  json,
  POLL_TOKEN,
  screenState,
  settle,
  text,
} from './a05t-support.tsx';
import {
  CODES,
  columns,
  flash,
  POLL,
  RT,
  RT_TOKEN,
  STATE,
  useTvHarness,
} from './a05t-tv-support.tsx';

const tv = useTvHarness();

describe('TV: pairing', () => {
  it('shows a pairing code with the add page’s QR, polls, then reads its screen', async () => {
    let status: 'pending' | 'paired' = 'pending';
    const api = fakeFetch({
      [CODES]: () =>
        json(201, { code: '482913', expiresAt: '2026-12-02T07:50:00.000Z', pollToken: POLL_TOKEN }),
      [POLL]: () =>
        json(200, status === 'paired' ? { status, deviceToken: DEVICE_TOKEN } : { status }),
      [RT]: () => json(200, RT_TOKEN),
      [STATE]: () => json(200, screenState()),
    });
    const root = await tv.open();
    expect(text(root)).toContain('اربط هذه الشاشة');
    expect(root.querySelector('[data-slot="pairing-digits"]')?.getAttribute('aria-label')).toBe(
      'رمز الربط 4 8 2 9 1 3',
    );
    expect(
      root.querySelector('[data-slot="pairing-code"] svg, [data-slot="qr-code"]'),
    ).not.toBeNull();
    expect(text(root)).toContain('صالح 10:00 دقيقة');

    await advance(3_000);
    const polls = api.calls.filter((c) => c.url.endsWith('/poll'));
    expect(polls).toHaveLength(1);
    expect(polls[0]?.body).toEqual({ pollToken: POLL_TOKEN });
    expect(polls[0]?.url).not.toContain(POLL_TOKEN);

    status = 'paired';
    await advance(3_000);
    expect(localStorage.getItem(TV_TOKEN_KEY)).toBe(DEVICE_TOKEN);
    const read = api.calls.find((c) => c.url.startsWith('/api/screen/state'));
    expect(read?.headers.get('authorization')).toBe(`Screen ${DEVICE_TOKEN}`);
    expect(read?.credentials).toBe('omit');
    expect(columns(root)).toEqual(['العيادة 1', 'العيادة 2', 'العيادة 3', 'العيادة 4']);
  });

  it('a code that expires is replaced by a new one', async () => {
    let n = 0;
    fakeFetch({
      [CODES]: () => {
        n += 1;
        return json(201, {
          code: n === 1 ? '482913' : '118204',
          expiresAt: n === 1 ? '2026-12-02T07:40:06.000Z' : '2026-12-02T07:50:00.000Z',
          pollToken: POLL_TOKEN,
        });
      },
      [POLL]: () => json(200, { status: n === 1 ? 'expired' : 'pending' }),
    });
    const root = await tv.open();
    await advance(3_000);
    await advance(100);
    expect(root.querySelector('[data-slot="pairing-digits"]')?.getAttribute('aria-label')).toBe(
      'رمز الربط 1 1 8 2 0 4',
    );
  });

  it('a rate-limited code request says so and tries again', async () => {
    let limited = true;
    const api = fakeFetch({
      [CODES]: () =>
        limited
          ? error(429, 'rate_limited')
          : json(201, {
              code: '482913',
              expiresAt: '2026-12-02T07:55:00.000Z',
              pollToken: POLL_TOKEN,
            }),
      [POLL]: () => json(200, { status: 'pending' }),
    });
    const root = await tv.open();
    expect(text(root)).toContain('حاول بعد قليل');
    limited = false;
    await advance(60_000);
    expect(api.calls.filter((c) => c.url.endsWith('/pairing-codes')).length).toBeGreaterThan(1);
    expect(root.querySelector('[data-slot="pairing-digits"]')).not.toBeNull();
  });

  it('a revoked token returns to pairing saying so, and forgets the token', async () => {
    tv.paired();
    fakeFetch({
      [STATE]: () => error(401, 'screen_revoked'),
      [RT]: () => error(401, 'screen_revoked'),
      [CODES]: () =>
        json(201, { code: '482913', expiresAt: '2026-12-02T07:50:00.000Z', pollToken: POLL_TOKEN }),
      [POLL]: () => json(200, { status: 'pending' }),
    });
    const root = await tv.open();
    await settle();
    expect(text(root)).toContain('أُلغي ربط هذه الشاشة');
    expect(root.querySelector('[data-slot="pairing-digits"]')).not.toBeNull();
    expect(localStorage.getItem(TV_TOKEN_KEY)).toBeNull();
  });
});

describe('TV: numbers', () => {
  it('draws each column with its numbers, delay, waiting count and start, and the last calls', async () => {
    tv.paired();
    fakeFetch({ [STATE]: () => json(200, screenState()), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    const all = text(root);
    expect(all).toContain('مجمع النجار الطبي · فرع الشهباء');
    expect(all).toContain('10:40');
    const second = root.querySelectorAll('[data-slot="tv-column"]')[1];
    expect(text(second)).toContain('د. باسل الخطيب');
    expect(text(second)).toContain('متأخر 15 د');
    expect(text(second)).toContain('ينتظر 3');
    const fourth = root.querySelectorAll('[data-slot="tv-column"]')[3];
    expect(text(fourth)).toContain('تبدأ 11:00');
    expect(text(root.querySelector('[data-slot="tv-last-calls"]'))).toContain('آخر النداءات');
    expect(text(root.querySelector('[data-slot="tv-last-calls"]'))).toContain('12');
    // An old call is in the strip, never flashed.
    expect(flash(root)).toBeNull();
  });

  it('pages past four columns every 10 s', async () => {
    tv.paired();
    const five = screenState();
    const [first] = five.columns;
    if (!first) throw new Error('fixture');
    five.columns.push({ ...first, label: 'العيادة 5', doctorName: null });
    fakeFetch({ [STATE]: () => json(200, five), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    expect(columns(root)).toHaveLength(4);
    expect(text(root)).toContain('صفحة 1 من 2');
    await advance(10_000);
    expect(columns(root)).toEqual(['العيادة 5']);
    expect(text(root)).toContain('صفحة 2 من 2');
    await advance(10_000);
    expect(columns(root)).toHaveLength(4);
  });

  it('with no live column: «لا دوام الآن» and the next shift', async () => {
    tv.paired();
    fakeFetch({
      [STATE]: () =>
        json(
          200,
          screenState({
            columns: screenState().columns.map((c) => ({
              ...c,
              state: 'ended' as const,
              nowNumber: null,
              next: [],
            })),
            nextShift: { startsAt: '2026-12-02T14:00:00.000Z', label: 'العيادة 3' },
          }),
        ),
      [RT]: () => json(200, RT_TOKEN),
    });
    const root = await tv.open();
    expect(text(root)).toContain('لا دوام الآن');
    expect(text(root)).toContain('الفترة التالية اليوم 17:00 · العيادة 3');
    expect(columns(root)).toEqual([]);
  });

  it('carries no patient name, file number or id in the DOM (leak check)', async () => {
    tv.paired();
    fakeFetch({ [STATE]: () => json(200, screenState()), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    const html = root.innerHTML;
    expect(html).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(html).not.toContain(DEVICE_TOKEN);
  });
});

describe('TV: calls', () => {
  const call = (id: string, n: number, label: string, at: string) => ({
    callId: id,
    ticketNumber: n,
    label,
    at,
    recall: false,
    phraseKey: null,
    undone: false,
    reported: false,
  });

  it('neither flashes nor lists a call taken back, and does not flash one brought in late', async () => {
    tv.paired();
    const state = screenState({
      now: '2026-12-02T07:40:05.000Z',
      lastCalls: [
        { ...call(CALL_B, 15, 'العيادة 2', '2026-12-02T07:40:04.000Z'), undone: true },
        { ...call(CALL_C, 16, 'العيادة 1', '2026-12-02T07:40:03.000Z'), reported: true },
      ],
    });
    fakeFetch({ [STATE]: () => json(200, state), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    expect(flash(root)).toBeNull();
    const strip = text(root.querySelector('[data-slot="tv-last-calls"]'));
    expect(strip).toContain('16');
    expect(strip).not.toContain('15');
  });

  it('a call signal refetches and flashes the new call for 8 s, once', async () => {
    tv.paired();
    let state = screenState();
    const api = fakeFetch({ [STATE]: () => json(200, state), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    const reads = () => api.calls.filter((c) => c.url.startsWith('/api/screen/state')).length;
    tv.clients()[0]?.emit('connected');
    await settle();
    // The first read, and one more once connected.
    expect(reads()).toBe(2);
    state = screenState({
      now: '2026-12-02T07:40:05.000Z',
      lastCalls: [call(CALL_B, 15, 'العيادة 2', '2026-12-02T07:40:04.000Z'), ...state.lastCalls],
    });
    tv.clients()[0]?.emit('publication', { data: { kind: 'call', callId: CALL_B } });
    await settle();
    expect(reads()).toBe(3);
    expect(text(flash(root))).toContain('15');
    expect(text(flash(root))).toContain('العيادة 2');
    await advance(8_000);
    expect(flash(root)).toBeNull();
    // The same call read again is never shown twice.
    tv.clients()[0]?.emit('publication', { data: { kind: 'screen', version: 9 } });
    await settle();
    expect(flash(root)).toBeNull();
  });

  it('calls arriving together are queued, one after another', async () => {
    tv.paired();
    let state = screenState();
    fakeFetch({ [STATE]: () => json(200, state), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    state = screenState({
      now: '2026-12-02T07:40:05.000Z',
      lastCalls: [
        call(CALL_C, 4, 'العيادة 2', '2026-12-02T07:40:04.000Z'),
        call(CALL_B, 7, 'العيادة 1', '2026-12-02T07:40:03.000Z'),
      ],
    });
    tv.clients()[0]?.emit('publication', { data: { kind: 'screen', version: 9 } });
    await settle();
    // Oldest first; the one behind it is named.
    expect(text(flash(root))).toContain('7');
    expect(text(flash(root))).toContain('بعده: 4 ← العيادة 2');
    await advance(8_000);
    expect(text(flash(root))).toContain('4');
    await advance(8_000);
    expect(flash(root)).toBeNull();
  });

  it('never flashes a call older than 60 s by the server’s clock', async () => {
    tv.paired();
    fakeFetch({
      [STATE]: () =>
        json(
          200,
          screenState({ lastCalls: [call(CALL_B, 15, 'العيادة 2', '2026-12-02T07:38:59.000Z')] }),
        ),
      [RT]: () => json(200, RT_TOKEN),
    });
    const root = await tv.open();
    expect(flash(root)).toBeNull();
  });

  it('«اختبار» for 3 s on a test signal', async () => {
    tv.paired();
    fakeFetch({ [STATE]: () => json(200, screenState()), [RT]: () => json(200, RT_TOKEN) });
    const root = await tv.open();
    tv.clients()[0]?.emit('publication', { data: { kind: 'test' } });
    await settle();
    expect(text(root.querySelector('[data-slot="tv-test"]'))).toContain('اختبار');
    await advance(3_000);
    expect(root.querySelector('[data-slot="tv-test"]')).toBeNull();
  });

  it('ignores a publication that is not a screen signal', async () => {
    tv.paired();
    const api = fakeFetch({
      [STATE]: () => json(200, screenState()),
      [RT]: () => json(200, RT_TOKEN),
    });
    await tv.open();
    tv.clients()[0]?.emit('publication', { data: { kind: 'queue', queueId: 'x', version: 1 } });
    await settle();
    expect(api.calls.filter((c) => c.url.startsWith('/api/screen/state')).length).toBe(1);
  });
});
