// Slice A-10-04 (spec A-10 criteria 13–16, 21, 23, 33): the waiting-room screen's queue of calls
// under a fake clock. Several calls in one second are said one after another, 1.5 s apart, each
// once; a duplicate, an old one and one taken back are not said; a clip missing or damaged falls
// back; and what was done with each call is reported once.
import type { CallReport, ScreenState } from '@shifa/contracts';
import { CHIME_KEY, LOOK_KEY } from '@shifa/contracts/voice';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hearingAt } from '../src/waiting/tv/voice/hearing.ts';
import { CallPlayer, type PlayerView } from '../src/waiting/tv/voice/player.ts';
import { NOW } from './a05t-support.tsx';
import { bytesOf, call, callId, FakeSpeaker, speaking, VOICE } from './a10-voice-support.ts';

const PLACE_KEY = 'd.clinic.3';

function player(held: readonly string[], offered: readonly string[] = held) {
  const speaker = new FakeSpeaker();
  const clips = new Map(held.map((key) => [key, bytesOf(key)]));
  const reports: CallReport[] = [];
  const views: PlayerView[] = [];
  const blocked: boolean[] = [];
  let state: ScreenState = speaking([]);
  const made = new CallPlayer({
    clips: {
      has: (key) => clips.has(key),
      offers: (key) => offered.includes(key),
      sound: (key) => Promise.resolve(clips.get(key) ?? null),
      spoilt: (key) => {
        clips.delete(key);
        return Promise.resolve();
      },
      setPlaying: () => undefined,
    },
    speaker,
    now: () => Date.now(),
    hearing: () => hearingAt(state.voice, state.timeZone, Date.now()),
    voice: () => state.voice,
    report: (report) => reports.push(report),
    onBlocked: (b) => blocked.push(b),
    onChange: (view) => views.push(view),
  });
  return {
    made,
    speaker,
    clips,
    reports,
    blocked,
    read: (next: ScreenState) => {
      state = next;
      made.update(next);
    },
    now: () => views.at(-1),
    /** The number on screen, or null. */
    shown: () => views.at(-1)?.shown?.call?.ticketNumber ?? null,
  };
}

