// A report's draft being written, apart from React (slice A-08-07; spec A-08 criterion 19; the screen
// contract's «التقارير» rows). One saver per open report:
// * it saves itself, whole, one second after the last change and at the latest three after the first,
//   one save at a time over the version it was typed on;
// * a save without an answer goes again by itself: the server answers the same words with the draft
//   as it is, so nothing is written twice;
// * what the record offers, warns of and overlaps with is the server's, taken from each answer;
// * a draft changed on another device keeps both versions until the doctor picks one.
import { type Answers, answersOf, keyOf, listOf, type ReportDraft } from './model.ts';

export const REPORT_TIMES = { quietMs: 1000, longestMs: 3000, retryMs: 4000, retryMaxMs: 30_000 };

export type SaveAnswer =
  | { kind: 'done'; draft: ReportDraft }
  | { kind: 'stale'; draft: ReportDraft }
  /** `closed`: it takes no more words, whatever they are. */
  | { kind: 'refused'; why: RefusedWhy; documentId: string | null }
  | { kind: 'none' };
export type RefusedWhy = 'issued' | 'archived' | 'missing' | 'denied' | 'invalid';

export interface Refused {
  why: RefusedWhy;
  documentId: string | null;
}
export type SaveState =
  | { kind: 'saved'; at: string }
  | { kind: 'unsaved' }
  | { kind: 'saving' }
  | { kind: 'waiting' }
  | { kind: 'stale'; at: string }
  | ({ kind: 'refused' } & Refused);

export interface ReportView {
  answers: Answers;
  /** As the server last answered it. */
  draft: ReportDraft;
  state: SaveState;
}

export interface ReportSaverOptions {
  draft: ReportDraft;
  send: (body: {
    expectVersion: number;
    answers: ReturnType<typeof listOf>;
  }) => Promise<SaveAnswer>;
}

export class ReportSaver {
  #answers: Answers;
  #draft: ReportDraft;
  #savedKey: string;
  /** What was sent and never answered: a draft that says one of them was changed here. */
  readonly #unanswered = new Set<string>();
  readonly #send: ReportSaverOptions['send'];
  #theirs: ReportDraft | null = null;
  #refused: Refused | null = null;
  #running: Promise<unknown> | null = null;
  #waiting = false;
  #open = true;
  #retry = REPORT_TIMES.retryMs;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #firstUnsavedAt: number | null = null;
  readonly #listeners = new Set<() => void>();
  #view: ReportView;

