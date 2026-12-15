// What a billing write answered (slice A-06-10; screen contract A-06): the error envelope read
// into its code, the first issue's path and reason, and the figures some codes carry at the top
// level (`previous` with `old_pound`, `changePct` and `confirmPct` with `large_change`,
// `sessionIds` with `currency_in_open_session`; who saved sits in `stale`, read by `staleOf`). A request that never
// answered, or offline before sending, is `offline`; nothing retries by itself.
import { errorFacts } from '../client.ts';

export interface BillingRefusal {
  kind: 'refused';
  status: number;
  code: string;
  path: string | null;
  reason: string | null;
  figures: Record<string, unknown>;
}

export type BillingFailure = { kind: 'offline' } | BillingRefusal;

export type BillingOutcome<T> = { ok: true; data: T } | { ok: false; failure: BillingFailure };

interface Envelope {
  error?: { details?: { path?: unknown; reason?: unknown }[] } & Record<string, unknown>;
}

/** The refusal an error envelope and status say. */
export function refusalOf(body: unknown, status: number): BillingRefusal {
  const { code } = errorFacts(body);
  const error = (body as Envelope | null)?.error ?? {};
  const issue = error.details?.[0];
  const figures = Object.fromEntries(
    Object.entries(error).filter(([key]) => !['details', 'code', 'message'].includes(key)),
  );
  return {
    kind: 'refused',
    status,
    code,
    path: typeof issue?.path === 'string' ? issue.path : null,
    reason: typeof issue?.reason === 'string' ? issue.reason : null,
    figures,
  };
}

/** A figure as text, or null. */
export const figure = (f: BillingRefusal, name: string): string | null => {
  const value = f.figures[name];
  return typeof value === 'string' ? value : null;
};

/** Who saved meanwhile, from `stale`'s nested `{ updatedAt, updatedByName }`. */
export function staleOf(f: BillingRefusal): { at: string | null; by: string | null } {
  const stale = f.figures['stale'];
  const facts =
    typeof stale === 'object' && stale !== null ? (stale as Record<string, unknown>) : {};
  const at = facts['updatedAt'];
  const by = facts['updatedByName'];
  return { at: typeof at === 'string' ? at : null, by: typeof by === 'string' ? by : null };
}

interface Answer<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

const hasEnvelope = (body: unknown) =>
  typeof (body as Envelope | null)?.error?.['code'] === 'string';

export async function sendBilling<T>(
  request: () => Promise<Answer<T>>,
): Promise<BillingOutcome<T>> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, failure: { kind: 'offline' } };
  }
  try {
    const { data, error, response } = await request();
    if (response.ok) return { ok: true, data: data as T };
    // A 5xx or an answer without an error envelope (a proxy's 502/504) may follow a write that
    // committed: it is no answer, so the write keeps its command id (A-06-11a review B3).
    if (response.status >= 500 || !hasEnvelope(error)) {
      return { ok: false, failure: { kind: 'offline' } };
    }
    return { ok: false, failure: refusalOf(error, response.status) };
  } catch {
    return { ok: false, failure: { kind: 'offline' } };
  }
}
