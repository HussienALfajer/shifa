// What a scheduling write answered (slice A-04-08 part 0; screen contract, settings preamble):
// every write sends the stamp it read and answers 409 `stale` (who and when) after someone else's
// change; 400 `validation_failed` names the field path and a `reason`; a lost answer is the board's
// `offline` state, nothing saved silently and nothing queued (spec, "Offline").
import { errorFacts } from '../client.ts';

export interface Overlap {
  weekday: number;
  start: string;
  end: string;
  otherBranchName: string;
  otherStart: string;
  otherEnd: string;
}

export interface Issue {
  /** The field path as the server names it (`shifts.2.end`, `to`). */
  path: string;
  reason: string | null;
}

export type Failure =
  | { kind: 'offline' }
  | { kind: 'stale'; name: string | null; at: string | null }
  | { kind: 'invalid'; issues: Issue[] }
  | { kind: 'overlap'; overlap: Overlap }
  | {
      kind: 'refused';
      code: string;
      status: number;
      /** `name_taken` (types and rooms, A-04-02): the name already there, as stored. */
      existingName?: string;
    };

export type Outcome<T> = { ok: true; data: T } | { ok: false; failure: Failure };

interface ErrorShape {
  error?: {
    details?: { path?: unknown; reason?: unknown }[];
    stale?: { updatedAt?: unknown; updatedByName?: unknown };
    shiftOverlap?: Overlap;
    existingName?: unknown;
  };
}

/** The failure an error envelope and status say. */
export function failureOf(body: unknown, status: number): Failure {
  const { code } = errorFacts(body);
  const error = (body as ErrorShape | null)?.error;
  if (code === 'stale') {
    const name = error?.stale?.updatedByName;
    const at = error?.stale?.updatedAt;
    return {
      kind: 'stale',
      name: typeof name === 'string' ? name : null,
      at: typeof at === 'string' ? at : null,
    };
  }
  if (code === 'shift_overlap' && error?.shiftOverlap) {
    return { kind: 'overlap', overlap: error.shiftOverlap };
  }
  if (code === 'validation_failed') {
    return {
      kind: 'invalid',
      issues: (error?.details ?? []).map((d) => ({
        path: typeof d.path === 'string' ? d.path : '',
        reason: typeof d.reason === 'string' ? d.reason : null,
      })),
    };
  }
  const existing = error?.existingName;
  return typeof existing === 'string'
    ? { kind: 'refused', code, status, existingName: existing }
    : { kind: 'refused', code, status };
}

interface Answer<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * Sends a write once: offline before sending, or a request that never answered, is `offline`;
 * nothing retries by itself.
 */
export async function send<T>(request: () => Promise<Answer<T>>): Promise<Outcome<T>> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, failure: { kind: 'offline' } };
  }
  try {
    const { data, error, response } = await request();
    if (response.ok) return { ok: true, data: data as T };
    return { ok: false, failure: failureOf(error, response.status) };
  } catch {
    return { ok: false, failure: { kind: 'offline' } };
  }
}
