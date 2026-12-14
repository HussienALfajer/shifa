// The link lost after a pull answered, while the store is read again (`refresh()` in `runSync`):
// the banner says offline, never «تمت المزامنة». Root cause of the `verify:e2e` flake in
// `clinic-web-a05-after-sync.spec.ts` (2) (A-06-10 backlog, 2026-12-14): the journey cuts the
// network as soon as the board's pull answers; `goOffline()` set `offline` during the read, and the
// sync's last step turned that `offline` into `synced` because the pull before the cut succeeded.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Store from '../src/offline/store.ts';
import { deleteStore } from '../src/offline/store.ts';
import { closeBoard, openBoard } from './a05-board-bench.tsx';
import { atFixtureTime, banner, offlineApi, until } from './a05o-bench.tsx';
import { KEY } from './a05o-support.ts';
import { flush } from './render.tsx';

/** When armed, the next read of the stored day first loses the link (the e2e journey's `cut()`). */
const loss = vi.hoisted(() => ({
  armed: false,
  cut: (): undefined => undefined,
}));

vi.mock('../src/offline/store.ts', async (actual) => {
  const real = await actual<typeof Store>();
  return {
    ...real,
    readStored: (...args: Parameters<typeof Store.readStored>) => {
      if (loss.armed) {
        loss.armed = false;
        loss.cut();
      }
      return real.readStored(...args);
    },
  };
});

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  loss.armed = false;
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
});

describe('a link lost while the store is read after a pull', () => {
  it('leaves the banner offline, not synced', async () => {
    const bench = offlineApi();
    const snapshot = bench.api.answers['/api/offline/snapshot'];
    const changes = bench.api.answers['/api/offline/changes'];
    loss.cut = () => {
      bench.net.cut = true;
      window.dispatchEvent(new Event('offline'));
      return undefined;
    };
    // The pull's answer arms the loss: it lands after `pull()` returned, inside `refresh()`.
    bench.api.answers['/api/offline/snapshot'] = (...args) => {
      loss.armed = true;
      return must(snapshot)(...args);
    };
    bench.api.answers['/api/offline/changes'] = (...args) => {
      loss.armed = true;
      return must(changes)(...args);
    };
    await openBoard(bench);
    await until(() => bench.net.cut, 'the link lost after the pull');
    await flush(150);
    expect(banner()?.getAttribute('data-state')).toBe('offline');
  });
});

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('no answer');
  return value;
}
