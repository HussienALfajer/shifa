// A prescription's draft being written, apart from React (slice A-08-06; spec A-08 criteria 5, 13–15,
// 38; the screen contract's «يُحفظ…» and stale rows). One saver per open prescription:
// * it saves itself, whole, one second after the last change, and at the latest three seconds after
//   the first; a line just added goes at once, so its allergy check is not waited for;
// * one save at a time, over the version it was typed on; a save without an answer goes again as it
//   was (same `commandId`) before anything newer;
// * the check, the acknowledgements, the version and each drug's own words are the server's: taken
//   whole from each answer, so a line it has not seen has no check;
// * a draft changed elsewhere keeps both versions until the doctor picks one, or joins them;
// * what is not saved is kept on the device by `../device/open-page.ts` (A-08-08): `kept()` says
//   what, `restore()` takes it back as it was typed.
import type { KeptRx } from '../device/store.ts';
import {
  type AckAnswer,
  checksOf,
  type DraftAnswer,
  type DraftState,
  type DraftView,
  metBy,
  type Seen,
  seenOf,
} from './draft-types.ts';
import {
  type DraftContent,
  draftOfServer,
  inputOf,
  keyOf,
  type LineMark,
  type LineSafety,
  merged,
  newId,
  type Prescription,
  type SaveRequest,
  savedPart,
  withDrugsOf,
} from './model.ts';
import { rejoined } from './rejoin.ts';

export type { AckAnswer, DraftAnswer, DraftView } from './draft-types.ts';

export const DRAFT_TIMES = { quietMs: 1000, longestMs: 3000, retryMs: 4000, retryMaxMs: 30_000 };

export interface DraftSaverOptions {
  prescription: Pick<Prescription, 'lines' | 'advice' | 'version' | 'updatedAt' | 'safety'>;
  send: (body: SaveRequest) => Promise<DraftAnswer>;
}

export class DraftSaver {
  #content: DraftContent;
  #version: number;
  /** What the server holds, as `keyOf` says it. */
  #savedKey: string;
  #savedAt: string;
  #checks: ReadonlyMap<string, LineSafety>;
  #summary: Prescription['safety'];
  readonly #send: DraftSaverOptions['send'];
  #command: { body: SaveRequest; key: string } | null = null;
  #running: Promise<unknown> | null = null;
  #template: string | null = null;
  #stale: Prescription | null = null;
  #refused: { closed: boolean } | null = null;
  #waiting = false;
  #open = true;
  #retry = DRAFT_TIMES.retryMs;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #firstUnsavedAt: number | null = null;
  #taken = 0;
  readonly #listeners = new Set<() => void>();
  #view: DraftView;

