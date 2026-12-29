// What a person asks to be written on a mouth, and where they stand (the contract's `ToothCommand`).
import type { CommandKind, DentitionValues, DiagnosisValues, Role, ToothValues } from './events.ts';
import type { Item } from './items.ts';
import type { Area } from './teeth.ts';

export interface Part {
  /** Made by the client, so that a later command can name the record before the answer came. */
  readonly recordId: string;
  readonly tooth: number | null;
  readonly beside: boolean;
  readonly area: Area | null;
  readonly role: Role | null;
}
/** What can be said of a record and changed later. */
export type Said = Pick<
  ToothValues,
  'status' | 'surfaces' | 'detail' | 'detailText' | 'reason' | 'reasonText' | 'referred' | 'doneOn'
>;
interface Common {
  readonly commandId: string;
  /** The versions of the teeth it was made on; `0`: the whole mouth. */
  readonly baseVersions: ReadonlyMap<number, number>;
  /** Commands of this device it was made after: on their teeth, their result is its base. */
  readonly after: readonly string[];
  /** The records the person saw would end. */
  readonly ends: readonly string[];
}
export type Command = Common &
  (
    | {
        readonly kind: 'add';
        readonly item: Item;
        readonly said: Partial<Said>;
        readonly parts: readonly Part[];
        /** The bridge, whose units are the parts. */
        readonly groupId: string | null;
      }
    | { readonly kind: 'change'; readonly recordId: string; readonly said: Partial<Said> }
    | { readonly kind: 'mark_done'; readonly recordId: string; readonly doneOn: string | null }
    | { readonly kind: 'mark_wrong'; readonly recordId: string; readonly reason: string }
    | { readonly kind: 'remove'; readonly recordId: string }
    | { readonly kind: 'set_aside'; readonly recordId: string }
    | { readonly kind: 'undo'; readonly recordId: string }
    | {
        readonly kind: 'note';
        readonly recordId: string;
        readonly tooth: number;
        readonly text: string;
      }
    | {
        readonly kind: 'diagnosis';
        readonly recordId: string;
        readonly tooth: number;
        readonly diagnosis: DiagnosisValues;
      }
    | { readonly kind: 'dentition'; readonly recordId: string; readonly teeth: DentitionValues }
    /** What stays of what two merged charts disagree on; `tooth` null: of the whole mouth. */
    | {
        readonly kind: 'settle';
        readonly recordId: string;
        readonly tooth: number | null;
        readonly keep: readonly string[];
      }
  );
export type CommandOf<K extends CommandKind> = Extract<Command, { kind: K }>;

export interface Context {
  /** The draft it is written in, and its calendar day in its branch. */
  readonly visit: { readonly id: string; readonly day: string };
  readonly today: string;
  /** `assistant`: writes for the dentist (`dental.chart.assist`). */
  readonly by: 'dentist' | 'assistant';
  /** A new event's id. */
  readonly newId: () => string;
}
