// Slice A-10-04 (spec A-10 criteria 12, 17, 21, 22, 25–27, 33, 34; drawing A10Tv): the paired TV
// that speaks. It reads its play list with the ETag of what it holds, says a new call from the clips
// it keeps and reports it; it shows how it sounds on the top line; one press gives the sound a
// browser kept back; «اختبار الصوت» looks like a test; and it stays awake.
import type { ScreenState } from '@shifa/contracts';
import { CHIME_KEY, LOOK_KEY } from '@shifa/contracts/voice';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicFrame } from '../src/waiting/public-frame.tsx';
import { TV_TOKEN_KEY, TvApp } from '../src/waiting/tv/tv-app.tsx';
import {
  advance,
  type Call,
  DEVICE_TOKEN,
  fakeFetch,
  json,
  type Mounted,
  mount,
  NOW,
  settle,
  text,
} from './a05t-support.tsx';
import { FakeScreenClient, flash, RT, RT_TOKEN, STATE } from './a05t-tv-support.tsx';
import {
  call,
  callId,
  FakeSpeaker,
  fakeStore,
  playList,
  speaking,
  VOICE,
} from './a10-voice-support.ts';

const CLIPS = 'GET /api/screen/voice/clips';
const RESULTS = 'POST /api/screen/voice/results';
const KEYS = [CHIME_KEY, LOOK_KEY, 'd.clinic.3', 'n.1', 'n.13', 'n.14'];

