// What this member keeps on this device in this clinic (slice A-07-16; spec A-07 criteria 27, 39, 43,
// 58), apart from React: one per session, above every page.
// * The note of each open visit and the draft of each open prescription (A-08-08) are kept as they are
//   typed (`open-page.ts`), and so is what is recorded on the teeth of an open visit (B-01-05); vitals and diagnoses recorded without a connection join a queue.
// * What no page has open goes by itself: at the start of the session, when the connection is back,
//   and every 2 s to 60 s after a lost answer; oldest first, one tab at a time.
// * A conflict or a refusal stops its row, which waits for its member (`problem`).
// * The session over: everything stays, closed with a key only this member is given again.
import type { ShellClient } from '../../client.ts';
import { jittered } from '../../deadline.ts';
import { retryDelay } from '../../offline/outbox.ts';
import type { QueueOwner } from '../files/queue-store.ts';
import type { KeptTeeth } from '../teeth/teeth-saver.ts';
import type { NoteSaver } from '../visit/note-saver.ts';
import { holdLock, tryLock } from './locks.ts';
import {
  notePlace,
  type OpenNote,
  OpenPage,
  type OpenPrescription,
  type OpenTeeth,
  type PageSaver,
  rxPlace,
  teethPlace,
} from './open-page.ts';
import { sendDraft, sendRx, sendTeeth, sendWrite } from './send-kept.ts';
import {
  type DeviceStore,
  draftsName,
  type KeptDraft,
  type KeptPrescription,
  type KeptRx,
  type KeptTeethRow,
  type KeptWrite,
  teethRow,
} from './store.ts';

export interface DeviceView {
  /** The device keeps what is written without a connection. */
  ready: boolean;
  /** Notes kept, those of an open visit too. */
  drafts: readonly KeptDraft[];
  writes: readonly KeptWrite[];
}

export interface DeviceOptions {
  api: ShellClient['api'];
  owner: QueueOwner;
  /** Null once it is known that nothing can be kept here. */
  store: Promise<DeviceStore | null>;
  online?: () => boolean;
  random?: () => number;
}

type Page = OpenNote | OpenPrescription | OpenTeeth;
type Message = 'changed' | 'cleared' | 'wake';

/** A visit that another page had open is looked at again: that page may be gone without a word. */
const OPEN_MS = 15_000;

export class ClinicalDevice {
  readonly #options: Required<DeviceOptions>;
  readonly #name: string;
  readonly #channel: BroadcastChannel | undefined;
  readonly #stop = new AbortController();
  readonly #listeners = new Set<() => void>();
  readonly #sent = new Set<(row: KeptDraft | KeptWrite) => void>();
  readonly #notes = new Set<OpenNote>();
  readonly #drafts = new Set<OpenPrescription>();
  readonly #teeth = new Set<OpenTeeth>();
  #store: DeviceStore | null = null;
  #view: DeviceView = { ready: false, drafts: [], writes: [] };
  /** The reads of the store, counted: the last one begun, and the one shown. */
  #asked = 0;
  #shown = 0;
  #attempt = 0;
  /** Rows without an answer since this began (`sendAll` counts from its own start). */
  #lost = 0;
  #wake: (() => void) | null = null;
  #woken = false;
  /** Waits out a lost answer. */
  #resting = false;
  /** The last pass left a note to the page that has its visit open. */
  #skipped = false;

  constructor(options: DeviceOptions) {
    this.#options = { online: () => navigator.onLine, random: Math.random, ...options };
    this.#name = draftsName(options.owner);
    this.#channel =
      typeof BroadcastChannel === 'function' ? new BroadcastChannel(this.#name) : undefined;
    this.#channel?.addEventListener('message', (event: MessageEvent<Message>) => {
      if (event.data === 'wake') {
        this.wake();
        return;
      }
      if (event.data === 'cleared') for (const page of this.#pages()) void page.discard();
      // Another tab types: what waits after a lost answer keeps its own time.
      void this.#reload().then(() => {
        if (!this.#resting) this.wake();
      });
    });
    void this.#open();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  view = (): DeviceView => this.#view;

