// The upload queue of the signed-in member (slice A-07-14; spec A-07 criteria 23, 52), apart from
// React: one per session, for every page, so an upload goes on after its dialog and its page close.
// * One file at a time, in the order chosen, by one tab of the device at a time (a Web Lock); the
//   other tabs show what it does (a BroadcastChannel) and take over when it closes.
// * A file is sent (`send-file.ts`), then attached with its type, date and visit, then forgotten.
// * No answer, or a server that is away: the same file goes on from the server's offset, by itself
//   (2 s to 60 s, and at once when the connection is back). A server that keeps failing on one file
//   stops that file, which waits for its member, and the next one goes. A refusal (the day's limit,
//   an archived chart) stops the files it is true for, once the session is known to be the member's
//   still (`queue-owner.ts`).
// * The session over: everything stays, for the next session of the same member.
import type { ShellClient } from '../../client.ts';
import { jittered } from '../../deadline.ts';
import { retryDelay } from '../../offline/outbox.ts';
import { type AttachOutcome, attachSent } from './attach-sent.ts';
import { notTheirs } from './queue-owner.ts';
import type {
  NewFile,
  QueuedFailure,
  QueuedFile,
  QueuedMeta,
  QueueOwner,
  UploadStore,
} from './queue-store.ts';
import { type Finished, type Live, type QueueView, shownOf } from './queue-view.ts';
import { cancelUpload, type SendOutcome, sendFile } from './send-file.ts';

/** «الزيارة الآن» means the visit at the time of choosing, not one opened hours later. */
export const NOW_MS = 15 * 60_000;
/** Failures of the server in a row before a file waits for its member. */
const TRIES = 5;

export interface QueueOptions {
  api: ShellClient['api'];
  store: UploadStore;
  /** One per clinic and member: the lock and the channel between the tabs. */
  name: string;
  owner: QueueOwner;
  online?: () => boolean;
  now?: () => number;
  random?: () => number;
}

type Message =
  | { type: 'changed' }
  | { type: 'done'; id: string }
  | { type: 'offset'; id: string; offset: number };

export class UploadQueue {
  readonly #options: Required<QueueOptions>;
  readonly #channel: BroadcastChannel | undefined;
  readonly #stop = new AbortController();
  readonly #listeners = new Set<() => void>();
  readonly #attached = new Set<(patientId: string) => void>();
  readonly #finished = new Set<(batch: Finished) => void>();
  readonly #doubted = new Set<(file: QueuedFile) => void>();
  readonly #live = new Map<string, Live>();
  readonly #done = new Map<string, QueuedFile>();
  #files: QueuedFile[] = [];
  #active: { id: string; stop: AbortController } | null = null;
  #cut = false;
  #attempt = 0;
  #tries = new Map<string, number>();
  /** Sent again from the beginning once already. */
  readonly #resent = new Set<string>();
  /** Chosen in this tab: it says when they are all in, whichever tab sent them. */
  readonly #own = new Set<string>();
  #wake: (() => void) | null = null;
  #woken = false;
  #view: QueueView;

