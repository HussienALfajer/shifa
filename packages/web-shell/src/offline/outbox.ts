// The outbox's upload and the writes that queue (slice A-05-13; spec A-05 criteria 22, 23;
// contract row "Sync"). Every write of criterion 22 is queued when the device is offline or while
// the outbox is not empty (so it stays behind the earlier ones and the server applies them in the
// order reception made them); an online write that gets no answer at all is queued with the same
// command id and device time (A-05-09 answers `replayed` if the first one landed). The upload sends
// chunks of 50 in sequence order, one upload at a time across the device's tabs (a Web Lock named
// after the database); each result is stored with its command and the command leaves the outbox
// in one transaction. A network error or a 5xx retries the same chunk later (2 s → 60 s); a 401
// stops and keeps everything until sign-in; 403 `device_mismatch` stops and asks for the device
// again; 413 cannot happen (chunks of 50) and is refused like any other code.
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import type { QueueResult } from '../queue/data.ts';
import type { Api } from './pull.ts';
import {
  type CommandView,
  enqueue,
  type OfflineCommand,
  type OfflineDb,
  outboxCount,
  pendingCommands,
  settle,
} from './store.ts';

export type UploadOutcome =
  | { kind: 'done'; sent: number }
  | { kind: 'retry' }
  | { kind: 'expired' }
  | { kind: 'deviceMismatch' }
  | { kind: 'refused'; code: string }
  /** Another tab of this device is uploading. */
  | { kind: 'busy' };

export interface UploadOptions {
  deviceId: string;
  /** `shifa-outbox:<database>`: one upload at a time across the tabs. */
  lockName: string;
  /** Commands answered so far of those queued when the upload began. */
  onProgress?: (done: number, total: number) => void;
}

/** The wait before the next try after `attempt` failed ones: 2 s, doubling, at most 60 s. */
export const retryDelay = (attempt: number) => Math.min(60_000, 2_000 * 2 ** attempt);

// Without Web Locks (an old browser, the tests' fallback): one upload per name in this tab.
const running = new Set<string>();

async function exclusive<T>(name: string, run: () => Promise<T>, busy: T): Promise<T> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (locks?.request) {
    return locks.request(name, { ifAvailable: true }, (lock) =>
      lock ? run() : Promise.resolve(busy),
    );
  }
  if (running.has(name)) return busy;
  running.add(name);
  try {
    return await run();
  } finally {
    running.delete(name);
  }
}

/** Statuses that say «not now», never «never»: tried again later; 423: with a patient (B-02-09). */
const TRANSIENT: ReadonlySet<number> = new Set([408, 423, 425, 429]);

async function send(api: Api, db: OfflineDb, options: UploadOptions): Promise<UploadOutcome> {
  const total = await outboxCount(db);
  let done = 0;
  options.onProgress?.(0, total);
  for (;;) {
    const chunk = await pendingCommands(db, OFFLINE_COMMAND_RULES.chunk);
    if (chunk.length === 0) return { kind: 'done', sent: done };
    const answered = await api
      .POST('/offline/commands', {
        body: {
          deviceId: options.deviceId,
          commands: chunk.map((e) => e.command),
          // This clock as it sends: the server measures how wrong the commands' times are.
          sentAt: new Date().toISOString(),
        },
      })
      .catch(() => null);
    if (answered === null) return { kind: 'retry' };
    const { data, error, response } = answered;
    if (response.status === 401) return { kind: 'expired' };
    if (response.status >= 500 || TRANSIENT.has(response.status)) return { kind: 'retry' };
    if (!response.ok || !data) {
      // Only the API's own refusal stops the outbox: a 4xx page of a captive portal, a proxy or
      // a firewall (no error envelope) is tried again later (security review L5, A-05-16).
      const code = (error as { error?: { code?: unknown } } | undefined)?.error?.code;
      if (typeof code !== 'string') return { kind: 'retry' };
      return code === 'device_mismatch' ? { kind: 'deviceMismatch' } : { kind: 'refused', code };
    }
    const settled = await settle(db, chunk, data.results);
    // An answer naming none of the chunk would loop for ever: try later.
    if (settled === 0) return { kind: 'retry' };
    done += settled;
    options.onProgress?.(Math.min(done, total), Math.max(total, done));
  }
}

/** Sends the outbox in order; one upload at a time across the device's tabs. */
export function upload(api: Api, db: OfflineDb, options: UploadOptions): Promise<UploadOutcome> {
  return exclusive(options.lockName, () => send(api, db, options), { kind: 'busy' });
}

export interface Envelope {
  commandId: string;
  deviceTime: string;
}

/** A write's offline twin: the command's type and payload (its id and time are the write's). */
export interface Twin {
  type: OfflineCommand['type'];
  payload: OfflineCommand['payload'];
  /** What the outbox shows of it (its number); else the caller's `view`. */
  view?: CommandView;
}

/** A twin, or how to build it when the write is queued (minting a number only then). */
export type TwinSource = Twin | (() => Promise<Twin>);

export interface Queueing {
  db: OfflineDb;
  /** Offline, or the outbox is not empty: the write goes behind the queued ones. */
  queueing: () => boolean;
  /** The online write got no answer: the device turns offline. */
  lost: () => void;
}

export type SendResult<T> =
  | QueueResult<T>
  /** `attempted`: it was sent too and no answer came, so the server may have done it already. */
  | { kind: 'queued'; commandId: string; view: CommandView; attempted?: true };

export const envelope = (): Envelope => ({
  commandId: crypto.randomUUID(),
  deviceTime: new Date().toISOString(),
});

/**
 * Sends a write online, or queues its twin: when `queueing()`, or when the online write got no
 * answer at all (`network`; then with the same id and time). A refusal or a 500 is answered as it
 * is.
 */
export async function sendOrQueue<T>(
  q: Queueing | null,
  online: (env: Envelope) => Promise<QueueResult<T>>,
  twin: TwinSource | null,
  view: CommandView,
): Promise<SendResult<T>> {
  const env = envelope();
  const queue = async (attempted = false): Promise<SendResult<T>> => {
    if (!q || !twin) throw new Error('nothing to queue');
    const built = typeof twin === 'function' ? await twin() : twin;
    const shown = built.view ?? view;
    await enqueue(q.db, { ...env, type: built.type, payload: built.payload }, shown);
    return {
      kind: 'queued',
      commandId: env.commandId,
      view: shown,
      ...(attempted ? { attempted } : {}),
    };
  };
  if (q && twin && q.queueing()) return queue();
  const result = await online(env);
  if (result.kind === 'noAnswer' && result.network && q && twin) {
    q.lost();
    return queue(true);
  }
  return result;
}
