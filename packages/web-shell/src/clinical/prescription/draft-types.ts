// What passes between the draft's saver, the server's answers and the screen (slice A-08-06).
import type { Schemas } from '@shifa/api-client-ts';
import type { DraftContent, LineSafety, Prescription, ServerLine } from './model.ts';

export type DraftAnswer =
  | { kind: 'saved'; prescription: Prescription }
  | { kind: 'stale'; prescription: Prescription }
  /** Nothing came back, or not a word about the draft: the same save goes again. */
  | { kind: 'none' }
  /** `closed`: it takes no more changes; otherwise the content was refused, and may be mended. */
  | { kind: 'refused'; closed: boolean };

export type AckAnswer =
  | { kind: 'done'; line: ServerLine; version: number; at: string }
  | { kind: 'stale'; prescription: Prescription }
  /** The line meets no allergy any more: the draft is read again. */
  | { kind: 'nothing' }
  | { kind: 'failed' };

export type DraftState =
  | { kind: 'saved'; at: string }
  | { kind: 'unsaved' }
  | { kind: 'saving' }
  /** All is saved but free text whose instruction is still empty. */
  | { kind: 'incomplete' }
  | { kind: 'stale' }
  | { kind: 'waiting' }
  | { kind: 'refused'; closed: boolean };

export interface DraftView extends DraftContent {
  state: DraftState;
  /** The check of each line the server has seen, as it last answered. */
  checks: ReadonlyMap<string, LineSafety>;
  summary: Prescription['safety'];
  /** How many times a version from elsewhere was taken: what came before it is not gone back to. */
  taken: number;
  /** The version saved elsewhere, until one is chosen. */
  theirs: { content: DraftContent; at: string } | null;
}

/**
 * What a reason answers: which allergies the drug meets, each as it was recorded when the doctor
 * read it. The server compares it with the chart, and refuses a reason given for older words.
 */
export type Seen = Schemas['SeenSafety'];
export const seenOf = (safety: LineSafety): Seen => ({
  state: safety.state,
  allergies: safety.allergies.map(({ historyItemId, revision }) => ({ historyItemId, revision })),
});
export const metBy = (safety: LineSafety | undefined): string | null =>
  safety === undefined ? null : JSON.stringify(seenOf(safety));

export const checksOf = ({ lines }: Pick<Prescription, 'lines'>): ReadonlyMap<string, LineSafety> =>
  new Map(lines.map((l) => [l.id, l.safety]));
