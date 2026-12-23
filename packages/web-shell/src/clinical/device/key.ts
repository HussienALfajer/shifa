// The key of what this member keeps on the device (slice A-07-16, ADR-0057): asked of the server at
// the start of the session and held in this page's memory only, as a key no script can read out.
// Nothing on the disk opens without it, so after a sign-out nobody reads what stayed until the same
// member signs in to the same clinic again.
import { errorFacts, type ShellClient } from '../../client.ts';
import { jittered } from '../../deadline.ts';
import { retryDelay } from '../../offline/outbox.ts';
import type { QueueOwner } from '../files/queue-store.ts';

type Answer = { kind: 'key'; key: CryptoKey } | { kind: 'none' } | { kind: 'later' };

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

async function ask(api: ShellClient['api'], owner: QueueOwner): Promise<Answer> {
  try {
    const { data, error, response } = await api.GET('/me/device-key');
    if (!data) {
      // Another 403 (a step still owed) is no answer about this member.
      const never = response.status === 401 || errorFacts(error).code === 'forbidden';
      return { kind: never ? 'none' : 'later' };
    }
    // Another tab switched the clinic or the member: this key opens nothing of ours.
    if (data.tenantId !== owner.tenantId || data.userId !== owner.userId) return { kind: 'later' };
    const key = await crypto.subtle.importKey('raw', bytesOf(data.key), 'AES-GCM', false, [
      'encrypt',
      'decrypt',
    ]);
    return { kind: 'key', key };
  } catch {
    return { kind: 'later' };
  }
}

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done);
  });

/** Asks until there is an answer; null when this session keeps nothing, or it ended. */
export async function askDeviceKey(
  api: ShellClient['api'],
  owner: QueueOwner,
  signal: AbortSignal,
): Promise<CryptoKey | null> {
  for (let attempt = 0; !signal.aborted; attempt += 1) {
    const answer = await ask(api, owner);
    if (answer.kind === 'key') return answer.key;
    if (answer.kind === 'none') return null;
    await pause(jittered(retryDelay(attempt)), signal);
  }
  return null;
}