  constructor({ prescription, send }: DraftSaverOptions) {
    this.#content = draftOfServer(prescription);
    this.#version = prescription.version;
    this.#savedKey = keyOf(this.#content);
    this.#savedAt = prescription.updatedAt;
    this.#checks = checksOf(prescription);
    this.#summary = prescription.safety;
    this.#send = send;
    this.#view = this.#draw();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  view = (): DraftView => this.#view;

  /** Something written here is not on the server. */
  get unsaved(): boolean {
    return this.#dirty || this.#command !== null || this.#stale !== null || this.#hasBlank;
  }

  /** What the server does not have, for the device (`../device/open-page.ts`); null for nothing. */
  kept = (): KeptRx | null =>
    this.unsaved
      ? {
          content: this.#content,
          version: this.#version,
          savedKey: this.#savedKey,
          command: this.#command,
          templateId: this.#template,
        }
      : null;

  /**
   * Takes back what the device kept, over the version it was typed on, so a draft changed elsewhere
   * since is a choice; what was typed here already stays, with it.
   */
  restore = ({ content, version, savedKey, command, templateId }: KeptRx): void => {
    this.#template ??= templateId;
    const onlyBlank = command === null && keyOf(content) === savedKey;
    if (this.unsaved || this.#running !== null) {
      const sending = this.#command !== null || this.#running !== null || command !== null;
      this.#content = rejoined(this.#content, content, savedKey);
      // Changed elsewhere since the device's words: the next save asks which version stays.
      if (!onlyBlank && !sending && this.#stale === null && version !== this.#version) {
        this.#version = version;
        this.#savedKey = savedKey;
        this.#checks = new Map();
      }
      this.#firstUnsavedAt ??= Date.now();
    } else if (onlyBlank && version !== this.#version) this.#content = this.#withBlank(content);
    else {
      this.#content = content;
      if (version !== this.#version) this.#checks = new Map();
      this.#version = version;
      this.#savedKey = savedKey;
      // It may have landed: the same command again says so.
      this.#command = command;
      this.#firstUnsavedAt ??= Date.now();
    }
    this.#publish();
  };

  get busy(): boolean {
    return this.#running !== null;
  }

  get #dirty(): boolean {
    return keyOf(this.#content) !== this.#savedKey;
  }

  get #hasBlank(): boolean {
    return this.#content.lines.some((l) => inputOf(l) === null);
  }

  /** Of the draft the server holds: what is issued is this one. */
  get version(): number {
    return this.#version;
  }

  /** Its signal needs no new read of the draft (each is audited): made here, or older. */
  knows(version: number): boolean {
    return version <= this.#version;
  }

  /**
   * What the doctor changed. `now`: a line was added, so it goes at once. `templateId`: the lines
   * came from this template of theirs, which counts one use.
   */
  change(
    next: (content: DraftContent) => DraftContent,
    { now = false, templateId }: { now?: boolean; templateId?: string } = {},
  ): void {
    if (this.#stale !== null || this.#refused?.closed === true) return;
    this.#content = next(this.#content);
    if (templateId !== undefined) this.#template = templateId;
    this.#refused = null;
    this.#schedule(now);
    this.#publish();
  }

  /** A newer read: taken when nothing here waits; otherwise the next save answers `stale`. */
  adopt(prescription: Prescription): void {
    if (prescription.version < this.#version || this.#command !== null) return;
    if (this.#stale !== null) {
      if (prescription.version > this.#stale.version) this.#stale = prescription;
      this.#publish();
      return;
    }
    if (prescription.version === this.#version) this.#takeChecks(prescription);
    // The next save brings that version beside this one; until then these checks are out of date.
    else if (this.#dirty) this.#checks = new Map();
    else this.#replace(prescription);
    this.#publish();
  }

  /** Sends everything the server can take; false when it did not all arrive. */
  async flush(): Promise<boolean> {
    this.#stopTimer();
    while (this.#running !== null) await this.#running;
    while ((this.#dirty || this.#command !== null) && this.#canSave) {
      if (!(await this.#run(() => this.#save()))) break;
    }
    return !this.#dirty && this.#command === null && this.#stale === null;
  }

  /** «أقرّ وأكمل»: what is typed goes first, then the reason, over the version that made. */
  async acknowledge(
    lineId: string,
    send: (expectVersion: number, seen: Seen) => Promise<AckAnswer>,
  ): Promise<'done' | 'unsaved' | 'failed' | 'changed'> {
    const shown = this.#checks.get(lineId);
    const seen = metBy(shown);
    if (!(await this.flush())) return 'unsaved';
    // The allergy was corrected meanwhile: the reason was not given for what it says now.
    if (shown === undefined || metBy(this.#checks.get(lineId)) !== seen) return 'changed';
    return this.#run(async () => {
      const answer = await send(this.#version, seenOf(shown));
      switch (answer.kind) {
        case 'done': {
          const { safety } = answer.line;
          // Same, found only with the answer: it is asked again, with what is recorded now.
          const same = metBy(safety) === seen;
          this.#checks = new Map(this.#checks).set(
            lineId,
            same ? safety : { ...safety, acknowledgement: null },
          );
          this.#took(answer.version, answer.at);
          return 'done';
        }
        case 'stale':
          this.#meet(answer.prescription);
          // It had landed before, and its answer was lost.
          return this.#checks.get(lineId)?.acknowledgement ? 'done' : 'changed';
        case 'nothing':
          return 'changed';
        case 'failed':
          return 'failed';
      }
    });
  }

  keepMine(): void {
    this.#choose((mine) => mine);
  }

  keepSaved(): void {
    this.#choose((_, theirs) => theirs);
  }

  merge(): void {
    this.#choose(merged);
  }

  /** The connection is back: what waits goes now. */
  wake(): void {
    this.#retry = DRAFT_TIMES.retryMs;
    if (this.#dirty || this.#command !== null) this.#later(0);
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
    return this.#open && this.#stale === null && this.#refused === null;
  }

  #schedule(now: boolean): void {
    if (!this.#dirty) {
      if (this.#command === null) this.#firstUnsavedAt = null;
      return;
    }
    this.#firstUnsavedAt ??= Date.now();
    // Nothing answered yet: the retry keeps its own time.
    if (this.#waiting) return;
    const left = this.#firstUnsavedAt + DRAFT_TIMES.longestMs - Date.now();
    this.#later(now ? 0 : Math.max(0, Math.min(DRAFT_TIMES.quietMs, left)));
  }

  #later(ms: number): void {
    this.#stopTimer();
    if (!this.#canSave) return;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      // The one on its way schedules what is left.
      if (this.#running === null) void this.#run(() => this.#save());
    }, ms);
  }

  #stopTimer(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
  }

  async #run<T>(work: () => Promise<T>): Promise<T> {
    const running = work();
    this.#running = running;
    this.#publish();
    try {
      return await running;
    } finally {
      this.#running = null;
      if (!this.#waiting && this.#timer === null) this.#schedule(false);
      this.#publish();
    }
  }

  /** True when the server answered and more may be sent. */
  async #save(): Promise<boolean> {
    if (this.#command === null) {
      if (!this.#dirty || !this.#canSave) return false;
      this.#command = {
        key: keyOf(this.#content),
        body: {
          commandId: newId(),
          deviceTime: new Date().toISOString(),
          expectVersion: this.#version,
          ...savedPart(this.#content),
          ...(this.#template === null ? {} : { usedTemplateId: this.#template }),
        },
      };
    }
    const { body, key } = this.#command;
    const answer = await this.#send(body);
    if (answer.kind === 'none') {
      this.#waiting = true;
      const wait = this.#retry;
      this.#retry = Math.min(wait * 2, DRAFT_TIMES.retryMaxMs);
      this.#later(wait);
      return false;
    }
    this.#command = null;
    this.#waiting = false;
    this.#retry = DRAFT_TIMES.retryMs;
    this.#firstUnsavedAt = null;
    if (answer.kind === 'refused') {
      this.#refused = { closed: answer.closed };
      return false;
    }
    if (body.usedTemplateId === this.#template) this.#template = null;
    if (answer.kind === 'stale') {
      this.#meet(answer.prescription);
      return this.#stale === null;
    }
    this.#savedKey = key;
    // A save that had landed, its answer lost, is answered with the draft as it is by now: changed
    // elsewhere since, over these words, so it is another version and never «saved» as typed here.
    if (answer.prescription.version !== body.expectVersion + 1) {
      this.#meet(answer.prescription);
      return this.#stale === null;
    }
    this.#takeChecks(answer.prescription);
    this.#took(answer.prescription.version, answer.prescription.updatedAt);
    return true;
  }

  #took(version: number, at: string): void {
    this.#version = version;
    this.#savedAt = at;
  }

  // ---- Another version ----

  /** The server's draft is newer than what was typed on. */
  #meet(prescription: Prescription): void {
    const theirs = keyOf(draftOfServer(prescription));
    // The same words, or nothing typed here since: there is nothing to choose.
    if (theirs === keyOf(this.#content)) this.#take(prescription, this.#content);
    else if (!this.#dirty) this.#replace(prescription);
    else this.#stale = prescription;
  }

  #choose(pick: (mine: DraftContent, theirs: DraftContent) => DraftContent): void {
    const theirs = this.#stale;
    if (theirs === null) return;
    this.#stale = null;
    this.#take(theirs, pick(this.#content, this.#contentOf(theirs)));
    this.#schedule(true);
    this.#publish();
  }

  #replace(prescription: Prescription): void {
    this.#take(prescription, this.#withBlank(this.#content, this.#contentOf(prescription)));
  }

  /** A free line without words was never sent: it stays, after the saved ones. */
  #withBlank({ lines }: DraftContent, saved = this.#content): DraftContent {
    const ids = new Set(saved.lines.map((l) => l.id));
    const blank = lines.filter((l) => inputOf(l) === null && !ids.has(l.id));
    return { ...saved, lines: [...saved.lines, ...blank] };
  }

  /** The server's version is what the next save goes over; `content` is what is on the screen. */
  #take(prescription: Prescription, content: DraftContent): void {
    this.#content = content;
    this.#taken += 1;
    this.#version = prescription.version;
    this.#savedAt = prescription.updatedAt;
    this.#savedKey = keyOf(draftOfServer(prescription));
    this.#takeChecks(prescription);
  }

  #takeChecks(prescription: Prescription): void {
    this.#checks = checksOf(prescription);
    this.#summary = prescription.safety;
    this.#content = withDrugsOf(this.#content, prescription);
  }

  #contentOf(prescription: Prescription): DraftContent {
    const marks = new Map<string, LineMark | null>(this.#content.lines.map((l) => [l.id, l.mark]));
    return draftOfServer(prescription, marks);
  }

  // ---- What the screen draws ----

  #state(): DraftState {
    if (this.#refused !== null) return { kind: 'refused', ...this.#refused };
    if (this.#stale !== null) return { kind: 'stale' };
    if (this.#waiting) return { kind: 'waiting' };
    if (this.#running !== null && this.#command !== null) return { kind: 'saving' };
    if (this.#dirty) return { kind: 'unsaved' };
    if (this.#hasBlank) return { kind: 'incomplete' };
    return { kind: 'saved', at: this.#savedAt };
  }

  #draw(): DraftView {
    return {
      ...this.#content,
      state: this.#state(),
      checks: this.#checks,
      summary: this.#summary,
      taken: this.#taken,
      theirs:
        this.#stale === null
          ? null
          : { content: this.#contentOf(this.#stale), at: this.#stale.updatedAt },
    };
  }

  #publish(): void {
    this.#view = this.#draw();
    for (const listener of this.#listeners) listener();
  }
}
