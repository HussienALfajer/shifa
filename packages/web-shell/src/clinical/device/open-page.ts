// What is written on an open page, a visit's note (slice A-07-16; spec A-07 criterion 27) or a
// prescription's draft (A-08-08) or a visit's teeth (B-01-05), kept on the device as it is typed,
// online too: a closed tab or a lost power loses at most the last moment. One page of the browser
// keeps the same note or draft at a time (a lock each); another page with it only saves to the
// server, as before, until the first one closes. What the device held from before is given back to
// the page first.

import type { KeptTeeth } from '../teeth/teeth-saver.ts';
import type { KeptNote } from '../visit/note-saver.ts';
import { holdLock, type Release } from './locks.ts';
import { type DeviceStore, type KeptRx, teethRow } from './store.ts';

/** How often what is being typed is written to the device. */
export const KEEP_MS = 300;

/** What saves the page's words to the server. */
export interface PageSaver<Kept> {
  /** What the server does not have; null for nothing. */
  kept: () => Kept | null;
  /** Takes back what the device held. */
  restore: (kept: Kept) => void;
  readonly unsaved: boolean;
  flush: () => Promise<unknown>;
  subscribe: (listener: () => void) => () => void;
}

/** Where its row lies on the device. */
export interface Place<Kept> {
  get: (store: DeviceStore) => Promise<Kept | null>;
  put: (store: DeviceStore, kept: Kept, at: number) => Promise<void>;
  remove: (store: DeviceStore) => Promise<void>;
}

export interface OpenPageOptions<Kept> {
  /** The visit of a note, the prescription of a draft. */
  id: string;
  visitId: string;
  patientName: string;
  saver: PageSaver<Kept>;
  place: Place<Kept>;
  /** Null once it is known that this session keeps nothing. */
  store: Promise<DeviceStore | null>;
  lockName: string;
  /** What is kept changed. */
  onChanged: () => void;
}

export class OpenPage<Kept> {
  readonly #options: OpenPageOptions<Kept>;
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

  constructor(options: OpenPageOptions<Kept>) {
    this.#options = options;
    void this.#open();
  }

  get id(): string {
    return this.#options.id;
  }

  get visitId(): string {
    return this.#options.visitId;
  }

  get patientName(): string {
    return this.#options.patientName;
  }

  /** What the server does not have, typed here; nothing once its member had it deleted. */
  kept = (): Kept | null => (this.#dropped ? null : this.#options.saver.kept());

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

  /** Sends what is not saved; how it ended is on the page itself. */
  send = (): Promise<unknown> => this.#options.saver.flush();

  /** Writes what is typed now. False when it is not on the device. */
  persist = (): Promise<boolean> => {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    this.#writing = this.#writing.then(() => this.#write());
    return this.#writing;
  };

  /** The page is left: the last words are kept, and another page may take its place. */
  async close(): Promise<void> {
    this.#stop.abort();
    // A save answered after this is no longer this page's to write: another may have it open.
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
    await this.forget();
    if (store !== null) await this.#options.place.remove(store);
    this.#options.onChanged();
  }

  /** The member had it all deleted: nothing more is written once a write on its way has landed. */
  forget(): Promise<unknown> {
    this.#stop.abort();
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    this.#store = null;
    this.#dropped = true;
    this.#written = '';
    this.#set(false);
    return this.#writing;
  }

  async #open(): Promise<void> {
    const { saver, place, lockName } = this.#options;
    const { signal } = this.#stop;
    const store = await this.#options.store;
    if (store === null || signal.aborted) return;
    const release = await holdLock(lockName, signal);
    if (release === null) return;
    const before = await place.get(store).catch(() => null);
    if (this.#stop.signal.aborted) {
      release();
      return;
    }
    this.#store = store;
    this.#release = release;
    if (before) {
      this.#written = JSON.stringify(before);
      saver.restore(before);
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
    const kept = this.kept();
    return kept === null ? '' : JSON.stringify(kept);
  }

  async #write(): Promise<boolean> {
    const store = this.#store;
    const kept = this.kept();
    const words = this.#words();
    if (words === this.#written && (store !== null || words === '')) return true;
    if (store === null) return false;
    const { place } = this.#options;
    try {
      if (kept === null) await place.remove(store);
      else await place.put(store, kept, this.#at);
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

export type OpenNote = OpenPage<KeptNote>;
export type OpenPrescription = OpenPage<KeptRx>;
export type OpenTeeth = OpenPage<KeptTeeth>;

/** The row of the visit's note. */
export const notePlace = (visitId: string, patientName: string): Place<KeptNote> => ({
  get: async ({ drafts }) => (await drafts.get(visitId))?.note ?? null,
  put: ({ drafts }, note, at) => drafts.put({ id: visitId, at, patientName, note, problem: null }),
  remove: ({ drafts }) => drafts.remove(visitId),
});

/** The row of the prescription's draft, among what is sent by itself. */
export const rxPlace = (id: string, visitId: string, patientName: string): Place<KeptRx> => ({
  get: async ({ writes }) => {
    const row = await writes.get(id);
    return row?.kind === 'prescription' ? row.draft : null;
  },
  put: ({ writes }, draft, at) =>
    writes.put({ kind: 'prescription', id, at, patientName, visitId, draft, problem: null }),
  remove: ({ writes }) => writes.remove(id),
});

/** The row of what was recorded on the visit's teeth, among what is sent by itself. */
export const teethPlace = (visitId: string, patientName: string): Place<KeptTeeth> => ({
  get: async ({ writes }) => {
    const row = await writes.get(teethRow(visitId));
    return row?.kind === 'teeth' ? row.teeth : null;
  },
  put: ({ writes }, teeth, at) =>
    writes.put({
      kind: 'teeth',
      id: teethRow(visitId),
      at,
      patientName,
      visitId,
      teeth,
      problem: null,
    }),
  remove: ({ writes }) => writes.remove(teethRow(visitId)),
});
