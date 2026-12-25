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

export async function call<T>(method: string, path: string, body?: unknown): Promise<Answer<T>> {
  const patience = new AbortController();
  const timer = setTimeout(() => {
    patience.abort();
  }, PATIENCE);
  try {
    const response = await fetch(`/api${path}`, {
      method,
      cache: 'no-store',
      signal: patience.signal,
      ...(body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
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
