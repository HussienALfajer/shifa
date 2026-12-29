// What the open note is made of (`note-saver.ts`): its sections as they are typed and as the server holds
// them, what is kept on the device, and the pure rules between them.
import type { Schemas } from '@shifa/api-client-ts';

export type NoteSource = Schemas['SectionCopiedFrom'];
export type SavedText = Schemas['VisitSection'];
export type NoteConflict = Schemas['VisitConflict'];
export type SaveBody = Schemas['SaveNoteRequest'];
/** A tooth record whose line is in a section, as it was then. */
export type Noted = Schemas['NotedToothRecord'];
export type InNote = Schemas['DentalInNote'];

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
  /** The tooth records whose lines were added to it. */
  noted: readonly Noted[];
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

export interface Held {
  text: string;
  version: number;
  copiedFrom: NoteSource | null;
  noted: readonly Noted[];
}
/** `noted` is not there in what an earlier version kept. */
export type KeptHeld = Omit<Held, 'noted'> & { noted?: readonly Noted[] | undefined };

export interface Section extends Omit<NoteDraft, 'unsaved'> {
  held: Held;
  /** Named by the text the copy replaced. */
  beforeNoted: readonly Noted[];
}

/** What the server has not taken: the words, what they were typed over, a save without an answer. */
export interface KeptNote {
  sections: {
    linkId: string;
    text: string;
    copiedFrom: NoteSource | null;
    noted?: readonly Noted[] | undefined;
    held: KeptHeld;
  }[];
  command: SaveBody | null;
}

export const sourceId = (source: NoteSource | null) => source?.visitId ?? null;

export const keyOf = (noted: readonly Noted[]) =>
  noted
    .map((n) => `${n.recordId} ${String(n.version)}`)
    .toSorted()
    .join();
export const sameNoted = (a: readonly Noted[], b: readonly Noted[]) =>
  a === b || keyOf(a) === keyOf(b);
/** The later line of a record takes the place of the one before it. */
export const withNoted = (old: readonly Noted[], more: readonly Noted[]): Noted[] => [
  ...old.filter((o) => !more.some((m) => m.recordId === o.recordId)),
  ...more,
];
export const notedIn = (all: readonly InNote[], linkId: string): Noted[] =>
  all.flatMap((n) => (n.linkId === linkId ? [{ recordId: n.recordId, version: n.version }] : []));

export const changed = (s: Section) =>
  s.conflict === null &&
  (s.text !== s.held.text ||
    sourceId(s.copiedFrom) !== sourceId(s.held.copiedFrom) ||
    !sameNoted(s.noted, s.held.noted));

/** The save moved a section on. */
export const wrote = (command: SaveBody, saved: readonly SavedText[]) =>
  command.sections.some(
    (c) => (saved.find((s) => s.linkId === c.linkId)?.version ?? 0) > c.baseVersion,
  );

export interface SaverOptions {
  sections: readonly SavedText[];
  /** Which tooth records the sections name (`Visit.dentalInNote`). */
  inNote?: readonly InNote[];
  updatedAt: string;
  send: (body: SaveBody) => Promise<SaveAnswer>;
  newId?: () => string;
}

export const heldOf = (server: NoteConflict['server']): Held => ({
  text: server.text,
  version: server.version,
  copiedFrom: null,
  noted: server.dentalRecords,
});

/** What a section reads with these lines after it. */
export const withLines = (text: string, lines: readonly { text: string }[]): string =>
  [...(text.trim() === '' ? [] : [text.trimEnd()]), ...lines.map((l) => l.text)].join('\n');

/** A section as a save sends it. */
export const sentOf = (s: Section): SaveBody['sections'][number] => ({
  linkId: s.linkId,
  text: s.text,
  baseVersion: s.held.version,
  ...(sourceId(s.copiedFrom) === sourceId(s.held.copiedFrom) && s.copiedFrom === null
    ? {}
    : { copiedFrom: sourceId(s.copiedFrom) }),
  // Always named, or the server guesses from the text what of it is still there.
  ...(s.noted.length + s.held.noted.length > 0 ? { dentalRecords: [...s.noted] } : {}),
});