  constructor({ draft, send }: ReportSaverOptions) {
    this.#draft = draft;
    this.#answers = answersOf(draft);
    this.#savedKey = keyOf(this.#answers);
    this.#send = send;
    this.#view = this.#draw();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  view = (): ReportView => this.#view;

  get #dirty(): boolean {
    return keyOf(this.#answers) !== this.#savedKey || this.#unanswered.size > 0;
  }

  /** Something written here is not on the server. */
  get unsaved(): boolean {
    return this.#dirty || this.#theirs !== null;
  }

  /** Of the draft the server holds: what is issued is this one. */
  get version(): number {
    return this.#draft.version;
  }

  change(fields: Answers): void {
    if (this.#refused !== null && this.#refused.why !== 'invalid') return;
    this.#answers = { ...this.#answers, ...fields };
    this.#refused = null;
    this.#schedule();
    this.#publish();
  }

  /** Read again without a save: the same draft with the record as it is now, or a newer one. */
  adopt(draft: ReportDraft): void {
    if (draft.version < this.#draft.version) return;
    if (draft.version === this.#draft.version) this.#draft = draft;
    else {
      this.#meet(draft);
      this.#schedule();
    }
    this.#publish();
  }

  /** It takes no more words: another request of this page was told so. */
  close(refused: Refused): void {
    this.#stopTimer();
    this.#refused = refused;
    this.#publish();
  }

  /** Sends everything; false when it did not arrive. */
  async flush(): Promise<boolean> {
    this.#stopTimer();
    while (this.#running !== null) await this.#running;
    while (this.#dirty && this.#canSave) {
      if (!(await this.#run())) break;
    }
    return !this.unsaved;
  }

  keepMine(): void {
    const theirs = this.#theirs;
    if (theirs === null) return;
    this.#theirs = null;
    this.#draft = theirs;
    this.#savedKey = keyOf(answersOf(theirs));
    this.#later(0);
    this.#publish();
  }

  keepTheirs(): void {
    const theirs = this.#theirs;
    if (theirs === null) return;
    this.#theirs = null;
    this.#take(theirs);
    this.#publish();
  }

  /** The connection is back: what waits goes now. */
  wake(): void {
    this.#retry = REPORT_TIMES.retryMs;
    if (this.#dirty) this.#later(0);
  }

  /** The page is open: undone when it is left. */
  open(): () => void {
    this.#open = true;
    return () => {
      this.#open = false;
      this.#stopTimer();
    };
  }

  // ---- Saving ----

  get #canSave(): boolean {
    return this.#open && this.#theirs === null && this.#refused === null;
  }

  #schedule(): void {
    if (!this.#dirty) {
      this.#firstUnsavedAt = null;
      return;
    }
    this.#firstUnsavedAt ??= Date.now();
    // Nothing answered yet: the retry keeps its own time.
    if (this.#waiting) return;
    const left = this.#firstUnsavedAt + REPORT_TIMES.longestMs - Date.now();
    this.#later(Math.max(0, Math.min(REPORT_TIMES.quietMs, left)));
  }

  #later(ms: number): void {
    this.#stopTimer();
    if (!this.#canSave) return;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      // The one on its way schedules what is left.
      if (this.#running === null) void this.#run();
    }, ms);
  }

  #stopTimer(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
  }

  async #run(): Promise<boolean> {
    const running = this.#save();
    this.#running = running;
    this.#publish();
    try {
      return await running;
    } finally {
      this.#running = null;
      if (!this.#waiting && this.#timer === null) this.#schedule();
      this.#publish();
    }
  }

  /** True when the server answered and more may be sent. */
  async #save(): Promise<boolean> {
    if (!this.#dirty || !this.#canSave) return false;
    const sent = this.#answers;
    const answer = await this.#send({
      expectVersion: this.#draft.version,
      answers: listOf(sent),
    });
    if (answer.kind === 'none') {
      this.#unanswered.add(keyOf(sent));
      this.#waiting = true;
      const wait = this.#retry;
      this.#retry = Math.min(wait * 2, REPORT_TIMES.retryMaxMs);
      this.#later(wait);
      return false;
    }
    this.#waiting = false;
    this.#retry = REPORT_TIMES.retryMs;
    this.#firstUnsavedAt = null;
    if (answer.kind === 'refused') {
      this.#refused = { why: answer.why, documentId: answer.documentId };
      return false;
    }
    if (answer.kind === 'stale') {
      this.#meet(answer.draft);
      return this.#theirs === null;
    }
    this.#draft = answer.draft;
    this.#savedKey = keyOf(sent);
    this.#unanswered.clear();
    return true;
  }

  // ---- Another version ----

  #meet(draft: ReportDraft): void {
    const theirs = keyOf(answersOf(draft));
    const own = theirs === keyOf(this.#answers) || this.#unanswered.has(theirs);
    this.#unanswered.clear();
    if (own) {
      this.#draft = draft;
      this.#savedKey = theirs;
    } else if (this.#dirty) this.#theirs = draft;
    else this.#take(draft);
  }

  #take(draft: ReportDraft): void {
    this.#draft = draft;
    this.#answers = answersOf(draft);
    this.#savedKey = keyOf(this.#answers);
  }

  // ---- What the screen draws ----

  #state(): SaveState {
    if (this.#refused !== null) return { kind: 'refused', ...this.#refused };
    if (this.#theirs !== null) return { kind: 'stale', at: this.#theirs.updatedAt };
    if (this.#waiting) return { kind: 'waiting' };
    if (this.#running !== null) return { kind: 'saving' };
    return this.#dirty ? { kind: 'unsaved' } : { kind: 'saved', at: this.#draft.updatedAt };
  }

  #draw(): ReportView {
    return { answers: this.#answers, draft: this.#draft, state: this.#state() };
  }

  #publish(): void {
    this.#view = this.#draw();
    for (const listener of this.#listeners) listener();
  }
}
