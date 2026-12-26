'use client';
// A question from the patient's browser to the API, through this site (slice A-11a-05): what came
// back, what was refused and why, or that no answer arrived. The server's clock comes with each
// answer, because a phone's own may be minutes off and a hold lasts five.
import type { ErrorEnvelope } from '@shifa/contracts';

export type Refusal = ErrorEnvelope['error'];
export type Answer<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'refused'; status: number; error: Refusal }
  /** Nobody knows whether it was done. */
  | { kind: 'lost' };

const PATIENCE = 25_000;
/** Before a read is asked again: long enough for a network that is changing to settle. */
const PAUSE = 1000;

let skew = 0;
/** The `Date` header has whole seconds: a smaller difference is not the clock's. */
const NOISE = 3000;

function learnTime(header: string | null) {
  const server = header === null ? Number.NaN : Date.parse(header);
  if (Number.isNaN(server)) return;
  const off = server - Date.now();
  skew = Math.abs(off) < NOISE ? 0 : off;
}

export const now = (): Date => new Date(Date.now() + skew);
/** A moment of the server in this device's own milliseconds. */
export const deviceTime = (iso: string): number => Date.parse(iso) - skew;

async function errorOf(response: Response): Promise<Refusal | null> {
  try {
    const { error } = (await response.json()) as Partial<ErrorEnvelope>;
    return error ?? null;
  } catch {
    return null;
  }
}

/** One request and what its answer says; throws when the line broke or patience ran out. */
async function once<T>(path: string, init: RequestInit): Promise<Answer<T>> {
  const response = await fetch(`/api${path}`, init);
  learnTime(response.headers.get('date'));
  if (response.ok) {
    const data: unknown = response.status === 204 ? undefined : await response.json();
    return { kind: 'ok', data: data as T };
  }
  const error = await errorOf(response);
  // A 5xx without a reason of its own says nothing of what was done.
  if (error === null || (response.status >= 500 && response.status !== 503)) {
    return { kind: 'lost' };
  }
  return { kind: 'refused', status: response.status, error };
}

/** `PAUSE`, or less when patience runs out meanwhile. */
const pause = (signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    const over = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', over);
      resolve();
    };
    const timer = setTimeout(over, PAUSE);
    signal.addEventListener('abort', over);
  });

/**
 * A read whose line broke is asked once more after a moment, within the same patience: a phone that
 * goes from Wi-Fi to its mobile network drops what was being asked. A request that changes something
 * is never sent again here: nobody knows whether it arrived.
 */
export async function call<T>(method: string, path: string, body?: unknown): Promise<Answer<T>> {
  const patience = new AbortController();
  const { signal } = patience;
  const timer = setTimeout(() => {
    patience.abort();
  }, PATIENCE);
  const init: RequestInit = {
    method,
    cache: 'no-store',
    signal,
    ...(body === undefined
      ? {}
      : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  };
  try {
    try {
      return await once<T>(path, init);
    } catch (broken) {
      if (method !== 'GET' || signal.aborted) throw broken;
      await pause(signal);
      // Out of patience: a fetch already aborted sends nothing, and throws.
      return await once<T>(path, init);
    }
  } catch {
    return { kind: 'lost' };
  } finally {
    clearTimeout(timer);
  }
}

/** The client's own id of a booking or a command, kept while an answer is waited for. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
