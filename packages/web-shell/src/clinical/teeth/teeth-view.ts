// What a page shows of the teeth it records on (slice B-01-05), as its saver draws it.
import type { Schemas } from '@shifa/api-client-ts';
import type { Area, Mouth, Refusal, ToothEvent } from '@shifa/dental-chart';
import type { KeptClash } from './clash.ts';
import type { Draft, Queued } from './command.ts';
import type { Fact, MouthRead, VisitFact } from './server-mouth.ts';

export type TeethAnswer =
  | { kind: 'answered'; result: Schemas['WriteTeethResult'] }
  /** Nothing about the teeth was said: it goes again. */
  | { kind: 'none' }
  /** One of them is not what the server can read: the others still go. */
  | { kind: 'unreadable' }
  /** This visit takes nothing more from this member. */
  | { kind: 'refused'; code: string };

/** One the server refused for good: told until it was read. */
export interface KeptRefusal {
  readonly commandId: string;
  readonly code: Schemas['ToothRefusalCode'];
  readonly reason: Schemas['ToothImpossible'] | null;
  readonly tooth: number | null;
  readonly teeth: readonly number[];
  readonly draft: Draft;
}
/** How the consent to a work stands, and since which day; the day is null where there is none. */
export interface AskedConsent {
  readonly word: Schemas['ConsentStanding'];
  readonly on: string | null;
  /** Which consent it needs, where the server was asked. */
  readonly kind?: Schemas['ConsentKind'] | undefined;
}
/** Work that is not recorded before the dentist has answered what it is charged as (B-02-08), that its
 * consent is not in order (B-02-10), or both. */
export interface AskedWork {
  readonly commandId: string;
  readonly draft: Draft;
  readonly teeth: readonly number[];
  /** Of work on no tooth; null: on teeth, or on the whole mouth without saying so. */
  readonly area: Area | null;
  /** Null: nothing is asked of a consent. */
  readonly consent: AskedConsent | null;
  /** Empty: nothing is asked of its charge. */
  readonly treatments: readonly Schemas['ToothChargeOption'][];
  /** An answer was given, and what it named is not to be had any more. */
  readonly again: boolean;
}
/** What became of the money and of the consent of a command, as the server said it. */
export interface Charged {
  readonly kind: Draft['kind'];
  /** The record it was said by. */
  readonly recordId: string;
  readonly charges: readonly Schemas['AppliedToothCharge'][];
  /** Of work whose consent was not in order, as it is kept. */
  readonly consent: Schemas['ConsentStanding'] | null;
}
/** What the server does not have, as the device keeps it. */
export interface KeptTeeth {
  readonly queue: readonly Queued[];
  readonly clashes: readonly KeptClash[];
  readonly refused: readonly KeptRefusal[];
}

export type Written =
  | { readonly done: Queued; readonly ended: readonly string[] }
  | { readonly refused: Refusal }
  /** Teeth on which a choice is waited for. */
  | { readonly held: readonly number[] };
export type Checked =
  /** It can be; `ends`: what it would end, to be named by who writes it. */
  { readonly ends: readonly string[] } | Exclude<Written, { readonly done: Queued }>;
export type Undone = { readonly undone: Queued } | { readonly refused: Refusal } | null;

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
  /** The first one is asked; the rest wait behind it. */
  readonly asks: readonly AskedWork[];
  /** By command: of this page alone, since it was opened. */
  readonly charged: ReadonlyMap<string, Charged>;
  /** The work that waits here, by its command. */
  readonly works: ReadonlySet<string>;
  /** Those of it that went on without a consent. */
  readonly wentOn: ReadonlySet<string>;
}

export interface TeethSaverOptions {
  visitId: string;
  /** Who writes here, by the name that is shown; asked for when it may not have come yet. */
  me: string | (() => string);
  send: (body: Schemas['WriteTeethRequest']) => Promise<TeethAnswer>;
  /** The visit after an answer that wrote on it. */
  onVisit?: (visit: Schemas['WriteTeethResult']['visit']) => void;
  /** A question about a charge or a consent can be shown now; without it none is ever asked. */
  asks?: () => boolean;
  /** Something was put on the visit's account, or taken off it. */
  onCharged?: () => void;
}