  constructor(options: QueueOptions) {
    this.#options = {
      online: () => navigator.onLine,
      now: () => Date.now(),
      random: Math.random,
      ...options,
    };
    this.#view = { files: [], durable: options.store.durable };
    this.#channel =
      options.store.durable && typeof BroadcastChannel === 'function'
        ? new BroadcastChannel(options.name)
        : undefined;
    this.#channel?.addEventListener('message', (event: MessageEvent<Message>) => {
      this.#hear(event.data);
    });
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  view = (): QueueView => this.#view;

  /** Told of a chart whenever a file of this queue joined it. */
  onAttached(listener: (patientId: string) => void): () => void {
    this.#attached.add(listener);
    return () => {
      this.#attached.delete(listener);
    };
  }

  /** Told once when the last of the files chosen together is attached. */
  onFinished(listener: (batch: Finished) => void): () => void {
    this.#finished.add(listener);
    return () => {
      this.#finished.delete(listener);
    };
  }

  /** Told of a removed file that may be in the chart all the same: its last answer was lost. */
  onDoubted(listener: (file: QueuedFile) => void): () => void {
    this.#doubted.add(listener);
    return () => {
      this.#doubted.delete(listener);
    };
  }

  /** Reads what waits on the device and begins. */
  async open(): Promise<void> {
    await this.#reload();
    void this.#hold();
  }

  /** The session ended or the app left: what is on its way stops where it is, and is kept. */
  close(): void {
    this.#stop.abort();
    this.#active?.stop.abort();
    this.#channel?.close();
    this.#listeners.clear();
    this.#attached.clear();
    this.#finished.clear();
    this.#doubted.clear();
    this.#options.store.close();
  }

  /** Keeps the files on the device, then sends them. Rejects when the device has no room. */
  async add(files: readonly { meta: QueuedMeta; bytes: ArrayBuffer }[]): Promise<string> {
    const batch = crypto.randomUUID();
    const at = this.#options.now();
    const added: NewFile[] = files.map(({ meta, bytes }, seq) => ({
      row: {
        id: crypto.randomUUID(),
        batch,
        seq,
        at,
        size: bytes.byteLength,
        uploadId: null,
        fileId: null,
        offset: 0,
        failed: null,
      },
      meta,
      bytes,
    }));
    await this.#options.store.add(added);
    this.#own.add(batch);
    await this.#changed();
    this.wake();
    return batch;
  }

  /** «أعد المحاولة». */
  async retry(id: string): Promise<void> {
    this.#tries.delete(id);
    this.#resent.delete(id);
    await this.#options.store.patch(id, { failed: null });
    await this.#changed();
    this.wake();
  }

  /** Stops the file and forgets it, here and on the server. */
  async remove(id: string): Promise<void> {
    const file = (await this.#options.store.all()).find((f) => f.id === id);
    if (this.#active?.id === id) this.#active.stop.abort();
    this.#done.delete(id);
    await this.#options.store.remove(id);
    await this.#changed();
    // Attached already, its file stays: the server says so by itself.
    if (file?.uploadId) void cancelUpload(this.#options.api, file.uploadId);
    // Whole on the server and not refused by the chart: the attach may have landed unanswered.
    if (file && file.fileId !== null && (file.failed === null || file.failed.code === 'server')) {
      for (const listener of this.#attached) listener(file.patientId);
      for (const listener of this.#doubted) listener(file);
    }
  }

  /** Tries now: the connection is back, or the member asks. */
  wake = (): void => {
    this.#attempt = 0;
    this.#woken = true;
    this.#wake?.();
  };

  #emit(): void {
    const done = this.#done.values();
    const files = shownOf(this.#files, done, this.#live, this.#active?.id, this.#cut);
    this.#view = { files, durable: this.#options.store.durable };
    for (const listener of this.#listeners) listener();
  }

  async #reload(): Promise<void> {
    if (this.#stop.signal.aborted) return;
    this.#files = await this.#options.store.all();
    const known = new Set(this.#files.map((f) => f.id));
    for (const id of this.#live.keys()) if (!known.has(id)) this.#live.delete(id);
    // Those sent stay in sight beside the rest of their own, then go together.
    const batches = new Set(this.#files.map((f) => f.batch));
    for (const [id, file] of this.#done) if (!batches.has(file.batch)) this.#done.delete(id);
    this.#emit();
  }

  #tell(message: Message): void {
    if (!this.#stop.signal.aborted) this.#channel?.postMessage(message);
  }

  async #changed(): Promise<void> {
    await this.#reload();
    this.#tell({ type: 'changed' });
  }

  #hear(message: Message): void {
    if (message.type === 'offset') {
      const live = this.#live.get(message.id);
      this.#live.set(message.id, {
        offset: message.offset,
        resumedFrom: live?.resumedFrom ?? null,
        furthest: Math.max(live?.furthest ?? 0, message.offset),
      });
      this.#emit();
      return;
    }
    const done = message.type === 'done' ? this.#markDone(message.id) : null;
    const sent = done ? this.#sentOf(done.batch) : 0;
    void this.#reload().then(() => {
      if (done && this.#own.has(done.batch) && !this.#files.some((f) => f.batch === done.batch))
        this.#finish(done, sent);
      // One removed in another tab stops here.
      const active = this.#active;
      if (active && !this.#files.some((f) => f.id === active.id)) active.stop.abort();
      this.wake();
    });
  }

  #markDone(id: string): QueuedFile | null {
    const file = this.#files.find((f) => f.id === id);
    if (!file) return null;
    this.#done.set(id, file);
    for (const listener of this.#attached) listener(file.patientId);
    return file;
  }

  /** Runs in one tab at a time; without Web Locks, in each. */
  async #hold(): Promise<void> {
    const locks = this.#options.store.durable
      ? (globalThis.navigator as Navigator | undefined)?.locks
      : undefined;
    try {
      if (locks?.request)
        await locks.request(this.#options.name, { signal: this.#stop.signal }, () => this.#run());
      else await this.#run();
    } catch {
      // The queue closed while it waited for the lock, or the device refused its storage.
    }
  }

  async #run(): Promise<void> {
    const { signal } = this.#stop;
    const closed = () => signal.aborted;
    while (!closed()) {
      // What another tab did before it left.
      await this.#reload();
      const next = this.#files.find((f) => f.failed === null);
      if (!next || !this.#options.online()) {
        this.#cut = next !== undefined;
        this.#emit();
        await this.#rest(null);
        continue;
      }
      const outcome = await this.#one(next);
      if (closed()) return;
      const wait = await this.#settle(next, outcome);
      if (wait !== null) await this.#rest(wait);
    }
  }

  /** Waits `ms` (for ever with null) or until woken. */
  #rest(ms: number | null): Promise<void> {
    if (this.#woken) {
      this.#woken = false;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const { signal } = this.#stop;
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        this.#wake = null;
        this.#woken = false;
        resolve();
      };
      const timer = ms === null ? undefined : setTimeout(done, ms);
      signal.addEventListener('abort', done);
      this.#wake = done;
    });
  }

  async #one(file: QueuedFile): Promise<SendOutcome | AttachOutcome> {
    const { store, api, owner } = this.#options;
    const whose = () => notTheirs(api, owner);
    const stop = new AbortController();
    this.#active = { id: file.id, stop };
    this.#cut = false;
    this.#emit();
    try {
      const why = await whose();
      if (stop.signal.aborted) return { kind: 'stopped' };
      if (why) return why;
      let { fileId } = file;
      if (fileId === null) {
        const bytes = await store.bytes(file.id);
        if (bytes === null) return { kind: 'refused', code: 'unreadable', limit: null };
        const sent = await sendFile(
          api,
          { ...file, blob: new Blob([bytes], { type: file.mime }) },
          file.uploadId,
          {
            onUpload: async (uploadId) => {
              await store.patch(file.id, { uploadId, offset: 0 });
              this.#moved(file.id, 0, false);
            },
            onOffset: (offset, resumed) => {
              this.#moved(file.id, offset, resumed);
              // Only for what the page shows after a reload: the server knows where to go on.
              void store.patch(file.id, { offset }).catch(() => undefined);
            },
            notTheirs: whose,
          },
          stop.signal,
        );
        if (sent.kind === 'refused') return (await whose()) ?? sent;
        if (sent.kind !== 'sent') return sent;
        ({ fileId } = sent.file);
        await store.patch(file.id, { fileId });
      }
      const late = this.#options.now() - file.at > NOW_MS;
      const joined = await attachSent(api, file, fileId, late);
      return joined.kind === 'refused' || joined.kind === 'again'
        ? ((await whose()) ?? joined)
        : joined;
    } catch {
      // The device's storage failed under it.
      return stop.signal.aborted ? { kind: 'stopped' } : { kind: 'later', afterMs: null };
    } finally {
      this.#active = null;
    }
  }

  #moved(id: string, offset: number, resumed: boolean): void {
    const before = this.#live.get(id);
    const furthest = before?.furthest ?? this.#files.find((f) => f.id === id)?.offset ?? 0;
    this.#live.set(id, {
      offset,
      resumedFrom: resumed ? offset : (before?.resumedFrom ?? null),
      furthest: Math.max(furthest, offset),
    });
    // Only new ground is progress: a file that fails at one place every time is counted.
    if (offset > furthest) {
      this.#attempt = 0;
      this.#tries.delete(id);
    }
    this.#emit();
    this.#tell({ type: 'offset', id, offset });
  }

  /** What follows an outcome; how long to wait before the next try, or null to go on at once. */
  async #settle(file: QueuedFile, outcome: SendOutcome | AttachOutcome): Promise<number | null> {
    const { store, random } = this.#options;
    switch (outcome.kind) {
      case 'attached':
        await this.#attachedOne(file);
        return null;
      case 'stopped':
      case 'sent':
        return null;
      case 'again': {
        // Once more from the beginning; a second time says the file itself is not taken.
        if (this.#resent.has(file.id)) await this.#fail(file, { code: 'not_found', limit: null });
        else {
          this.#resent.add(file.id);
          await store.patch(file.id, { uploadId: null, fileId: null, offset: 0 });
        }
        return null;
      }
      case 'refused':
        await this.#fail(file, { code: outcome.code, limit: outcome.limit });
        return null;
      case 'signedOut':
        this.#cut = true;
        this.#emit();
        return 60_000;
      case 'lost':
      case 'later': {
        if (outcome.kind === 'later' && outcome.afterMs === null) {
          if (this.#countTry(file.id) >= TRIES) {
            await this.#fail(file, { code: 'server', limit: null });
            return null;
          }
        }
        this.#cut = true;
        this.#emit();
        const wait = jittered(retryDelay(this.#attempt), random);
        this.#attempt += 1;
        return outcome.kind === 'later' && outcome.afterMs !== null ? outcome.afterMs : wait;
      }
    }
  }

  #countTry(id: string): number {
    const count = (this.#tries.get(id) ?? 0) + 1;
    this.#tries.set(id, count);
    return count;
  }

  async #fail(file: QueuedFile, failed: QueuedFailure): Promise<void> {
    const { store } = this.#options;
    await store.patch(file.id, { failed });
    // The day's limit is the chart's: the rest of that chart would only hear it again.
    if (failed.code === 'attachments_daily_limit')
      for (const other of this.#files)
        if (other.patientId === file.patientId && other.fileId === null && other.failed === null)
          await store.patch(other.id, { failed });
    await this.#changed();
  }

  async #attachedOne(file: QueuedFile): Promise<void> {
    await this.#options.store.remove(file.id);
    this.#markDone(file.id);
    this.#tell({ type: 'done', id: file.id });
    const left = (await this.#options.store.all()).some((f) => f.batch === file.batch);
    const sent = this.#sentOf(file.batch);
    await this.#reload();
    if (!left) this.#finish(file, sent);
  }

  #sentOf(batch: string): number {
    return [...this.#done.values()].filter((f) => f.batch === batch).length;
  }

  #finish(file: QueuedFile, sent: number): void {
    this.#own.delete(file.batch);
    const { patientId, patientName } = file;
    for (const listener of this.#finished)
      listener({ patientId, patientName, count: Math.max(1, sent), first: file });
  }
}
