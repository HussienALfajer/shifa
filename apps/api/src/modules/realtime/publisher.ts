// Where the relay sends a signal (A-05-05): Centrifugo's HTTP API `publish` (2 s timeout, the
// API key in a header), or nowhere when the server runs without Centrifugo (the relay then drops
// each signal at once, so the outbox does not grow; clients poll).
export interface Publisher {
  /** Publishes `data` on `channel`; throws when it was not accepted. */
  publish(channel: string, data: Record<string, unknown>): Promise<void>;
  /** False for the publisher that drops everything. */
  readonly live: boolean;
}

export class PublishError extends Error {
  override name = 'PublishError';
}

export const PUBLISH_TIMEOUT_MS = 2000;

export class CentrifugoPublisher implements Publisher {
  readonly live = true;
  readonly #url: string;
  readonly #key: string;

  constructor({ apiUrl, apiKey }: { apiUrl: string; apiKey: string }) {
    this.#url = `${apiUrl.replace(/\/+$/, '')}/api/publish`;
    this.#key = apiKey;
  }

  async publish(channel: string, data: Record<string, unknown>): Promise<void> {
    let res: Response;
    try {
      res = await fetch(this.#url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': this.#key },
        body: JSON.stringify({ channel, data }),
        signal: AbortSignal.timeout(PUBLISH_TIMEOUT_MS),
      });
    } catch {
      // The cause can name the host: the class of failure is enough.
      throw new PublishError('centrifugo unreachable');
    }
    if (!res.ok) throw new PublishError(`centrifugo answered ${String(res.status)}`);
    const body = (await res.json().catch(() => null)) as { error?: { code?: number } } | null;
    if (body?.error) throw new PublishError(`centrifugo error ${String(body.error.code ?? '')}`);
  }
}

/** Centrifugo's code for a disconnect without reconnect (3500–3999: the client stays away). */
export const DISCONNECT_REVOKED = 3501;
/**
 * The same, of a member whose device went to a patient (B-02-09): a client that hears it asks for a new
 * token, which the locked session does not get and the member's other devices do.
 */
export const DISCONNECT_WITH_PATIENT = 3502;

/**
 * Ends every connection of `user` at once (A-05-06: a revoked screen), without reconnect.
 * Throws when Centrifugo did not accept it; the caller treats it as best effort.
 */
export async function disconnectUser(
  { apiUrl, apiKey }: { apiUrl: string; apiKey: string },
  user: string,
  code: typeof DISCONNECT_REVOKED | typeof DISCONNECT_WITH_PATIENT = DISCONNECT_REVOKED,
): Promise<void> {
  const res = await fetch(`${apiUrl.replace(/\/+$/, '')}/api/disconnect`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
    body: JSON.stringify({
      user,
      disconnect: { code, reason: code === DISCONNECT_REVOKED ? 'revoked' : 'with_patient' },
    }),
    signal: AbortSignal.timeout(PUBLISH_TIMEOUT_MS),
  });
  if (!res.ok) throw new PublishError(`centrifugo answered ${String(res.status)}`);
  const body = (await res.json().catch(() => null)) as { error?: { code?: number } } | null;
  if (body?.error) throw new PublishError(`centrifugo error ${String(body.error.code ?? '')}`);
}

export const discardPublisher: Publisher = {
  live: false,
  publish: () => Promise.resolve(),
};
