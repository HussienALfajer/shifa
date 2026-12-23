// A request the server never answers ends on its own, and an outage (502, 503, 504) counts as no
// answer, so a reception device turns offline instead of waiting (OD-242).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShellClient } from '../src/client.ts';
import {
  ANSWER_MS,
  CHUNK_MS,
  DeadlineError,
  FILE_MS,
  jittered,
  UPLOAD_MS,
  WHOLE_MS,
  withDeadline,
} from '../src/deadline.ts';
import { queueResult } from '../src/queue/data.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** A server that never answers; the signal it was given is kept. */
function hanging() {
  const seen: { signal?: AbortSignal | null | undefined } = {};
  const shell = createShellClient({
    baseUrl: 'http://shell.test/api',
    fetch: (_request, init) => {
      seen.signal = init?.signal;
      return new Promise<Response>(() => undefined);
    },
  });
  return { shell, seen };
}

describe('a request that hangs', () => {
  it('fails after its limit as a lost network, and is aborted', async () => {
    const { shell, seen } = hanging();
    const settled = vi.fn();
    const result = queueResult(() => shell.api.GET('/auth/session')).then((r) => {
      settled();
      return r;
    });
    await vi.advanceTimersByTimeAsync(ANSWER_MS - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ kind: 'noAnswer', network: true });
    expect(seen.signal?.aborted).toBe(true);
  });

  it('gives an outbox chunk longer', async () => {
    const { shell } = hanging();
    const failed = vi.fn();
    void shell.api
      .POST('/offline/commands', { body: { deviceId: 'd', commands: [] } })
      .catch(failed);
    await vi.advanceTimersByTimeAsync(ANSWER_MS);
    expect(failed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(UPLOAD_MS - ANSWER_MS);
    expect(failed).toHaveBeenCalledOnce();
  });

  it('gives a file’s chunk the time a weak line takes, and a file coming down the longest', async () => {
    const { shell, seen } = hanging();
    const failed = vi.fn();
    void shell.api
      .PUT('/files/uploads/{uploadId}/chunks/{offset}', {
        params: { path: { uploadId: 'u', offset: 0 } },
        body: '',
      })
      .catch(failed);
    await vi.advanceTimersByTimeAsync(CHUNK_MS - 1);
    expect(failed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(failed).toHaveBeenCalledOnce();
    const slow = createShellClient({
      baseUrl: 'http://shell.test/api',
      fetch: (_request, init) => {
        seen.signal = init?.signal;
        return Promise.resolve(new Response('{}'));
      },
    });
    await slow.api.GET('/files/content/{token}', {
      params: { path: { token: 't' } },
      parseAs: 'stream',
    });
    await vi.advanceTimersByTimeAsync(FILE_MS - 1);
    expect(seen.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.signal?.aborted).toBe(true);
  });

  it('aborts a body still arriving after the longest wait, not before', async () => {
    let signal: AbortSignal | undefined;
    await withDeadline((given) => {
      signal = given;
      return Promise.resolve(new Response('{}'));
    });
    await vi.advanceTimersByTimeAsync(WHOLE_MS - 1);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal?.reason).toBeInstanceOf(DeadlineError);
  });

  it('keeps the caller’s own signal working', async () => {
    const outer = new AbortController();
    let signal: AbortSignal | undefined;
    void withDeadline(
      (given) => {
        signal = given;
        return new Promise<Response>(() => undefined);
      },
      ANSWER_MS,
      outer.signal,
    ).catch(() => undefined);
    outer.abort();
    expect(signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(ANSWER_MS);
  });
});

describe('a write’s answer', () => {
  const answered = (status: number) =>
    queueResult(() =>
      Promise.resolve({
        error: { error: { code: 'service_unavailable', message: 'x' } },
        response: new Response(null, { status }),
      }),
    );

  it.each([502, 503, 504])('%i is an outage: offline', async (status) => {
    expect(await answered(status)).toEqual({ kind: 'noAnswer', network: true });
  });

  it('500 stays a server error, not offline', async () => {
    expect(await answered(500)).toEqual({ kind: 'noAnswer', network: false });
  });
});

describe('jittered', () => {
  it('waits between half the delay and all of it', () => {
    expect(jittered(2_000, () => 0)).toBe(1_000);
    expect(jittered(2_000, () => 0.5)).toBe(1_500);
    expect(jittered(2_000, () => 1)).toBe(2_000);
  });
});
