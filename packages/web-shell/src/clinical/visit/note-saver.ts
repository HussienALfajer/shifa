// The draft note being written, apart from React (slice A-07-11; spec A-07 criteria 7, 31, 34; the
// screen contract's «يُحفظ…» and conflict rows). One saver per open visit:
// * it saves itself 1.5 s after typing stops, and at the latest 10 s after the first unsaved letter;
// * one save at a time, of the changed sections only, each over the version it was typed on;
// * a save without an answer is sent again as it was (same `commandId`) before anything newer, so a
//   save that did land is never written twice nor taken for another device's change;
// * a section changed elsewhere keeps both texts until the doctor picks one; the others stay saved;
// * a copied text keeps its mark until its first edit, which clears it on the server too.
// What is not saved is kept on the device by `device/open-note.ts` (A-07-16): `kept()` says what,
// `restore()` takes it back as it was typed, over the versions it was typed on.
import type { Schemas } from '@shifa/api-client-ts';

export type NoteSource = Schemas['SectionCopiedFrom'];
export type SavedText = Schemas['VisitSection'];
export type NoteConflict = Schemas['VisitConflict'];
export type SaveBody = Schemas['SaveNoteRequest'];

export const NOTE_TIMES = { quietMs: 1500, longestMs: 10_000, retryMs: 4000, retryMaxMs: 30_000 };

/** What the server answered to a save. */
export type SaveAnswer =
  | { kind: 'saved'; sections: SavedText[]; version: number; at: string }
  | { kind: 'conflict'; sections: SavedText[]; conflicts: NoteConflict[] }
  /** Nothing came back, or the server failed: the same save goes again. */
  | { kind: 'none' }
  /** A copied text that is no longer the one it was copied from. */
  | { kind: 'not_copied' }
  | { kind: 'refused'; code: string };

/** One section as the screen draws it. */
export interface NoteDraft {
  linkId: string;
  text: string;
  /** Where the text was copied from, until its first edit. */
  copiedFrom: NoteSource | null;
  /** The text the copy replaced; null once there is nothing to go back to. */
  beforeCopy: string | null;
  /** What another device saved meanwhile: the doctor keeps one of the two. */
  conflict: NoteConflict['server'] | null;
  /** These words are not on the server. */
  unsaved: boolean;
}

export type SaveState =
  | { kind: 'saved'; at: string }
  | { kind: 'unsaved' }
  | { kind: 'saving' }
  | { kind: 'conflict' }
  /** No answer yet; it is tried again by itself. */
  | { kind: 'waiting' }
  /** The server takes no more of this note (signed elsewhere, handed over, a lost permission). */
  | { kind: 'refused'; code: string };

export interface NoteView {
  sections: readonly NoteDraft[];
  state: SaveState;
}

/** How a flush ended. */
export type Flushed = 'saved' | 'conflict' | 'failed';

interface Held {
  text: string;
  version: number;
  copiedFrom: NoteSource | null;
}

interface Section extends Omit<NoteDraft, 'unsaved'> {
  held: Held;
}

/** What the server has not taken: the words, what they were typed over, a save without an answer. */
export interface KeptNote {
  sections: { linkId: string; text: string; copiedFrom: NoteSource | null; held: Held }[];
  command: SaveBody | null;
}

const sourceId = (source: NoteSource | null) => source?.visitId ?? null;

const changed = (s: Section) =>
  s.conflict === null &&
  (s.text !== s.held.text || sourceId(s.copiedFrom) !== sourceId(s.held.copiedFrom));

/** The save moved a section on. */
const wrote = (command: SaveBody, saved: readonly SavedText[]) =>
  command.sections.some(
    (c) => (saved.find((s) => s.linkId === c.linkId)?.version ?? 0) > c.baseVersion,
  );

export interface SaverOptions {
  sections: readonly SavedText[];
  updatedAt: string;
  send: (body: SaveBody) => Promise<SaveAnswer>;
  newId?: () => string;
}