let page: Mounted | undefined;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
  localStorage.clear();
  localStorage.setItem(TV_TOKEN_KEY, DEVICE_TOKEN);
});
afterEach(async () => {
  await page?.unmount();
  page = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

// Taken before the clock is faked: both keep to real time.
const realNow = performance.now.bind(performance);
const realTimeout = globalThis.setTimeout;

/**
 * Hashing is real work outside the fake clock: lets it finish, in real time and without moving that
 * clock. A count of turns is no measure of it: a hundred last 20 ms, less than a hash on a busy machine.
 */
const until = async (check: () => void) => {
  const limit = realNow() + 8000;
  for (;;) {
    try {
      check();
      return;
    } catch (error) {
      if (realNow() > limit) throw error;
      await new Promise((resolve) => {
        realTimeout(resolve, 5);
      });
      await settle();
    }
  }
};

async function tv(first: ScreenState, { held = KEYS, allowed = true } = {}) {
  let state = first;
  const speaker = new FakeSpeaker();
  speaker.allowed = allowed;
  const store = fakeStore(held, held.length === KEYS.length ? playList(KEYS) : null);
  const answers = {
    results: 202,
    clips: (() => new Response(null, { status: 304 })) as (asked: Call) => Response,
  };
  const api = fakeFetch({
    [STATE]: () => json(200, { ...state, now: new Date().toISOString() }),
    [RT]: () => json(200, RT_TOKEN),
    [CLIPS]: (asked) => answers.clips(asked),
    [RESULTS]: () => new Response(null, { status: answers.results }),
  });
  let client: FakeScreenClient | undefined;
  page = await mount(
    <PublicFrame theme="dark">
      <TvApp
        tier={{ kind: 'device' }}
        storage={localStorage}
        createClient={() => (client = new FakeScreenClient())}
        origin="https://clinic.example.test"
        voiceParts={{ speaker: () => speaker, store: () => Promise.resolve(store.store) }}
      />
    </PublicFrame>,
  );
  await settle();
  await settle();
  const signal = async (data: unknown) => {
    await act(async () => {
      client?.emit('publication', { data });
      await Promise.resolve();
    });
    await settle();
  };
  return {
    root: page.container,
    api,
    speaker,
    store,
    answers,
    signal,
    client: () => client,
    call: async (next: ScreenState) => {
      state = next;
      await signal({ kind: 'call', callId: next.lastCalls[0]?.callId });
    },
    set: (next: ScreenState) => {
      state = next;
    },
    sent: () => api.calls.filter((c) => c.url === '/api/screen/voice/results').map((c) => c.body),
    asked: () => api.calls.filter((c) => c.url === '/api/screen/voice/clips'),
    sound: () => text(page?.container.querySelector('[data-slot="tv-sound"]')),
  };
}

describe('TV: a call that is heard', () => {
  it('is said with its flash, and reported once its sound ended', async () => {
    const t = await tv(speaking([]));
    expect(t.sound()).toBe('الصوت يعمل');
    await t.call(speaking([call(13)]));
    await until(() => {
      expect(t.speaker.played).toHaveLength(1);
    });
    expect(t.speaker.played[0]).toMatchObject({
      keys: [CHIME_KEY, 'n.13', 'd.clinic.3'],
      volume: 80,
    });
    expect(text(flash(t.root))).toContain('13← العيادة 3');
    expect(t.root.querySelector('[data-slot="call-wave"]')).not.toBeNull();
    await advance(3500);
    await advance(400);
    expect(t.sent().at(-1)).toEqual({
      results: [
        expect.objectContaining({ callId: callId(13), result: 'voice', reason: null }) as unknown,
      ],
      sound: { state: 'on', percent: null, packVersion: '2026.1' },
    });
    expect(t.api.calls.find((c) => c.method === 'POST')?.headers.get('authorization')).toBe(
      `Screen ${DEVICE_TOKEN}`,
    );
    // Taken by the server: not kept, and the same call is not said again.
    expect(t.store.reports.size).toBe(0);
    await t.signal({ kind: 'screen', version: 9 });
    await advance(20_000);
    expect(t.speaker.played).toHaveLength(1);
  });

  it('keeps a result the server did not take, and sends it again', async () => {
    const t = await tv(speaking([]));
    t.answers.results = 503;
    await t.call(speaking([call(13)]));
    await until(() => {
      expect(t.speaker.played).toHaveLength(1);
    });
    await advance(3500);
    expect(t.store.reports.size).toBe(1);
    t.answers.results = 202;
    await advance(25_000);
    expect(t.store.reports.size).toBe(0);
  });

  it('unpaired, it forgets what it did not send: the next clinic’s screen sends its own', async () => {
    const t = await tv(speaking([]));
    t.answers.results = 503;
    await t.call(speaking([call(13)]));
    await until(() => {
      expect(t.speaker.played).toHaveLength(1);
    });
    await advance(3500);
    expect(t.store.reports.size).toBe(1);
    t.api.answers[STATE] = () => json(401, {});
    await t.signal({ kind: 'screen', version: 9 });
    await until(() => {
      expect(t.store.reports.size).toBe(0);
    });
    expect(localStorage.getItem(TV_TOKEN_KEY)).toBeNull();
  });

  it('marks a recall', async () => {
    const t = await tv(speaking([]));
    await t.call(speaking([call(13, 0, { recall: true })]));
    await until(() => {
      expect(text(flash(t.root))).toContain('إعادة نداء');
    });
  });
});

describe('TV: the play list', () => {
  it('is asked for with the mark of what is held, again on a voice signal and a reconnection', async () => {
    const t = await tv(speaking([]));
    expect(t.asked()).toHaveLength(1);
    expect(t.asked()[0]?.headers.get('if-none-match')).toBe('"kept"');
    expect(t.asked()[0]?.credentials).toBe('omit');
    await t.signal({ kind: 'voice', version: 3 });
    expect(t.asked()).toHaveLength(2);
    await act(async () => {
      t.client()?.emit('connected');
      t.client()?.emit('disconnected');
      t.client()?.emit('connected');
      await Promise.resolve();
    });
    await settle();
    expect(t.asked()).toHaveLength(3);
  });

  it('downloads the clips on the first run, saying how far it is', async () => {
    const t = await tv(speaking([]), { held: [CHIME_KEY, LOOK_KEY, 'n.1'] });
    t.answers.clips = () => json(200, playList(KEYS));
    await t.signal({ kind: 'voice', version: 2 });
    await until(() => {
      expect(t.sound()).toBe('تنزل الأصوات 50%');
    });
    await advance(500);
    expect(t.sent().at(-1)).toMatchObject({ sound: { state: 'downloading', percent: 50 } });
    // A clip is asked for by its hash alone: nothing of the clinic or the screen goes with it.
    const clip = t.api.calls.find((c) => c.url.startsWith('/api/voice/clips/'));
    expect(clip?.url).toMatch(/^\/api\/voice\/clips\/[0-9a-f]{64}$/);
    expect(clip?.headers.get('authorization')).toBeNull();
    expect(clip?.credentials).toBe('omit');
  });

  it('is not asked for while the branch does not call by voice, and nothing is shown', async () => {
    const t = await tv(speaking([], null));
    expect(t.asked()).toHaveLength(0);
    expect(t.root.querySelector('[data-slot="tv-sound"]')).toBeNull();
    await advance(70_000);
    expect(t.sent()).toEqual([]);
  });
});

describe('TV: how it sounds', () => {
  it('asks for one press while the browser keeps the sound back, then sounds and says so', async () => {
    const t = await tv(speaking([]), { allowed: false });
    await settle();
    const bar = t.root.querySelector<HTMLButtonElement>('[data-slot="tv-tap"]');
    expect(text(bar)).toContain('اضغط لتفعيل الصوت');
    expect(text(bar)).toContain('مرة واحدة تكفي');
    // OK on a remote control presses what has the focus.
    expect(document.activeElement).toBe(bar);
    expect(t.sound()).toBe('الصوت غير مفعّل');
    expect(t.root.querySelector('[data-slot="tv-last-calls"]')).toBeNull();
    await advance(500);
    expect(t.sent().at(-1)).toMatchObject({ sound: { state: 'blocked' } });

    await act(async () => {
      bar?.click();
      await Promise.resolve();
    });
    await until(() => {
      expect(t.speaker.played[0]?.keys).toEqual([CHIME_KEY, 'n.1']);
    });
    expect(t.root.querySelector('[data-slot="tv-tap"]')).toBeNull();
    expect(t.sound()).toBe('الصوت يعمل');
    await advance(500);
    expect(t.sent().at(-1)).toMatchObject({ sound: { state: 'on' } });
  });

  it('says until when it is quiet or muted, and that no call arrives', async () => {
    const quiet = { ...VOICE, periods: [{ from: '10:30', to: '11:00', volume: null }] };
    const t = await tv(speaking([], quiet));
    expect(t.sound()).toBe('صامتة حتى 11:00');
    t.set(speaking([], { ...VOICE, mutedUntil: '2026-12-02T07:55:00.000Z' }));
    await t.signal({ kind: 'voice', version: 2 });
    expect(t.sound()).toBe('مكتومة حتى 10:55');
    // It comes back by itself, with nothing read.
    t.api.answers[STATE] = () => json(503, {});
    await advance(15 * 60_000);
    expect(t.sound()).toBe('لا يصل نداء');
  });

  it('a sound test looks like a test and is heard', async () => {
    const t = await tv(speaking([]));
    await t.signal({ kind: 'test', sound: true });
    await until(() => {
      expect(text(flash(t.root))).toContain('هذا ليس نداءً لأحد');
    });
    expect(t.speaker.played[0]?.keys).toEqual([CHIME_KEY, 'n.1']);
    expect(t.root.querySelector('[data-slot="tv-test"]')).toBeNull();
  });

  it('keeps the screen awake', async () => {
    const request = vi.fn(() => Promise.resolve({ release: () => Promise.resolve() }));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { wakeLock: { request } }));
    await tv(speaking([]));
    expect(request).toHaveBeenCalledWith('screen');
  });
});
