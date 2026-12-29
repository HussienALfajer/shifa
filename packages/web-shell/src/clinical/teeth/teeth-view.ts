// What a page shows of the teeth it records on (slice B-01-05), as its saver draws it.
import type { Mouth, ToothEvent } from '@shifa/dental-chart';
import type { KeptClash } from './clash.ts';
import type { Fact, MouthRead, VisitFact } from './server-mouth.ts';
import type { KeptRefusal } from './teeth-saver.ts';

export interface Clash extends KeptClash {
  /** Who else wrote on the teeth; null: no longer a member. */
  readonly by: readonly (string | null)[];
  /** What they wrote, in its order. */
  readonly theirs: readonly ToothEvent[];
}

export type TeethState =
  | { kind: 'saved'; at: string | null }
  | { kind: 'sending' | 'waiting' | 'conflict' | 'refused'; count: number }
  | { kind: 'closed'; code: string; count: number };
export type TeethEnd = 'saved' | 'conflict' | 'refused' | 'failed';

export interface TeethView {
  /** With what waits; null until the mouth was read. */
  readonly mouth: Mouth | null;
  /** As it was read last: the day, who writes, the diagnoses. */
  readonly read: MouthRead | null;
  /** Of each event, who wrote it and when: the server's, and what waits here. */
  readonly facts: ReadonlyMap<string, Fact>;
  readonly visits: ReadonlyMap<string, VisitFact>;
  readonly state: TeethState;
  readonly clashes: readonly Clash[];
  readonly refusals: readonly KeptRefusal[];
  readonly canUndo: boolean;
}
