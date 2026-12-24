// Slice A-10-04 (spec A-10 criteria 12, 16, 19, 34; edge cases "half the pack" and "the device clears
// its storage"): the pack on the device. Only the clips whose hash is not held are fetched, each
// checked before it is kept; another version waits until it is whole and nothing plays; a clip
// stopped leaves at once; a damaged one is fetched again; and the browser's own store keeps it all.
import 'fake-indexeddb/auto';
import type { PlayList } from '@shifa/contracts';
import { CHIME_KEY } from '@shifa/contracts/voice';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isPlayList } from '../src/waiting/tv/tv-model.ts';
import { VoicePack } from '../src/waiting/tv/voice/pack.ts';
import { DEVICE_SCOPE, openVoiceStore } from '../src/waiting/tv/voice/store.ts';
import { bytesOf, callId, fakeStore, hashOf, playList } from './a10-voice-support.ts';

const packs: VoicePack[] = [];
afterEach(() => {
  for (const p of packs.splice(0)) p.close();
});

/** A pack over a store holding `held`, and a server holding every key but `missing`. */
async function pack({
  held = [],
  list = null,
  keys = [],
  missing = [],
}: {
  held?: string[];
  list?: PlayList | null;
  keys?: string[];
  missing?: string[];
}) {
  const store = fakeStore(held, list);
  const server = new Map(keys.map((key) => [hashOf(key), bytesOf(key)]));
  for (const key of missing) server.delete(hashOf(key));
  const fetched: string[] = [];
  const made = new VoicePack({
    store: store.store,
    fetchClip: (hash) => {
      fetched.push(hash);
      return Promise.resolve(server.get(hash) ?? null);
    },
    onChange: () => undefined,
  });
  packs.push(made);
  await made.open();
  return { made, store, server, fetched };
}

const is = (made: VoicePack, version: string | null) =>
  vi.waitFor(() => {
    expect(made.state).toEqual({ version, percent: null });
  });