const all = [
  CHIME_KEY,
  LOOK_KEY,
  PLACE_KEY,
  ...Array.from({ length: 60 }, (_, i) => `n.${String(i + 1)}`),
];
const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the queue of calls', () => {
  it('says five calls of one second in their order, 1.5 s after each other, each once', async () => {
    const p = player(all);
    // Newest first, as the server lists them.
    p.read(
      speaking(
        [5, 4, 3, 2, 1].map((n) => call(n, 0, { at: new Date(Date.now() + n).toISOString() })),
      ),
    );
    await run(0);
    expect(p.shown()).toBe(1);
    expect(p.now()?.waiting.map((c) => c.ticketNumber)).toEqual([2, 3, 4, 5]);
    // Read again meanwhile (a signal each): nothing joins twice.
    p.read(speaking([5, 4, 3, 2, 1].map((n) => call(n))));
    await run(60_000);
    expect(p.speaker.played.map((x) => x.keys)).toEqual(
      [1, 2, 3, 4, 5].map((n) => [CHIME_KEY, `n.${String(n)}`, PLACE_KEY]),
    );
    const begun = p.speaker.played.map((x) => x.at);
    for (const [i, at] of begun.slice(1).entries()) {
      // The sound (3 s) and its silence, or the least time of a flash another call waits for.
      expect(at - (begun[i] ?? 0)).toBeGreaterThanOrEqual(3000 + 1500);
      expect(at - (begun[i] ?? 0)).toBeLessThan(5000);
    }
    expect(p.reports.map((r) => [r.callId, r.result])).toEqual(
      [1, 2, 3, 4, 5].map((n) => [callId(n), 'voice']),
    );
    expect(p.shown()).toBeNull();
  });

  it('keeps the flash for the sound and at least 8 s when nobody waits', async () => {
    const p = player(all);
    p.read(speaking([call(13)]));
    await run(7900);
    expect(p.shown()).toBe(13);
    await run(200);
    expect(p.shown()).toBeNull();
    p.read(speaking([call(14)], { ...VOICE, times: 2 }));
    await run(100);
    expect(p.speaker.played[1]?.keys).toEqual([
      CHIME_KEY,
      'n.14',
      PLACE_KEY,
      CHIME_KEY,
      'n.14',
      PLACE_KEY,
    ]);
  });

  it('never says a call older than a minute, and reports it as late', async () => {
    const p = player(all);
    p.read(speaking([call(13, 61_000)]));
    await run(1000);
    expect(p.speaker.played).toEqual([]);
    expect(p.shown()).toBeNull();
    expect(p.reports).toEqual([expect.objectContaining({ result: 'missed', reason: 'late' })]);
  });

  it('drops a call that grew too old while it waited', async () => {
    const p = player(all);
    p.read(speaking([call(2, 57_000), call(1, 58_000)]));
    await run(20_000);
    expect(p.speaker.played.map((x) => x.keys[1])).toEqual(['n.1']);
    expect(p.reports.at(-1)).toMatchObject({ callId: callId(2), result: 'missed', reason: 'late' });
  });

  it('drops a call taken back before its turn, and lets one under way end', async () => {
    const p = player(all);
    p.read(speaking([call(2), call(1, 10)]));
    await run(100);
    p.read(speaking([call(2, 0, { undone: true }), call(1, 0, { undone: true })]));
    expect(p.now()?.waiting).toEqual([]);
    await run(10_000);
    expect(p.speaker.played.map((x) => x.keys[1])).toEqual(['n.1']);
    expect(p.reports.map((r) => [r.callId, r.result, r.reason])).toEqual([
      [callId(2), 'missed', 'undone'],
      [callId(1), 'voice', null],
    ]);
  });

  it('says a recall as a call of its own', async () => {
    const p = player(all);
    p.read(speaking([call(13)]));
    await run(20_000);
    p.read(speaking([call(13, 0, { callId: callId(99), recall: true })]));
    await run(10);
    expect(p.now()?.shown?.call?.recall).toBe(true);
    expect(p.speaker.played).toHaveLength(2);
  });

  it('does not say again what this screen said before a reload, nor what was reported', async () => {
    const p = player(all);
    p.made.skip([callId(13)]);
    p.read(speaking([call(13), call(14, 0, { reported: true })]));
    await run(1000);
    expect(p.speaker.played).toEqual([]);
    expect(p.reports).toEqual([]);
  });

  it('without voice each call flashes for 8 s, one after another, and nothing is reported', async () => {
    const p = player(all);
    p.read(speaking([call(2), call(1, 10)], null));
    await run(7900);
    expect(p.shown()).toBe(1);
    await run(200);
    expect(p.shown()).toBe(2);
    expect(p.now()?.shown?.sounds).toBe(false);
    await run(8000);
    expect(p.shown()).toBeNull();
    expect(p.speaker.played).toEqual([]);
    expect(p.reports).toEqual([]);
  });
});

