// The bench of offline reception (slice A-05-13): «الدور اليوم» of a05-board-bench.tsx for a
// receptionist with `queue.offline` and a device kept on the browser, the offline routes answered
// (snapshot, changes, the upload), and a switch that cuts the network: every request then fails
// with no answer, as when the internet drops. The clock is the fixture's (10:40 in Damascus).
import { vi } from 'vitest';
import { type BoardBench, boardApi } from './a05-board-bench.tsx';
import { a05Session, NOW } from './a05-board-support.ts';
import { applied, changes, snapshot } from './a05o-support.ts';
import { flush } from './render.tsx';
import { json } from './support.ts';

export interface OfflineBench extends BoardBench {
  net: { cut: boolean };
  /** The bodies of the writes that never reached the server (cut), by path. */
  lost: Record<string, unknown[]>;
}

export function offlineApi(): OfflineBench {
  const board = boardApi('reception');
  const session = a05Session('reception');
  board.api.session = { ...session, permissions: [...session.permissions, 'queue.offline'] };
  board.api.answers['/api/offline/snapshot'] = () => json(200, snapshot());
  board.api.answers['/api/offline/changes'] = () => json(200, changes([]));
  board.api.answers['/api/offline/commands'] = (body) => {
    const sent = body as { commands: { commandId: string }[] };
    return json(200, {
      serverTime: NOW,
      results: sent.commands.map((c) => applied(c.commandId)),
    });
  };
  const bench: OfflineBench = { ...board, net: { cut: false }, lost: {} };
  const real = board.api.fetch;
  board.api.fetch = async (request) => {
    if (!bench.net.cut) return real(request);
    const path = new URL(request.url).pathname;
    const text = request.method === 'GET' ? '' : await request.clone().text();
    if (text) (bench.lost[path] ??= []).push(JSON.parse(text) as unknown);
    throw new TypeError('Failed to fetch');
  };
  return bench;
}

/** The fixture's day and time (10:40 in Damascus), timers left real. */
export function atFixtureTime(): void {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
}

/** Waits (in small flushes) until `ready` holds, up to about 3 s. */
export async function until(ready: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    if (ready()) return;
    await flush(50);
  }
  throw new Error(`waited for ${what}`);
}

export const banner = () => document.querySelector<HTMLElement>('[data-testid="offline-banner"]');
