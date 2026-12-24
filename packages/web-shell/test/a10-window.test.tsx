// Slice A-10-04 (spec A-10 criteria 13, 19, 21, 31): the reception's second window speaks. The
// reception gives it the calls of the last minute, those taken back too, and what it may play; the
// window says what it did, and keeps that until the reception says the server took it. A call made
// without internet carries this device's clock, moved to the server's; offline the window speaks
// whatever its switch says. Real timers: BroadcastChannel delivers between instances.
import type { QueueCard, QueueToday } from '@shifa/contracts';
import { CHIME_KEY, LOOK_KEY } from '@shifa/contracts/voice';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WindowReport } from '../src/waiting/local-channel.ts';
import {
  CallMemory,
  type HostVoice,
  LocalScreenHost,
  postLocalScreenTest,
  screenFromToday,
} from '../src/waiting/local-screen.tsx';
import { PublicFrame } from '../src/waiting/public-frame.tsx';
import { TvApp } from '../src/waiting/tv/tv-app.tsx';
import {
  BRANCH,
  card,
  fakeFetch,
  type Mounted,
  mount,
  NOW,
  settle,
  text,
  today,
} from './a05t-support.tsx';
import { callId, FakeSpeaker, fakeStore, playList, START, VOICE } from './a10-voice-support.ts';

const PLACE = { clinicName: 'مجمع النجار الطبي', branchName: 'فرع الشهباء' };
const KEYS = [CHIME_KEY, LOOK_KEY, 'd.clinic.3', 'n.1', 'n.13', 'n.14'];

const at = (seconds: number) => new Date(START + seconds * 1000).toISOString();

/** The doctor's card after call `n` (its id), `version` of the queue. */
function called(n: number, when: string, version: number, over: Partial<QueueCard> = {}) {
  const made = card({ now: n, lastCall: { number: n, at: when } });
  return {
    ...made,
    version,
    lastCall: made.lastCall && { ...made.lastCall, callId: callId(n), phraseKey: 'd.clinic.3' },
    ...over,
  };
}
const day = (cards: QueueCard[], now = NOW): QueueToday => ({ ...today(cards), now });
const brief = (calls: ReturnType<typeof screenFromToday>['lastCalls']) =>
  calls.map((c) => [c.ticketNumber, c.undone]);

describe('the calls of the last minute, from the reception’s day', () => {
  const read = (memory: CallMemory, cards: QueueCard[], now: string, over = {}) =>
    screenFromToday(day(cards, now), PLACE, Date.now(), { memory, ...over }).lastCalls;

  it('keeps a call pressed over by the next one', () => {
    const memory = new CallMemory();
    read(memory, [called(13, at(0), 7)], at(0));
    expect(brief(read(memory, [called(14, at(2), 8)], at(2)))).toEqual([
      [14, false],
      [13, false],
    ]);
    // A minute later only the doctor's last call is left.
    expect(brief(read(memory, [called(14, at(2), 8)], at(70)))).toEqual([[14, false]]);
  });

  it('says a call was taken back when the doctor’s last call is an older one', () => {
    const memory = new CallMemory();
    read(memory, [called(12, at(-90), 7)], at(0));
    read(memory, [called(13, at(0), 8)], at(0));
    expect(brief(read(memory, [called(12, at(-90), 9)], at(3)))).toEqual([
      [13, true],
      [12, false],
    ]);
  });

  it('does not take a day read before the outbox was sent for an undo', () => {
    const memory = new CallMemory();
    read(memory, [called(13, at(0), 7)], at(0));
    expect(brief(read(memory, [called(12, at(-90), 7)], at(3)))).toEqual([
      [13, false],
      [12, false],
    ]);
  });

  it('marks a recall, and a call the window answered for', () => {
    const [recalled] = read(
      new CallMemory(),
      [
        called(13, at(0), 7, {
          inRoom: {
            ...(card({ now: 13 }).inRoom as object),
            recallCount: 1,
          } as QueueCard['inRoom'],
        }),
      ],
      at(0),
    );
    expect(recalled).toMatchObject({ recall: true, reported: false, phraseKey: 'd.clinic.3' });
    const base = called(13, at(0), 7);
    const answered = {
      ...base,
      lastCall: base.lastCall && {
        ...base.lastCall,
        confirm: {
          state: 'heard' as const,
          results: [
            { screenId: null, screenName: null, result: 'voice' as const, reason: null, at: at(3) },
          ],
          confirmBy: at(15),
          cause: null,
        },
      },
    };
    expect(read(new CallMemory(), [answered], at(4))[0]?.reported).toBe(true);
  });

  it('moves an unsent call to the server’s clock, and lets the window speak offline', () => {
    // This device's clock is five minutes behind the server's.
    const receivedAt = Date.now();
    const device = new Date(receivedAt).toISOString();
    const server = new Date(receivedAt + 300_000).toISOString();
    const quietDay = {
      ...day([called(13, device, 7)], server),
      voice: { window: { ...VOICE, speaks: false } } as QueueToday['voice'],
    };
    const online = screenFromToday(quietDay, PLACE, receivedAt);
    expect(online.voice?.speaks).toBe(false);
    const screen = screenFromToday(quietDay, PLACE, receivedAt, {
      unsent: new Set([callId(13)]),
      offline: true,
    });
    expect(screen.lastCalls[0]?.at).toBe(server);
    expect(screen.voice?.speaks).toBe(true);
  });
});