  /** Told of each row the server took from this tab's queue. */
  onSent(listener: (row: KeptDraft | KeptWrite) => void): () => void {
    this.#sent.add(listener);
    return () => {
      this.#sent.delete(listener);
    };
  }

  /** The visits whose note a page of this tab has open. */
  openNotes(): readonly OpenNote[] {
    return [...this.#notes];
  }

  /** A visit's note is being written on this page. */
  open(visitId: string, patientName: string, saver: NoteSaver): OpenNote {
    const note: OpenNote = new OpenPage({
      id: visitId,
      visitId,
      patientName,
      saver,
      place: notePlace(visitId, patientName),
      ...this.#ofPage(visitId),
    });
    this.#notes.add(note);
    // The tray leaves it to its page.
    void this.#reload();
    return note;
  }

  /** A prescription's draft is being written on this page (A-08-08). */
  openPrescription(
    { id, visitId, patientName }: { id: string; visitId: string; patientName: string },
    saver: PageSaver<KeptRx>,
  ): OpenPrescription {
    const draft: OpenPrescription = new OpenPage({
      id,
      visitId,
      patientName,
      saver,
      place: rxPlace(id, visitId, patientName),
      ...this.#ofPage(id),
    });
    this.#drafts.add(draft);
    void this.#reload();
    return draft;
  }

  /** The teeth of a visit are being recorded on this page (B-01-05). */
  openTeeth(
    { visitId, patientName }: { visitId: string; patientName: string },
    saver: PageSaver<KeptTeeth>,
  ): OpenTeeth {
    const id = teethRow(visitId);
    const teeth: OpenTeeth = new OpenPage({
      id,
      visitId,
      patientName,
      saver,
      place: teethPlace(visitId, patientName),
      ...this.#ofPage(id),
    });
    this.#teeth.add(teeth);
    void this.#reload();
    return teeth;
  }

  readonly #ofPage = (id: string) => ({
    store: this.#options.store,
    lockName: this.#lockOf(id),
    onChanged: () => void this.#changed(),
  });

  #pages(): readonly Page[] {
    return [...this.#notes, ...this.#drafts, ...this.#teeth];
  }

  /** The page is left. */
  async leave(page: Page): Promise<void> {
    await page.close();
    this.#notes.delete(page as OpenNote);
    this.#drafts.delete(page as OpenPrescription);
    this.#teeth.delete(page as OpenTeeth);
    await this.#changed();
    this.wake();
  }

  /** Keeps a write for later. Rejects when the device cannot. */
  async add(row: KeptWrite): Promise<void> {
    if (this.#store === null) throw new Error('nothing is kept on this device');
    await this.#store.writes.put(row);
    await this.#changed();
    this.wake();
  }

  /** «أعد المحاولة». */
  async retry(id: string): Promise<void> {
    const row = await this.#store?.writes.get(id);
    if (row) await this.#store?.writes.put({ ...row, problem: null });
    await this.#changed();
    this.wake();
  }

  async remove(kind: 'draft' | 'write', id: string): Promise<void> {
    await this.#store?.[kind === 'draft' ? 'drafts' : 'writes'].remove(id);
    await this.#changed();
  }

  /** Tries now: the connection is back, or the member asks. */
  wake = (): void => {
    this.#attempt = 0;
    this.#woken = true;
    this.#wake?.();
  };

  /** Everything typed on the open pages goes now, or is on the device. False when some is neither. */
  async settle(ms: number): Promise<boolean> {
    const pages = this.#pages().filter((p) => p.kept() !== null);
    if (this.#options.online())
      await Promise.race([
        Promise.all(pages.map((p) => p.send())),
        new Promise((resolve) => setTimeout(resolve, ms)),
      ]);
    const kept = (await Promise.all(pages.map((p) => p.persist()))).every(Boolean);
    if (pages.length > 0) await this.#changed();
    return kept;
  }

  /** The notes the server does not have: those kept, and those of the pages open here. */
  notes(): readonly KeptDraft[] {
    const here = [...this.#notes].flatMap((n): KeptDraft[] => {
      const note = n.kept();
      const { visitId: id, patientName, at } = n;
      return note === null ? [] : [{ id, at, patientName, note, problem: null }];
    });
    const open = new Set([...this.#notes].map((n) => n.visitId));
    return [...this.#view.drafts.filter((d) => !open.has(d.id)), ...here];
  }

  /** The rest the server does not have: what is queued, and the drafts of the pages open here. */
  writes(): readonly KeptWrite[] {
    const here = [...this.#drafts].flatMap((page): KeptWrite[] => {
      const draft = page.kept();
      const { id, visitId, patientName, at } = page;
      return draft === null
        ? []
        : [{ kind: 'prescription', id, visitId, patientName, at, draft, problem: null }];
    });
    const teeth = [...this.#teeth].flatMap((page): KeptWrite[] => {
      const kept = page.kept();
      const { id, visitId, patientName, at } = page;
      return kept === null
        ? []
        : [{ kind: 'teeth', id, visitId, patientName, at, teeth: kept, problem: null }];
    });
    const open = this.openDrafts();
    return [...this.#view.writes.filter((w) => !open.has(w.id)), ...here, ...teeth];
  }

  /** The rows a page of this tab writes: prescriptions' drafts and visits' teeth. */
  openDrafts(): ReadonlySet<string> {
    return new Set([...this.#drafts, ...this.#teeth].map((page) => page.id));
  }

  /** Something here has not reached the server. */
  waiting(): boolean {
    return this.notes().length + this.writes().length > 0;
  }

  /** Sends all that may go; false when something is left (a conflict, a refusal, no answer). */
  async sendAll(ms: number): Promise<boolean> {
    const before = this.#lost;
    await this.settle(ms);
    this.wake();
    // Another tab may be the one that sends, resting after a lost answer.
    this.#channel?.postMessage('wake' satisfies Message);
    const until = Date.now() + ms;
    // Those of an open page went with it.
    const open = new Set(this.#pages().map((p) => p.id));
    const moving = () =>
      [...this.#view.drafts, ...this.#view.writes].some(
        (row) => !open.has(row.id) && row.problem === null,
      );
    while (moving()) {
      if (this.#lost > before || Date.now() > until || this.#stop.signal.aborted) return false;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return !this.waiting();
  }

  /** Deletes everything kept here, typed or queued, and keeps nothing more. */
  async clear(): Promise<void> {
    await Promise.all(this.#pages().map((page) => page.forget()));
    this.#channel?.postMessage('cleared' satisfies Message);
    await this.#store?.clear();
    await this.#reload();
  }

  /** The session ended or the app left: the last words are written, then the store closes. */
  async close(): Promise<void> {
    this.#stop.abort();
    this.#listeners.clear();
    this.#sent.clear();
    await Promise.all(this.#pages().map((page) => page.close()));
    this.#channel?.close();
    (await this.#options.store)?.close();
  }

  readonly #lockOf = (id: string) => `${this.#name}:${id}`;

  async #open(): Promise<void> {
    const store = await this.#options.store;
    if (store === null || this.#stop.signal.aborted) return;
    this.#store = store;
    await this.#reload();
    void this.#hold();
  }

  async #reload(): Promise<void> {
    if (this.#store === null || this.#stop.signal.aborted) return;
    this.#asked += 1;
    const read = this.#asked;
    try {
      const [drafts, writes] = await Promise.all([
        this.#store.drafts.all(),
        this.#store.writes.all(),
      ]);
      // A slower read never puts back what a later one saw gone, or hides what it saw kept.
      if (read < this.#shown) return;
      this.#shown = read;
      this.#view = { ready: true, drafts, writes };
    } catch {
      // Closed under it, or the device's storage failed: what was shown stays.
      return;
    }
    for (const listener of this.#listeners) listener();
  }

  async #changed(): Promise<void> {
    await this.#reload();
    if (!this.#stop.signal.aborted) this.#channel?.postMessage('changed' satisfies Message);
  }

  /** One tab sends; another takes over when it closes. */
  async #hold(): Promise<void> {
    const release = await holdLock(`${this.#name}:send`, this.#stop.signal);
    if (release === null) return;
    try {
      await this.#run();
    } finally {
      release();
    }
  }

  async #run(): Promise<void> {
    const { signal } = this.#stop;
    while (!signal.aborted) {
      this.#woken = false;
      const lost = this.#options.online() && (await this.#pass().catch(() => true));
      if (this.#stop.signal.aborted) return;
      if (lost) {
        this.#lost += 1;
        const wait = jittered(retryDelay(this.#attempt), this.#options.random);
        this.#attempt += 1;
        this.#resting = true;
        await this.#rest(wait);
        this.#resting = false;
      } else await this.#rest(this.#skipped ? OPEN_MS : null);
    }
  }

  /** Sends what may go; true when an answer was lost, so the rest waits. */
  async #pass(): Promise<boolean> {
    const { api, owner } = this.#options;
    const store = this.#store;
    this.#skipped = false;
    if (store === null) return false;
    for (const { id, problem } of await store.drafts.all()) {
      if (this.#stop.signal.aborted) return false;
      if (problem !== null) continue;
      // Open on a page of any tab: that page sends it.
      const release = await tryLock(this.#lockOf(id));
      if (release === null) {
        this.#skipped = true;
        continue;
      }
      try {
        const draft = await store.drafts.get(id);
        if (!draft) continue;
        const outcome = await sendDraft(api, owner, draft);
        if (outcome.kind === 'later') return true;
        if (outcome.kind === 'sent') await store.drafts.remove(id);
        else if (await store.drafts.get(id)) {
          // Not deleted meanwhile.
          const note = outcome.note ?? draft.note;
          await store.drafts.put({ ...draft, note, problem: outcome.problem });
        }
        await this.#told(draft, outcome);
      } finally {
        release();
      }
    }
    for (const row of await store.writes.all()) {
      if (this.#stop.signal.aborted) return false;
      if (row.problem !== null) continue;
      if (row.kind === 'prescription' || row.kind === 'teeth') {
        if (await this.#passOpen(store, row.id)) return true;
        continue;
      }
      const outcome = await sendWrite(api, owner, row);
      if (outcome.kind === 'later') return true;
      if (outcome.kind === 'sent') await store.writes.remove(row.id);
      else if (await store.writes.get(row.id))
        await store.writes.put({ ...row, problem: outcome.problem });
      await this.#told(row, outcome);
    }
    return false;
  }

  /**
   * A prescription's draft or a visit's teeth, unless a page of any tab has them open; true when the
   * answer was lost.
   */
  async #passOpen({ writes }: DeviceStore, id: string): Promise<boolean> {
    const release = await tryLock(this.#lockOf(id));
    if (release === null) {
      this.#skipped = true;
      return false;
    }
    try {
      const row = await writes.get(id);
      if (row?.kind !== 'prescription' && row?.kind !== 'teeth') return false;
      const { end, left } = await this.#sendOpen(row);
      if (end === 'later') return true;
      if (left === null) await writes.remove(id);
      else if (await writes.get(id)) await writes.put(left);
      await this.#told(row, { kind: end });
      return false;
    } finally {
      release();
    }
  }

  /** `left`: what is kept of the row, with why it stopped; null: the server has it all. */
  async #sendOpen(
    row: KeptPrescription | KeptTeethRow,
  ): Promise<{ end: 'sent' | 'later' | 'stopped'; left: KeptWrite | null }> {
    const { api, owner } = this.#options;
    if (row.kind === 'teeth') {
      const outcome = await sendTeeth(api, owner, row);
      if (outcome.kind !== 'stopped') return { end: outcome.kind, left: null };
      const { teeth, problem } = outcome;
      return { end: 'stopped', left: { ...row, teeth, problem } };
    }
    const outcome = await sendRx(api, owner, row);
    if (outcome.kind !== 'stopped') return { end: outcome.kind, left: null };
    const { draft, problem } = outcome;
    return { end: 'stopped', left: { ...row, draft, problem } };
  }

  async #told(row: KeptDraft | KeptWrite, { kind }: { kind: string }): Promise<void> {
    if (kind === 'sent') for (const listener of this.#sent) listener(row);
    await this.#changed();
  }

  /** Waits `ms` (for ever with null) or until woken. */
  #rest(ms: number | null): Promise<void> {
    const { signal } = this.#stop;
    if (this.#woken || signal.aborted) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        this.#wake = null;
        resolve();
      };
      const timer = ms === null ? undefined : setTimeout(done, ms);
      signal.addEventListener('abort', done);
      this.#wake = done;
    });
  }
}
