// The commands of a request on the dental chart, decided one after the other in memory (spec B-01a
// criteria 12–16; slice B-01-02): each is a repeat of one made before, refused, or becomes events on
// which the next is decided. The rules are @shifa/dental-chart's; here is what only the server knows.
import type { ToothCommand } from '@shifa/contracts';
import type { ClinicalCommandResult, clinicalCommand } from '@shifa/db';
import {
  type Command,
  type Context,
  decide,
  type Mouth,
  type Refusal,
  type Said,
  type ToothEvent,
  versionKey,
} from '@shifa/dental-chart';

export type RefusalCode = Refusal['code'] | 'earlier_refused' | 'visit_signed' | 'command_id_taken';
export interface Refused {
  readonly code: RefusalCode;
  readonly reason?: Extract<Refusal, { code: 'impossible' }>['reason'];
  readonly tooth?: number;
  readonly teeth?: readonly number[];
  readonly recordIds?: readonly string[];
}
export interface Decided {
  readonly commandId: string;
  /** The teeth it wrote on, with nothing refused. */
  readonly teeth: readonly number[];
  readonly refused: Refused | null;
  /** Answered as the first time: nothing is written now. */
  readonly repeat: boolean;
}

function must<T>(value: T | undefined): T {
  // The contract refuses a command without the fields of its kind.
  if (value === undefined) throw new Error('a tooth command without a field of its kind');
  return value;
}

/** Only what was sent: a change leaves the rest as it is. */
function saidOf(c: ToothCommand): Partial<Said> {
  const { status, surfaces, detail, detailText, reason, reasonText, referred, doneOn } = c;
  return {
    ...(status === undefined ? {} : { status }),
    ...(surfaces === undefined ? {} : { surfaces }),
    ...(detail === undefined ? {} : { detail }),
    ...(detailText === undefined ? {} : { detailText }),
    ...(reason === undefined ? {} : { reason }),
    ...(reasonText === undefined ? {} : { reasonText }),
    ...(referred === undefined ? {} : { referred }),
    ...(doneOn === undefined ? {} : { doneOn }),
  };
}

export function commandOf(c: ToothCommand): Command {
  const common = {
    commandId: c.commandId,
    baseVersions: new Map(c.baseVersions.map((v) => [v.tooth, v.version] as const)),
    after: c.after,
    ends: c.ends,
  };
  const { kind } = c;
  if (kind === 'add') {
    const { item, parts, groupId } = c;
    return {
      ...common,
      kind,
      item: must(item),
      said: saidOf(c),
      parts: must(parts),
      groupId: groupId ?? null,
    };
  }
  const recordId = must(c.recordId);
  if (kind === 'change') return { ...common, kind, recordId, said: saidOf(c) };
  if (kind === 'mark_done') return { ...common, kind, recordId, doneOn: c.doneOn ?? null };
  if (kind === 'mark_wrong') return { ...common, kind, recordId, reason: must(c.wrongReason) };
  if (kind === 'remove' || kind === 'undo') return { ...common, kind, recordId };
  if (kind === 'dentition') {
    const teeth = { dentition: must(c.dentition), milkTeeth: must(c.milkTeeth) };
    return { ...common, kind, recordId, teeth };
  }
  const [tooth, text] = [must(c.tooth), must(c.text)];
  if (kind === 'note') return { ...common, kind, recordId, tooth, text };
  return { ...common, kind, recordId, tooth, diagnosis: { kind: must(c.diagnosisKind), text } };
}

/** The ids of the records a command makes. */
export const newRecords = (c: ToothCommand): string[] => {
  if (c.kind === 'add') return (c.parts ?? []).map((p) => p.recordId);
  const makes = c.kind === 'note' || c.kind === 'diagnosis' || c.kind === 'dentition';
  return makes && c.recordId !== undefined ? [c.recordId] : [];
};

/** The most ids a kept refusal names: its row holds 4 KB. */
const NAMED = 80;
type Held = typeof clinicalCommand.$inferSelect;

/** What is kept of a command, for its repeat. */
export function keptResult(body: string, { teeth, refused }: Decided): ClinicalCommandResult {
  if (!refused) return { body, teeth };
  const { recordIds, ...rest } = refused;
  return { body, refused: { ...rest, ...(recordIds && { recordIds: recordIds.slice(0, NAMED) }) } };
}

/** A refusal about the person, the visit or another command may pass later: it is not kept. */
const PASSING: readonly RefusalCode[] = [
  'earlier_refused',
  'visit_signed',
  'command_id_taken',
  'forbidden',
];
export const isKept = ({ repeat, refused }: Decided) =>
  !repeat && !(refused && PASSING.includes(refused.code));

export interface Batch {
  readonly commands: readonly ToothCommand[];
  /** The keyed hash of a command as it was sent. */
  readonly hashOf: (command: ToothCommand) => string;
  /** The commands made before with an id of these, or one they were made after. */
  readonly held: ReadonlyMap<string, Held>;
  /** The record ids the clinic has already. */
  readonly taken: ReadonlySet<string>;
  readonly visitId: string;
  readonly userId: string;
  readonly isDraft: boolean;
  readonly context: Context;
}

function repeated(held: Held, command: ToothCommand, batch: Batch): Decided {
  const { commandId } = command;
  const same =
    held.kind === 'teeth_write' &&
    held.targetId === batch.visitId &&
    held.userId === batch.userId &&
    held.result.body === batch.hashOf(command);
  const { teeth = [], refused } = held.result;
  if (!same) return { commandId, teeth: [], refused: { code: 'command_id_taken' }, repeat: true };
  return { commandId, teeth, refused: refused ? (refused as Refused) : null, repeat: true };
}

/** Each command's answer, in order, and the events to be written. */
export function decideAll(
  start: Mouth,
  batch: Batch,
): { decided: Decided[]; events: ToothEvent[] } {
  const { held, taken, context } = batch;
  const decided = new Map<string, Decided>();
  const events: ToothEvent[] = [];
  let mouth = start;
  const passed = (id: string) => {
    const now = decided.get(id);
    if (now) return now.refused === null;
    const before = held.get(id);
    return before?.kind === 'teeth_write' && before.result.refused === undefined;
  };
  for (const command of batch.commands) {
    const { commandId } = command;
    const before = held.get(commandId);
    const no = (refused: Refused): void => {
      decided.set(commandId, { commandId, teeth: [], refused, repeat: false });
    };
    if (before) {
      decided.set(commandId, repeated(before, command, batch));
      continue;
    }
    if (!batch.isDraft) {
      no({ code: 'visit_signed' });
      continue;
    }
    if (!command.after.every(passed)) {
      no({ code: 'earlier_refused' });
      continue;
    }
    const known = new Set(mouth.events.map((e) => e.recordId));
    // Of another chart of the clinic: said as of one used here, and nothing more of it.
    if (newRecords(command).some((id) => taken.has(id) && !known.has(id))) {
      no({ code: 'impossible', reason: 'id_taken' });
      continue;
    }
    const outcome = decide(mouth, commandOf(command), context);
    if ('refused' in outcome) {
      no(outcome.refused);
      continue;
    }
    mouth = outcome.mouth;
    events.push(...outcome.events);
    decided.set(commandId, { commandId, teeth: outcome.teeth, refused: null, repeat: false });
  }
  return { decided: [...decided.values()], events };
}

/** The teeth a refusal is about; `0`: the areas and the dentition. */
export function refusedTeeth({ tooth, teeth = [] }: Refused): number[] {
  return [...teeth, ...(tooth === undefined ? [] : [versionKey({ tooth })])];
}
