// Slice A-05-13 part 1 (spec A-05 criteria 22, 23; contract row "Sync"): the outbox keeps the
// commands made offline in order and uploads them to `POST /offline/commands` in chunks of 50, one
// upload at a time across the device's tabs (a Web Lock). Each result is stored with its command
// and the command leaves the outbox in one transaction; a network error, a cut response or a 5xx
// retries the same ids; a 401 stops and keeps everything until sign-in; 403 `device_mismatch`
// stops and asks for the device again. An online write that gets no answer is queued with the
// same command id; while the outbox is not empty, writes queue behind it.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retryDelay, sendOrQueue, upload } from '../src/offline/outbox.ts';
import {
  deleteStore,
  enqueue,
  type OfflineDb,
  openStore,
  outboxCount,
  pendingCommands,
  resultsOf,
} from '../src/offline/store.ts';
import type { QueueResult } from '../src/queue/data.ts';
import { E_BOOKED, E_FIRST, Q_SAMER } from './a05-board-support.ts';
import {
  applied,
  clientOn,
  commandOf,
  DEVICE,
  type FetchBench,
  fetchBench,
  KEY,
  ok,
  refusal,
} from './a05o-support.ts';

const COMMANDS = '/api/offline/commands';
const LOCK = 'shifa-outbox:test';

interface Sent {
  deviceId: string;
  commands: { commandId: string; deviceTime: string; type: string }[];
}

let db: OfflineDb;
let bench: FetchBench;

beforeEach(async () => {
  db = await openStore(KEY);
  bench = fetchBench();
  bench.answers[COMMANDS] = async (request) => {
    const body = (await request.json()) as Sent;
    return ok({
      serverTime: new Date().toISOString(),
      results: body.commands.map((c) => applied(c.commandId)),
    });
  };
});

afterEach(async () => {
  db.close();
  await deleteStore(KEY);
  vi.unstubAllGlobals();
});

const api = () => clientOn(bench);
const sent = () => bench.requests.filter((r) => r.path === COMMANDS).map((r) => r.body as Sent);
const options = { deviceId: DEVICE, lockName: LOCK };

async function fill(n: number) {
  const made = [];
  for (let i = 0; i < n; i += 1) {
    const c = commandOf('recall', { queueId: Q_SAMER });
    made.push(c);
    await enqueue(db, c, { number: null });
  }
  return made;
}

