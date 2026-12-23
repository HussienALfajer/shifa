// The note of an open visit, kept on the device as it is typed (slice A-07-16; spec A-07 criterion
// 27), online too: a closed tab or a lost power loses at most the last moment. One page of the
// browser keeps a visit's note at a time (a lock per visit); another page with the same visit only
// saves to the server, as before, until the first one closes. What the device held from before is
// given back to the note first.
import type { KeptNote, NoteSaver } from '../visit/note-saver.ts';
import { holdLock, type Release } from './locks.ts';
import type { DeviceStore } from './store.ts';

/** How often a note being typed is written to the device. */
export const KEEP_MS = 300;

export interface OpenNoteOptions {
  visitId: string;
  patientName: string;
  saver: NoteSaver;
  /** Null once it is known that this session keeps nothing. */
  store: Promise<DeviceStore | null>;
  lockName: string;
  /** What is kept changed. */
  onChanged: () => void;
}

export class OpenNote {
  readonly #options: OpenNoteOptions;
  readonly #stop = new AbortController();
  readonly #listeners = new Set<() => void>();
  #store: DeviceStore | null = null;
  #release: Release | null = null;
  #unfollow: (() => void) | null = null;
  #timer: ReturnType<typeof setTimeout> | null = null;
  /** What the device has now, as text; '' for nothing. */
  #written = '';
  #writing: Promise<boolean> = Promise.resolve(true);
  #keeps = false;
  #dropped = false;
  #at = Date.now();

  constructor(options: OpenNoteOptions) {
    this.#options = options;
    void this.#open();
  }

  get visitId(): string {
    return this.#options.visitId;
  }

  get patientName(): string {
    return this.#options.patientName;
  }

  /** What the server does not have, typed here; nothing once its member had it deleted. */
  kept = (): KeptNote | null => (this.#dropped ? null : this.#options.saver.kept());

  /** The last edit. */
  get at(): number {
    return this.#at;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** True while what is typed here goes to the device by itself. */
  keeps = (): boolean => this.#keeps;

  /** Sends what is not saved; how it ended is in the note itself. */
  send = (): Promise<unknown> => this.#options.saver.flush();

  /** Writes what is typed now. False when it is not on the device. */
  persist = (): Promise<boolean> => {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    this.#writing = this.#writing.then(() => this.#write());
    return this.#writing;
  };

  /** The page is left: the last words are kept, and another page may take the visit. */
  async close(): Promise<void> {
    this.#stop.abort();
    // A save answered after this is no longer this page's to write: another may have the visit.
    this.#unfollow?.();
    this.#unfollow = null;
    await this.persist();
    this.#store = null;
    this.#set(false);
    this.#release?.();
    this.#release = null;
  }

  /** «احذفه من هذا الجهاز»: gone from the device, and not written again from this page. */
  async discard(): Promise<void> {
    const store = this.#store;
    this.forget();
    await this.#writing;
    await store?.drafts.remove(this.#options.visitId);
    this.#options.onChanged();
  }

  /** The member had it all deleted: nothing more is written. */
  forget(): void {
    this.#stop.abort();
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    this.#store = null;
    this.#dropped = true;
    this.#written = '';
    this.#set(false);
  }

  async #open(): Promise<void> {
    const { saver, visitId, lockName } = this.#options;
    const { signal } = this.#stop;
    const store = await this.#options.store;
    if (store === null || signal.aborted) return;
    const release = await holdLock(lockName, signal);
    if (release === null) return;
    const before = await store.drafts.get(visitId).catch(() => null);
    if (this.#stop.signal.aborted) {
      release();
      return;
    }
    this.#store = store;
    this.#release = release;
    if (before) {
      this.#written = JSON.stringify(before.note);
      saver.restore(before.note);
    }
    this.#set(true);
    this.#unfollow = saver.subscribe(this.#changed);
    this.#changed();
    if (before && saver.unsaved) void saver.flush();
  }

  #changed = (): void => {
    if (this.#store === null || this.#timer !== null) return;
    if (this.#words() === this.#written) return;
    this.#at = Date.now();
    this.#timer = setTimeout(() => void this.persist(), KEEP_MS);
  };

  #words(): string {
    const note = this.kept();
    return note === null ? '' : JSON.stringify(note);
  }

  async #write(): Promise<boolean> {
    const store = this.#store;
    const note = this.kept();
    const words = this.#words();
    if (words === this.#written && (store !== null || words === '')) return true;
    if (store === null) return false;
    const { visitId, patientName } = this.#options;
    try {
      if (note === null) await store.drafts.remove(visitId);
      else await store.drafts.put({ id: visitId, at: this.#at, patientName, note, problem: null });
    } catch {
      // The device has no room, or its storage failed: the page says so.
      this.#set(false);
      return false;
    }
    this.#written = words;
    if (!this.#stop.signal.aborted) this.#set(true);
    this.#options.onChanged();
    return true;
  }

  #set(keeps: boolean): void {
    if (this.#keeps === keeps) return;
    this.#keeps = keeps;
    for (const listener of this.#listeners) listener();
  }
}