describe('what can be said', () => {
  const only = async (held: string[], over = {}, offered = all) => {
    const p = player(held, offered);
    p.read(speaking([call(13, 0, over)]));
    await run(100);
    return { ...p, first: p.speaker.played[0]?.keys, report: undefined as CallReport | undefined };
  };

  it.each([
    [
      'a place without its clip',
      [CHIME_KEY, LOOK_KEY, 'n.13'],
      {},
      all,
      ['partial', 'clip_missing'],
      [CHIME_KEY, 'n.13', LOOK_KEY],
    ],
    [
      'a room without a phrase',
      all,
      { phraseKey: null },
      all,
      ['voice', null],
      [CHIME_KEY, 'n.13', LOOK_KEY],
    ],
    [
      'a number not here yet',
      [CHIME_KEY, LOOK_KEY, PLACE_KEY],
      {},
      all,
      ['chime', 'clip_missing'],
      [CHIME_KEY],
    ],
    [
      'a number stopped as wrong',
      [CHIME_KEY, LOOK_KEY, PLACE_KEY],
      {},
      [CHIME_KEY],
      ['chime', 'clip_stopped'],
      [CHIME_KEY],
    ],
    ['nothing on the device', [], {}, all, ['chime', 'clip_missing'], ['own-chime']],
  ])('%s', async (_name, held, over, offered, [result, reason], keys) => {
    const p = await only(held, over, offered);
    expect(p.first).toEqual(keys);
    await run(5000);
    expect(p.reports).toEqual([expect.objectContaining({ result, reason })]);
  });

  it('a damaged clip is dropped and the next best is said', async () => {
    const p = player(all);
    p.clips.set('n.13', bytesOf('!broken'));
    p.read(speaking([call(13)]));
    await run(100);
    expect(p.speaker.played[0]?.keys).toEqual([CHIME_KEY]);
    expect(p.clips.has('n.13')).toBe(false);
  });

  it('a call while the browser keeps the sound back flashes, and says so', async () => {
    const p = player(all);
    p.speaker.allowed = false;
    p.read(speaking([call(13)]));
    await run(100);
    expect(p.shown()).toBe(13);
    expect(p.now()?.shown?.sounds).toBe(false);
    expect(p.blocked).toEqual([true]);
    expect(p.reports).toEqual([expect.objectContaining({ result: 'silent', reason: 'blocked' })]);
  });

  it('a sound the browser cut is reported as blocked', async () => {
    const p = player(all);
    p.speaker.cut = true;
    p.read(speaking([call(13)]));
    await run(5000);
    expect(p.reports).toEqual([expect.objectContaining({ result: 'silent', reason: 'blocked' })]);
  });

  it('follows quiet time, a mute and a screen that only shows', async () => {
    // 10:40 in the clinic.
    const quiet = { ...VOICE, periods: [{ from: '10:30', to: '11:00', volume: null }] };
    const muted = { ...VOICE, mutedUntil: '2026-12-02T07:55:00.000Z' };
    const show = { ...VOICE, speaks: false };
    for (const [voice, reason] of [
      [quiet, 'quiet'],
      [muted, 'muted'],
      [show, 'show_only'],
    ] as const) {
      const p = player(all);
      p.read(speaking([call(13)], voice));
      await run(100);
      expect(p.shown()).toBe(13);
      expect(p.speaker.played).toEqual([]);
      expect(p.reports).toEqual([expect.objectContaining({ result: 'silent', reason })]);
    }
  });

  it('plays at the volume of the hour', async () => {
    const p = player(all);
    p.read(
      speaking([call(13)], { ...VOICE, periods: [{ from: '10:00', to: '12:00', volume: 30 }] }),
    );
    await run(100);
    expect(p.speaker.played[0]?.volume).toBe(30);
  });
});

describe('the sound test', () => {
  it('says the chime and «الرقم واحد» after the call under way, in quiet time too', async () => {
    const p = player(all);
    const quiet = { ...VOICE, periods: [{ from: '10:30', to: '11:00', volume: null }] };
    p.read(speaking([], quiet));
    p.made.test();
    await run(100);
    expect(p.speaker.played[0]).toMatchObject({ keys: [CHIME_KEY, 'n.1'], volume: 80 });
    expect(p.now()?.shown).toMatchObject({ call: null, sounds: true });
    await run(5000);
    expect(p.now()?.shown).toBeNull();
    // It is a call of nobody: never reported.
    expect(p.reports).toEqual([]);
  });

  it('a test is heard on a screen that only shows, and never through a mute', async () => {
    const p = player(all);
    p.read(speaking([], { ...VOICE, speaks: false }));
    p.made.test();
    await run(6000);
    expect(p.speaker.played.map((x) => x.volume)).toEqual([80]);
    p.read(speaking([], { ...VOICE, mutedUntil: '2026-12-02T09:00:00.000Z' }));
    p.made.test();
    await run(6000);
    expect(p.speaker.played).toHaveLength(1);
  });
});