describe('the pack on the device', () => {
  it('fetches a whole pack, the chime first, and speaks from what came meanwhile', async () => {
    const keys = [CHIME_KEY, 'n.1', 'n.2', 'n.3'];
    const { made, server, fetched } = await pack({ keys, missing: ['n.3'] });
    await made.offer(playList(keys));
    await vi.waitFor(() => {
      expect(fetched).toHaveLength(4);
    });
    await vi.waitFor(() => {
      expect(made.state).toEqual({ version: null, percent: 75 });
    });
    expect(fetched[0]).toBe(hashOf(CHIME_KEY));
    // Half the pack: what is here is said, the rest is known to be missing.
    expect(made.has('n.1')).toBe(true);
    expect(made.has('n.3')).toBe(false);
    server.set(hashOf('n.3'), bytesOf('n.3'));
    await made.offer(playList(keys));
    await is(made, '2026.1');
    expect(fetched.slice(4)).toEqual([hashOf('n.3')]);
  });

  it('fetches only what changed, and keeps the old version until the new one is whole', async () => {
    const old = playList([CHIME_KEY, 'n.1', 'n.2']);
    const { made, fetched, store } = await pack({
      held: [CHIME_KEY, 'n.1', 'n.2'],
      list: old,
      keys: ['n.2 again'],
    });
    expect(made.state).toEqual({ version: '2026.1', percent: null });
    const list: PlayList = {
      packVersion: '2026.2',
      clips: { ...old.clips, 'n.2': { sha256: hashOf('n.2 again'), ms: 700 } },
    };
    made.setPlaying(true);
    await made.offer(list);
    await vi.waitFor(() => {
      expect(made.state).toEqual({ version: '2026.1', percent: 100 });
    });
    expect(fetched).toEqual([hashOf('n.2 again')]);
    // A call is playing: the version changes after it.
    expect(new TextDecoder().decode((await made.sound('n.2')) ?? undefined)).toBe('n.2');
    made.setPlaying(false);
    await is(made, '2026.2');
    expect(new TextDecoder().decode((await made.sound('n.2')) ?? undefined)).toBe('n.2 again');
    await vi.waitFor(() => {
      expect(store.clips.has(hashOf('n.2'))).toBe(false);
    });
  });

  it('a clip stopped in the version in use leaves at once', async () => {
    const { made } = await pack({
      held: [CHIME_KEY, 'n.1'],
      list: playList([CHIME_KEY, 'n.1']),
    });
    expect(made.has('n.1')).toBe(true);
    await made.offer(playList([CHIME_KEY]));
    expect(made.has('n.1')).toBe(false);
    expect(made.offers('n.1')).toBe(false);
  });

  it('a damaged clip is not given, and is fetched again', async () => {
    const { made, store, fetched } = await pack({
      held: ['n.1'],
      list: playList(['n.1']),
      keys: ['n.1'],
    });
    store.clips.set(hashOf('n.1'), bytesOf('spoilt'));
    expect(await made.sound('n.1')).toBeNull();
    await vi.waitFor(() => {
      expect(made.has('n.1')).toBe(true);
    });
    expect(fetched).toEqual([hashOf('n.1')]);
    expect(await made.sound('n.1')).not.toBeNull();
  });

  it('a list kept that is no play list is left out, whatever wrote it', async () => {
    const broken = { packVersion: '2026.1', clips: { 'n.1': null } } as unknown as PlayList;
    expect(isPlayList(broken)).toBe(false);
    const path = { packVersion: '2026.1', clips: { 'n.1': { sha256: '../../me', ms: 1 } } };
    expect(isPlayList(path)).toBe(false);
    expect(isPlayList(playList(['n.1']))).toBe(true);
    const { made } = await pack({ held: ['n.1'], list: broken });
    expect(made.state.version).toBeNull();
    expect(made.etag).toBeNull();
  });

  it('what is missing is asked for at once when the network is back', async () => {
    const { made, server } = await pack({});
    await made.offer(playList(['n.1']));
    await vi.waitFor(() => {
      expect(made.state.percent).toBe(0);
    });
    server.set(hashOf('n.1'), bytesOf('n.1'));
    await vi.waitFor(
      () => {
        made.retry();
        expect(made.has('n.1')).toBe(true);
      },
      { timeout: 2000 },
    );
  });

  it('bytes that are not the clip asked for are never kept', async () => {
    const { made, server, store } = await pack({ keys: ['n.1'] });
    server.set(hashOf('n.1'), bytesOf('something else'));
    await made.offer(playList(['n.1']));
    await vi.waitFor(() => {
      expect(made.state.percent).toBe(0);
    });
    expect(store.clips.size).toBe(0);
  });
});

describe('the browser’s store', () => {
  it('keeps clips, lists and results over a reload, each result once', async () => {
    const first = await openVoiceStore();
    await first.putClip('a', bytesOf('n.1'));
    await first.setPack('current', { list: playList(['n.1']), etag: '"1"' });
    const report = {
      callId: callId(1),
      result: 'voice',
      reason: null,
      at: '2026-12-02T07:40:00.000Z',
    } as const;
    await first.addReport(DEVICE_SCOPE, report);
    await first.addReport(DEVICE_SCOPE, { ...report, result: 'chime' });
    await first.addReport('another branch', { ...report, callId: callId(2) });

    const again = await openVoiceStore();
    expect([...(await again.held())]).toEqual(['a']);
    expect((await again.pack('current'))?.etag).toBe('"1"');
    expect(await again.reports(DEVICE_SCOPE)).toEqual([report]);
    await again.dropReports(DEVICE_SCOPE, [callId(1)]);
    expect(await again.reports(DEVICE_SCOPE)).toEqual([]);
    expect(await again.reports('another branch')).toHaveLength(1);
  });
});