describe('the window that speaks', () => {
  const pages: Mounted[] = [];
  afterEach(async () => {
    for (const p of pages.splice(0)) await p.unmount();
    vi.unstubAllGlobals();
  });
  const until = (check: () => void) =>
    vi.waitFor(
      async () => {
        await settle();
        check();
      },
      { timeout: 8000, interval: 30 },
    );

  async function open(voice: Partial<HostVoice> = {}) {
    const api = fakeFetch({});
    const speaker = new FakeSpeaker();
    const store = fakeStore(KEYS, playList(KEYS));
    const reports: WindowReport[] = [];
    const host: HostVoice = {
      clips: playList(KEYS),
      ready: true,
      onReport: (report) => {
        reports.push(report);
        return Promise.resolve(report.results.map((r) => r.callId));
      },
      ...voice,
    };
    const speaks = (cards: QueueCard[], offline = false) =>
      screenFromToday(
        {
          ...day(cards, new Date().toISOString()),
          voice: { window: { ...VOICE, speaks: false } } as QueueToday['voice'],
        },
        PLACE,
        Date.now(),
        { offline },
      );
    const container = await mount(
      <PublicFrame theme="dark">
        <TvApp
          tier={{ kind: 'local', branchId: BRANCH }}
          voiceParts={{ speaker: () => speaker, store: () => Promise.resolve(store.store) }}
        />
      </PublicFrame>,
    );
    pages.push(container);
    const show = async (cards: QueueCard[], offline = false) => {
      const next = await mount(
        <LocalScreenHost branchId={BRANCH} screen={speaks(cards, offline)} voice={host} />,
      );
      pages.push(next);
      return next;
    };
    return { api, speaker, store, reports, show, root: container.container };
  }
  const now = () => new Date().toISOString();

  it('set to show only: silent online, speaks offline, and stops when the internet is back', async () => {
    const w = await open();
    await w.show([called(13, now(), 1)]);
    await until(() => {
      expect(w.reports.flatMap((r) => r.results)).toEqual([
        expect.objectContaining({ callId: callId(13), result: 'silent', reason: 'show_only' }),
      ]);
    });
    expect(w.speaker.played).toEqual([]);

    await w.show([called(14, now(), 2)], true);
    await until(() => {
      expect(w.speaker.played.map((p) => p.keys)).toEqual([[CHIME_KEY, 'n.14', 'd.clinic.3']]);
    });
    await until(() => {
      expect(w.reports.flatMap((r) => r.results).at(-1)).toMatchObject({
        callId: callId(14),
        result: 'voice',
      });
      expect(w.store.reports.size).toBe(0);
    });

    await w.show([called(1, now(), 3)]);
    await until(() => {
      expect(w.reports.flatMap((r) => r.results).at(-1)).toMatchObject({ reason: 'show_only' });
    });
    expect(w.speaker.played).toHaveLength(1);
    // Every clip came from this browser: the window asked the network for nothing.
    expect(w.api.calls).toEqual([]);
  }, 20_000);

  it('keeps its results until the server can take them', async () => {
    const taken: string[] = [];
    let ready = false;
    const w = await open({
      ready: false,
      onReport: (report) => {
        if (!ready) return Promise.resolve([]);
        const ids = report.results.map((r) => r.callId);
        taken.push(...ids);
        return Promise.resolve(ids);
      },
    });
    const host = await w.show([called(13, now(), 1)], true);
    await until(() => {
      expect(w.store.reports.size).toBe(1);
    });
    ready = true;
    await host.unmount();
    pages.splice(pages.indexOf(host), 1);
    // The board says it is ready: the window is asked again.
    pages.push(
      await mount(
        <LocalScreenHost
          branchId={BRANCH}
          screen={null}
          voice={{
            clips: null,
            ready: true,
            onReport: (report) => {
              const ids = report.results.map((r) => r.callId);
              taken.push(...ids);
              return Promise.resolve(ids);
            },
          }}
        />,
      ),
    );
    await until(() => {
      expect(taken).toEqual([callId(13)]);
      expect(w.store.reports.size).toBe(0);
    });
  }, 20_000);

  it('only showing, it asks for the press at once: the first call offline would be lost', async () => {
    const w = await open();
    w.speaker.allowed = false;
    await w.show([called(12, at(-600), 1)]);
    const bar = () => w.root.querySelector<HTMLElement>('[data-slot="tv-tap"]');
    await until(() => {
      expect(bar()).not.toBeNull();
    });
    expect(w.reports.at(-1)?.sound.state).toBe('show_only');
    bar()?.click();
    await until(() => {
      expect(bar()).toBeNull();
    });
    await w.show([called(14, now(), 2)], true);
    await until(() => {
      expect(w.speaker.played.at(-1)?.keys).toContain('n.14');
    });
  }, 20_000);

  it.each([false, true])(
    'sounds a test the reception asks for (offline: %s)',
    async (offline) => {
      const w = await open();
      await w.show([called(12, at(-600), 1)], offline);
      await until(() => {
        expect(text(w.root)).toContain('العيادة 3');
        expect(w.reports.length).toBeGreaterThan(0);
      });
      postLocalScreenTest(BRANCH, true);
      await until(() => {
        expect(w.speaker.played[0]?.keys).toEqual([CHIME_KEY, 'n.1']);
      });
    },
    20_000,
  );
});