describe('the upload', () => {
  it('sends chunks of 50 in the order made, the device named, and empties the outbox', async () => {
    const made = await fill(120);
    expect(await upload(api(), db, options)).toEqual({ kind: 'done', sent: 120 });
    const chunks = sent();
    expect(chunks.map((c) => c.commands.length)).toEqual([50, 50, 20]);
    expect(chunks.every((c) => c.deviceId === DEVICE)).toBe(true);
    expect(chunks.flatMap((c) => c.commands.map((x) => x.commandId))).toEqual(
      made.map((c) => c.commandId),
    );
    expect(await outboxCount(db)).toBe(0);
    const results = await resultsOf(db);
    expect(results).toHaveLength(120);
    expect(results[0]?.command.commandId).toBe(made[0]?.commandId);
    expect(results[0]?.result.outcome).toBe('applied');
  });

  it('says what this device’s clock shows as it sends (audit SCH-02)', async () => {
    await fill(1);
    const before = Date.now();
    await upload(api(), db, options);
    const sentAt = Date.parse((sent()[0] as Sent & { sentAt: string }).sentAt);
    expect(sentAt).toBeGreaterThanOrEqual(before);
    expect(sentAt).toBeLessThanOrEqual(Date.now());
  });

  it('reports its progress, «3 من 7»', async () => {
    await fill(7);
    const progress: [number, number][] = [];
    await upload(api(), db, {
      ...options,
      onProgress: (done, total) => progress.push([done, total]),
    });
    expect(progress.at(-1)).toEqual([7, 7]);
    expect(progress[0]).toEqual([0, 7]);
  });

  it('retries the same ids and device times after a network error', async () => {
    const made = await fill(3);
    const answer = bench.answers[COMMANDS];
    bench.answers[COMMANDS] = () => Promise.reject(new TypeError('Failed to fetch'));
    expect(await upload(api(), db, options)).toEqual({ kind: 'retry' });
    expect(await outboxCount(db)).toBe(3);
    bench.answers[COMMANDS] = answer ?? never();
    expect((await upload(api(), db, options)).kind).toBe('done');
    const [first, second] = sent();
    expect(second?.commands).toEqual(first?.commands);
    expect(second?.commands.map((c) => c.commandId)).toEqual(made.map((c) => c.commandId));
  });

  it('retries the same ids after a response cut mid-upload (the server answers replayed)', async () => {
    const made = await fill(2);
    let cut = true;
    bench.answers[COMMANDS] = async (request) => {
      const body = (await request.json()) as Sent;
      if (cut) {
        cut = false;
        throw new TypeError('network error');
      }
      return ok({
        serverTime: new Date().toISOString(),
        results: body.commands.map((c) => applied(c.commandId, { outcome: 'replayed' })),
      });
    };
    expect((await upload(api(), db, options)).kind).toBe('retry');
    expect((await upload(api(), db, options)).kind).toBe('done');
    const results = await resultsOf(db);
    expect(results.map((r) => r.result.outcome)).toEqual(['replayed', 'replayed']);
    expect(results.map((r) => r.command.commandId)).toEqual(made.map((c) => c.commandId));
  });

  it('retries after a server error (5xx)', async () => {
    await fill(1);
    bench.answers[COMMANDS] = () => refusal(503, 'unavailable');
    expect(await upload(api(), db, options)).toEqual({ kind: 'retry' });
    expect(await outboxCount(db)).toBe(1);
  });

  it('waits while the device is with a patient (423, B-02-09)', async () => {
    await fill(2);
    bench.answers[COMMANDS] = () => refusal(423, 'with_patient');
    expect(await upload(api(), db, options)).toEqual({ kind: 'retry' });
    expect(await outboxCount(db)).toBe(2);
    expect(await resultsOf(db)).toHaveLength(0);
  });

  it('backs off from 2 s to 60 s', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([
      2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000,
    ]);
  });

  it('stops on 401 and keeps every command until sign-in', async () => {
    await fill(4);
    bench.answers[COMMANDS] = () => refusal(401, 'session_expired');
    expect(await upload(api(), db, options)).toEqual({ kind: 'expired' });
    expect(await outboxCount(db)).toBe(4);
    expect(await resultsOf(db)).toHaveLength(0);
  });

  it('stops on 403 device_mismatch and keeps the commands', async () => {
    await fill(2);
    bench.answers[COMMANDS] = () => refusal(403, 'device_mismatch');
    expect(await upload(api(), db, options)).toEqual({ kind: 'deviceMismatch' });
    expect(await outboxCount(db)).toBe(2);
  });

  it('keeps a command the answer does not name in the outbox', async () => {
    const made = await fill(2);
    bench.answers[COMMANDS] = () =>
      ok({ serverTime: new Date().toISOString(), results: [applied(made[0]?.commandId ?? '')] });
    await upload(api(), db, options);
    expect((await pendingCommands(db)).map((e) => e.command.commandId)).toEqual([
      made[1]?.commandId,
    ]);
    expect((await resultsOf(db)).map((r) => r.command.commandId)).toEqual([made[0]?.commandId]);
  });

  it('runs once across two tabs of the device (a Web Lock)', async () => {
    const held = new Set<string>();
    vi.stubGlobal('navigator', {
      userAgent: navigator.userAgent,
      locks: {
        request: async (
          name: string,
          opts: { ifAvailable?: boolean },
          run: (lock: object | null) => Promise<unknown>,
        ) => {
          if (held.has(name) && opts.ifAvailable) return run(null);
          held.add(name);
          try {
            return await run({ name });
          } finally {
            held.delete(name);
          }
        },
      },
    });
    await fill(3);
    const other = await openStore(KEY);
    const answers = await Promise.all([upload(api(), db, options), upload(api(), other, options)]);
    other.close();
    expect(answers.map((a) => a.kind).sort()).toEqual(['busy', 'done']);
    expect(sent()).toHaveLength(1);
  });
});

describe('a write made while the outbox is in use', () => {
  const envelopeOf = (c: { commandId: string; deviceTime: string }) => c;

  it('is queued with the same command id and time when the online write gets no answer', async () => {
    const tried: { env?: { commandId: string; deviceTime: string } } = {};
    const lost = vi.fn();
    const answer = await sendOrQueue(
      { db, queueing: () => false, lost },
      (env) => {
        tried.env = envelopeOf(env);
        return Promise.resolve<QueueResult<unknown>>({ kind: 'noAnswer', network: true });
      },
      { type: 'arrive', payload: { appointmentId: E_BOOKED } },
      { number: null },
    );
    expect(answer.kind).toBe('queued');
    expect(lost).toHaveBeenCalledOnce();
    const [queued] = await pendingCommands(db);
    expect(queued?.command).toMatchObject({ type: 'arrive', ...(tried.env ?? never()) });
  });

  it('is not queued after a server error (5xx): it is not offline', async () => {
    const answer = await sendOrQueue(
      { db, queueing: () => false, lost: vi.fn() },
      () => Promise.resolve<QueueResult<unknown>>({ kind: 'noAnswer', network: false }),
      { type: 'arrive', payload: { appointmentId: E_BOOKED } },
      { number: null },
    );
    expect(answer.kind).toBe('noAnswer');
    expect(await outboxCount(db)).toBe(0);
  });

  it('queues behind the outbox without trying online while it is not empty', async () => {
    const online = vi.fn();
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
    const answer = await sendOrQueue(
      { db, queueing: () => true, lost: vi.fn() },
      online,
      { type: 'no_show', payload: { appointmentId: E_FIRST } },
      { number: null },
    );
    expect(answer.kind).toBe('queued');
    expect(online).not.toHaveBeenCalled();
    expect((await pendingCommands(db)).map((e) => e.command.type)).toEqual(['arrive', 'no_show']);
  });
});

function never(): never {
  throw new Error('fixture');
}