export class NoteSaver {
  #sections: Section[];
  #savedAt: string;
  readonly #send: SaverOptions['send'];
  readonly #newId: () => string;
  /** The save on its way, or without an answer yet. */
  #command: SaveBody | null = null;
  #running: Promise<Flushed> | null = null;
  /** The save on its way goes on until nothing typed is left (`flush`). */
  #toTheEnd = false;
  #waiting = false;
  #open = true;
  #refused: string | null = null;
  #retry = NOTE_TIMES.retryMs;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #firstUnsavedAt: number | null = null;
  readonly #listeners = new Set<() => void>();
  readonly #own = new Set<number>();
  #view: NoteView;

  constructor({ sections, updatedAt, send, newId }: SaverOptions) {
    this.#sections = sections.map((s) => ({
      linkId: s.linkId,
      text: s.text,
      copiedFrom: s.copiedFrom,
      beforeCopy: null,
      conflict: null,
      held: { text: s.text, version: s.version, copiedFrom: s.copiedFrom },
    }));
    this.#savedAt = updatedAt;
    this.#send = send;
    this.#newId = newId ?? (() => crypto.randomUUID());
    this.#view = this.#draw();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  view = (): NoteView => this.#view;

  /** Something typed here has not reached the server. */
  get unsaved(): boolean {
    return this.#command !== null || this.#sections.some((s) => changed(s) || s.conflict !== null);
  }

  /** The last save the server told of. */
  get savedAt(): string {
    return this.#savedAt;
  }

  /** What is to be kept on the device now; null when the server has everything. */
  kept(): KeptNote | null {
    if (!this.unsaved) return null;
    const sections = this.#sections
      .filter((s) => changed(s) || s.conflict !== null || this.#sends(s.linkId))
      .map(({ linkId, text, copiedFrom, held }) => ({ linkId, text, copiedFrom, held }));
    return { sections, command: this.#command };
  }

  /**
   * Takes back what the device kept. The words go over the versions they were typed on, so one that
   * changed elsewhere since is a conflict; what is being typed here already stays, after them.
   */
  restore({ sections, command }: KeptNote): void {
    const kept = new Map(sections.map((s) => [s.linkId, s]));
    const free = this.#command === null && this.#running === null;
    const next = this.#sections.map((s) => {
      const was = kept.get(s.linkId);
      if (!was || was.text === s.text || (changed(s) && s.text.includes(was.text))) return s;
      if (changed(s) || s.conflict !== null)
        return { ...s, text: `${was.text}\n${s.text}`, copiedFrom: null, beforeCopy: null };
      return { ...s, text: was.text, copiedFrom: was.copiedFrom, beforeCopy: null, held: was.held };
    });
    const again = free && command !== null;
    if (!again && next.every((s) => this.#sections.includes(s))) return;
    this.#sections = next;
    // It may have landed: the same command again says so, also when its words were taken back since.
    if (again) this.#command = command;
    this.#firstUnsavedAt ??= Date.now();
    this.#publish();
  }

  get busy(): boolean {
    return this.#running !== null;
  }

  /**
   * True once for the version one of these saves made: its own signal needs no new read of the
   * visit (each read is audited).
   */
  takeOwn(version: number): boolean {
    return this.#own.delete(version);
  }

  /** Another write of this screen made this version of the visit. */
  made(version: number): void {
    this.#own.add(version);
  }

  /** Signals may have been missed: every later one counts as another device's. */
  forgetOwn(): void {
    this.#own.clear();
  }

  edit(linkId: string, text: string): void {
    this.#change(linkId, (s) =>
      text === s.text ? s : { ...s, text, copiedFrom: null, beforeCopy: null },
    );
  }

  copy(linkId: string, text: string, copiedFrom: NoteSource): void {
    this.#change(linkId, (s) => ({ ...s, text, copiedFrom, beforeCopy: s.text }));
  }

  undoCopy(linkId: string): void {
    this.#change(linkId, (s) =>
      s.beforeCopy === null ? s : { ...s, text: s.beforeCopy, copiedFrom: null, beforeCopy: null },
    );
  }

  keepMine(linkId: string): void {
    this.#change(linkId, (s) =>
      s.conflict === null ? s : { ...s, conflict: null, held: heldOf(s.conflict) },
    );
    void this.flush();
  }

  keepServer(linkId: string): void {
    this.#change(linkId, (s) =>
      s.conflict === null
        ? s
        : {
            ...s,
            text: s.conflict.text,
            copiedFrom: null,
            beforeCopy: null,
            conflict: null,
            held: heldOf(s.conflict),
          },
    );
  }

  /** A newer read of the visit: taken by the sections without unsaved text, never over one. */
  adopt(sections: readonly SavedText[], updatedAt: string): void {
    const read = new Map(sections.map((s) => [s.linkId, s]));
    this.#sections = this.#sections.map((s) => {
      const next = read.get(s.linkId);
      if (!next || next.version < s.held.version) return s;
      const held = { text: next.text, version: next.version, copiedFrom: next.copiedFrom };
      if (s.conflict !== null) {
        if (next.version <= s.conflict.version) return s;
        return next.text === s.text
          ? { ...s, conflict: null, held }
          : { ...s, conflict: { ...s.conflict, text: next.text, version: next.version } };
      }
      const mine = changed(s);
      if (next.text === s.text)
        return { ...s, held, copiedFrom: mine && s.copiedFrom === null ? null : next.copiedFrom };
      // Typed over meanwhile: left as it is, and the save answers the conflict.
      if (mine || this.#sends(s.linkId)) return s;
      return { ...s, text: next.text, copiedFrom: next.copiedFrom, beforeCopy: null, held };
    });
    if (Date.parse(updatedAt) > Date.parse(this.#savedAt)) this.#savedAt = updatedAt;
    this.#publish();
  }

  /** Saves everything typed now, and says how it ended. */
  async flush(): Promise<Flushed> {
    this.#stopTimer();
    for (;;) {
      this.#toTheEnd = true;
      const end = await this.#save();
      // Joined a timed save at its very end: what that one left goes now.
      if (end !== 'saved' || !this.#sections.some(changed)) return end;
    }
  }

  /** One save of what is typed now; what is typed meanwhile waits for its own pause in typing. */
  #save(): Promise<Flushed> {
    this.#running ??= this.#run().finally(() => {
      this.#running = null;
      this.#toTheEnd = false;
      this.#publish();
      if (this.#waiting) this.#later(this.#backoff());
      else if (this.#timer === null && this.#sections.some(changed))
        this.#later(NOTE_TIMES.quietMs);
    });
    return this.#running;
  }

  /** Back online: what waits goes now. */
  wake(): void {
    if (this.unsaved && this.#refused === null) {
      this.#retry = NOTE_TIMES.retryMs;
      void this.flush();
    }
  }

  /** Runs while the visit is open; the answer stops every later save but the one on its way. */
  open(): () => void {
    this.#open = true;
    return () => {
      this.#open = false;
      this.#stopTimer();
    };
  }

  async #run(): Promise<Flushed> {
    for (;;) {
      if (this.#refused !== null) return 'failed';
      const again = this.#command !== null;
      const command = (this.#command ??= this.#build());
      this.#firstUnsavedAt = null;
      if (command === null) return this.#end();
      this.#waiting = false;
      this.#publish();
      const answer = await this.#send(command);
      if (answer.kind === 'none') {
        this.#waiting = true;
        return 'failed';
      }
      this.#command = null;
      this.#retry = NOTE_TIMES.retryMs;
      if (answer.kind === 'refused') {
        this.#refused = answer.code;
        return 'failed';
      }
      if (answer.kind === 'not_copied') {
        // The mark goes, the text stays: it is the doctor's own from here on.
        const sent = new Set(command.sections.flatMap((s) => (s.copiedFrom ? [s.linkId] : [])));
        this.#sections = this.#sections.map((s) =>
          sent.has(s.linkId) ? { ...s, copiedFrom: null } : s,
        );
        continue;
      }
      this.#take(command, answer.sections);
      if (answer.kind === 'saved') {
        // Only a version this save surely made: an answer repeated after a lost one, or to a save
        // that wrote nothing, names the visit's version now, which may be another device's.
        if (!again && wrote(command, answer.sections)) this.#own.add(answer.version);
        this.#savedAt = answer.at;
      } else this.#conflicts(answer.conflicts);
      if (!this.#toTheEnd) return this.#end();
    }
  }

  #end(): Flushed {
    return this.#sections.some((s) => s.conflict !== null) ? 'conflict' : 'saved';
  }

  #build(): SaveBody | null {
    const sections = this.#sections.filter(changed).map((s) => ({
      linkId: s.linkId,
      text: s.text,
      baseVersion: s.held.version,
      ...(sourceId(s.copiedFrom) === sourceId(s.held.copiedFrom) && s.copiedFrom === null
        ? {}
        : { copiedFrom: sourceId(s.copiedFrom) }),
    }));
    if (sections.length === 0) return null;
    return { commandId: this.#newId(), deviceTime: new Date().toISOString(), sections };
  }

  /** The saved sections are what is held now; what was typed since stays typed. */
  #take(command: SaveBody, saved: readonly SavedText[]): void {
    const answers = new Map(saved.map((s) => [s.linkId, s]));
    this.#sections = this.#sections.map((s) => {
      const answer = answers.get(s.linkId);
      if (!answer || answer.version < s.held.version) return s;
      const sent = command.sections.find((c) => c.linkId === s.linkId)?.text;
      const held = {
        text: answer.text,
        version: answer.version,
        copiedFrom: answer.copiedFrom,
      };
      return s.text === sent && s.copiedFrom !== null
        ? { ...s, held, copiedFrom: answer.copiedFrom }
        : { ...s, held };
    });
  }

  #conflicts(found: readonly NoteConflict[]): void {
    const by = new Map(found.map((c) => [c.linkId, c.server]));
    this.#sections = this.#sections.map((s) => {
      const server = by.get(s.linkId);
      if (!server) return s;
      // The same words on both devices are no conflict.
      return server.text === s.text
        ? { ...s, conflict: null, held: heldOf(server), copiedFrom: null }
        : { ...s, conflict: server };
    });
  }

  #sends(linkId: string): boolean {
    return this.#command?.sections.some((s) => s.linkId === linkId) === true;
  }

  #change(linkId: string, change: (section: Section) => Section): void {
    this.#sections = this.#sections.map((s) => (s.linkId === linkId ? change(s) : s));
    if (this.#sections.some(changed)) {
      this.#firstUnsavedAt ??= Date.now();
      const left = this.#firstUnsavedAt + NOTE_TIMES.longestMs - Date.now();
      // While waiting for the network the retry's own time stands.
      if (!this.#waiting) this.#later(Math.max(0, Math.min(NOTE_TIMES.quietMs, left)));
    }
    this.#publish();
  }

  #backoff(): number {
    const wait = this.#retry;
    this.#retry = Math.min(wait * 2, NOTE_TIMES.retryMaxMs);
    return wait;
  }

  #later(ms: number): void {
    this.#stopTimer();
    if (!this.#open || this.#refused !== null) return;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.#save();
    }, ms);
  }

  #stopTimer(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
  }

  #state(): SaveState {
    if (this.#refused !== null) return { kind: 'refused', code: this.#refused };
    if (this.#sections.some((s) => s.conflict !== null)) return { kind: 'conflict' };
    if (this.#waiting) return { kind: 'waiting' };
    if (this.#running !== null && this.#command !== null) return { kind: 'saving' };
    if (this.#sections.some(changed)) return { kind: 'unsaved' };
    return { kind: 'saved', at: this.#savedAt };
  }

  #draw(): NoteView {
    return {
      state: this.#state(),
      sections: this.#sections.map(({ held, ...section }) => ({
        ...section,
        unsaved: section.conflict !== null || section.text !== held.text,
      })),
    };
  }

  #publish(): void {
    this.#view = this.#draw();
    for (const listener of this.#listeners) listener();
  }
}

const heldOf = (server: NoteConflict['server']): Held => ({
  text: server.text,
  version: server.version,
  copiedFrom: null,
});
