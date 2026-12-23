// When the queue of files must neither lose nor misplace one (slice A-07-14; spec A-07 criteria 23, 58):
// another session in the same browser, a server that is away, an attach whose answer was lost, a
// visit that has passed, two tabs. What it does otherwise is in a07-upload.test.ts.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHUNK, fileServer, meta, PATIENT } from './a07-files-support.ts';
import { bytes, closeQueues, cut, owner, queueOf } from './a07-queue-support.ts';
import { errorAnswer } from './support.ts';

afterEach(() => {
  closeQueues();
  vi.unstubAllGlobals();
});

describe('the queue of a member', () => {
  it('sends nothing under another session, and believes none of its refusals', async () => {
    const server = fileServer();
    const who = owner();
    const queue = await queueOf(server, who);
    // Another member signs in, in another tab, while the file is on its way: nothing is found.
    let swapped = false;
    server.before = (call) => {
      if (call.includes(`/chunks/${String(CHUNK)}`) && !swapped) {
        swapped = true;
        server.who = { ...who, userId: 'someone-else' };
      }
      return server.who?.userId === who.userId ? undefined : errorAnswer(404, 'not_found');
    };
    await queue.add([{ meta: meta(), bytes: bytes(2 * CHUNK) }]);
    await vi.waitFor(() => {
      expect(queue.view().files[0]).toMatchObject({ state: 'paused', offset: CHUNK });
    });
    const from = server.calls.length;
    queue.wake();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(server.calls).toHaveLength(from);
    expect(server.attached).toEqual([]);

    server.who = who;
    queue.wake();
    await vi.waitFor(() => {
      expect(server.attached).toHaveLength(1);
    });
    expect(server.calls.filter((c) => c === 'POST /files/uploads')).toHaveLength(1);
    expect(server.calls.filter((c) => c.endsWith('/chunks/0'))).toHaveLength(1);
  });

  it('attaches nothing after the clinic was switched', async () => {
    const server = fileServer();
    const who = owner();
    const queue = await queueOf(server, who);
    server.before = (call) => {
      if (!call.endsWith('/attachments')) return undefined;
      if (server.who === who) server.who = { ...who, tenantId: 'another-clinic' };
      return errorAnswer(404, 'patient_not_found');
    };
    await queue.add([{ meta: meta(), bytes: bytes() }]);
    await vi.waitFor(() => {
      expect(queue.view().files[0]).toMatchObject({ state: 'paused' });
    });
    expect(queue.view().files[0]?.file.failed).toBeNull();
  });

  it('never gives a file up while the server is away', async () => {
    const server = fileServer();
    const queue = await queueOf(server, owner());
    let asked = 0;
    server.before = () => {
      asked += 1;
      return errorAnswer(503, 'service_unavailable');
    };
    await queue.add([{ meta: meta(), bytes: bytes() }]);
    for (let n = 1; n <= 8; n += 1) {
      await vi.waitFor(() => {
        expect(asked).toBeGreaterThanOrEqual(n);
      });
      queue.wake();
    }
    expect(queue.view().files[0]?.file.failed).toBeNull();
    server.before = () => undefined;
    queue.wake();
    await vi.waitFor(() => {
      expect(server.attached).toHaveLength(1);
    });
  });
});

describe('an attach whose answer was lost', () => {
  it('counts once: the next try finds its command taken', async () => {
    const server = fileServer();
    const queue = await queueOf(server, owner());
    const finished = vi.fn();
    queue.onFinished(finished);
    let asked = 0;
    server.before = (call) => {
      if (!call.endsWith('/attachments')) return undefined;
      asked += 1;
      return asked === 1 ? cut() : errorAnswer(409, 'command_id_taken');
    };
    await queue.add([{ meta: meta(), bytes: bytes() }]);
    await vi.waitFor(() => {
      expect(asked).toBe(1);
    });
    queue.wake();
    await vi.waitFor(() => {
      expect(finished).toHaveBeenCalledOnce();
    });
  });

  it('is told when the file is removed before the next try, and the chart read again', async () => {
    const server = fileServer();
    const queue = await queueOf(server, owner());
    const doubted = vi.fn();
    const attached = vi.fn();
    queue.onDoubted(doubted);
    queue.onAttached(attached);
    server.before = (call) => (call.endsWith('/attachments') ? cut() : undefined);
    await queue.add([{ meta: meta(), bytes: bytes() }]);
    await vi.waitFor(() => {
      expect(queue.view().files[0]).toMatchObject({ state: 'paused' });
    });
    await queue.remove(queue.view().files[0]?.file.id ?? '');
    expect(doubted).toHaveBeenCalledOnce();
    expect(attached).toHaveBeenCalledWith(PATIENT.id);
  });
});

describe('a file that waited', () => {
  it('joins the chart alone when «the visit now» has long passed', async () => {
    const server = fileServer();
    const online = { on: false };
    const clock = { at: Date.now() };
    const queue = await queueOf(server, owner(), online, () => clock.at);
    await queue.add([{ meta: meta({ visit: { kind: 'now' } }), bytes: bytes() }]);
    clock.at += 16 * 60_000;
    online.on = true;
    queue.wake();
    await vi.waitFor(() => {
      expect(server.attached).toHaveLength(1);
    });
    expect(server.attached[0]?.body.visitId).toBeNull();
  });
});

describe('two tabs', () => {
  it('are one queue: one sends; the other sees it, removes from it and says it is done', async () => {
    const held: (() => void)[] = [];
    let busy = false;
    // As Web Locks do: the second waits until the first lets go.
    const request = async (_: string, __: unknown, run: () => Promise<void>) => {
      if (busy) await new Promise<void>((resolve) => held.push(resolve));
      busy = true;
      await run();
      busy = false;
      held.shift()?.();
    };
    vi.stubGlobal('navigator', { onLine: true, locks: { request } });
    const server = fileServer();
    const who = owner();
    const first = await queueOf(server, who);
    const second = await queueOf(server, who);
    const finished = vi.fn();
    second.onFinished(finished);
    await second.add([
      { meta: meta(), bytes: bytes() },
      { meta: meta(), bytes: bytes() },
    ]);
    await vi.waitFor(() => {
      expect(finished).toHaveBeenCalledOnce();
    });
    expect(finished.mock.calls[0]?.[0]).toMatchObject({ count: 2 });
    expect(server.attached).toHaveLength(2);

    server.before = (call) => (call.includes(`/chunks/${String(CHUNK)}`) ? cut() : undefined);
    await second.add([{ meta: meta(), bytes: bytes(2 * CHUNK) }]);
    await vi.waitFor(() => {
      expect(second.view().files[0]?.offset).toBe(CHUNK);
    });
    await second.remove(second.view().files[0]?.file.id ?? '');
    await vi.waitFor(() => {
      expect(first.view().files).toEqual([]);
    });
    expect(server.attached).toHaveLength(2);
  });
});
