// The commands of a request on the dental chart, decided one after the other in memory (spec B-01a
// criteria 12–16, 19; slices B-01-02, B-01-03): each is a repeat of one made before, refused, or becomes events on
// which the next is decided. The rules are @shifa/dental-chart's; here is what only the server knows.
import type { ConsentStanding, ToothChargeOption, ToothCommand } from '@shifa/contracts';
import type { ClinicalCommandResult, clinicalCommand } from '@shifa/db';
import {
  type Command,
  type Context,
  type DiagnosisValues,
  decide,
  type Mouth,
  type Refusal,
  type Said,
  type ToothEvent,
  versionKey,
} from '@shifa/dental-chart';
import type { TreatmentWork, WorkKept } from './treatment-work-port.ts';

export type RefusalCode =
  | Refusal['code']
  | 'earlier_refused'
  | 'earlier_missing'
  | 'visit_signed'
  | 'command_id_taken'
  | 'unknown_diagnosis'
  | 'needs_charge'
  | 'needs_consent_answer';
export interface Refused {
  readonly code: RefusalCode;
  readonly reason?: Extract<Refusal, { code: 'impossible' }>['reason'];
  readonly tooth?: number;
  readonly teeth?: readonly number[];
  readonly recordIds?: readonly string[];
  /** With `needs_charge`. */
  readonly treatments?: readonly ToothChargeOption[];
  /** With `needs_consent_answer`, and with `needs_charge` where that is asked too. */
  readonly consent?: { readonly word: ConsentStanding; readonly on: string | null };
}
export interface Decided {
  readonly commandId: string;
  /** The teeth it wrote on, with nothing refused. */
  readonly teeth: readonly number[];
  readonly refused: Refused | null;
  /** Of a refused one, the teeth it was about: what was made after it there follows it. */
  readonly about?: readonly number[] | undefined;
  /** Answered as the first time: nothing is written now. */
  readonly repeat: boolean;
  /** Of a repeat, what its work was charged as and how its consent stood. */
  readonly kept?: WorkKept | undefined;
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

/** What was picked from the list, as the server knows it; undefined: typed, or not a diagnosis. */
export type PickedDiagnosis = Omit<DiagnosisValues, 'code' | 'listVersion'>;

export function commandOf(c: ToothCommand, picked?: PickedDiagnosis): Command {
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
  if (kind === 'remove' || kind === 'set_aside') return { ...common, kind, recordId };
  if (kind === 'undo') return { ...common, kind, recordId };
  if (kind === 'settle') {
    return { ...common, kind, recordId, tooth: c.tooth ?? null, keep: must(c.keep) };
  }
  if (kind === 'dentition') {
    const teeth = { dentition: must(c.dentition), milkTeeth: must(c.milkTeeth) };
    return { ...common, kind, recordId, teeth };
  }
  const tooth = must(c.tooth);
  if (kind === 'note') return { ...common, kind, recordId, tooth, text: must(c.text) };
  const diagnosis = picked
    ? { ...picked, code: must(c.diagnosisCode), listVersion: must(c.listVersion) }
    : { kind: must(c.diagnosisKind), text: must(c.text), code: null, listVersion: null };
  return { ...common, kind, recordId, tooth, diagnosis };
}

/** The ids of the records a command makes. */
export const newRecords = (c: ToothCommand): string[] => {
  if (c.kind === 'add') return (c.parts ?? []).map((p) => p.recordId);
  const makes = ['note', 'diagnosis', 'dentition', 'settle'].includes(c.kind);
  return makes && c.recordId !== undefined ? [c.recordId] : [];
};

/** The most ids a kept refusal names: its row holds 4 KB. */
const NAMED = 80;
/** And the most charges a kept answer names. */
const CHARGES_KEPT = 12;
type Held = typeof clinicalCommand.$inferSelect;

export const NOTHING_KEPT: WorkKept = { charges: [], consent: null };
/** What is kept of a command, for its repeat. */
export function keptResult(
  body: string,
  { teeth, refused, about }: Decided,
  { charges, consent }: WorkKept = NOTHING_KEPT,
): ClinicalCommandResult {
  if (!refused) {
    return {
      ...{ body, teeth },
      ...(charges.length > 0 && { charges: charges.slice(0, CHARGES_KEPT) }),
      ...(consent && { consent }),
    };
  }
  const { code, reason, tooth, teeth: on, recordIds } = refused;
  return {
    body,
    ...(about && { about }),
    // What fits is worked out again when it is asked again: not kept.
    refused: {
      ...{ code, ...(reason && { reason }), ...(tooth !== undefined && { tooth }) },
      ...{ ...(on && { teeth: on }), ...(recordIds && { recordIds: recordIds.slice(0, NAMED) }) },
    },
  };
}

/** No answer to what was asked: the same command may still get one, so it is not kept. */
const PASSING: readonly RefusalCode[] = [
  'earlier_missing',
  'visit_signed',
  'command_id_taken',
  'needs_charge',
  'needs_consent_answer',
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
  /** What an item of a version clinics were ever given says; null: none. */
  readonly picked: (command: ToothCommand) => PickedDiagnosis | null;
  readonly work: Pick<TreatmentWork, 'decide'>;
}

function repeated(held: Held, command: ToothCommand, batch: Batch): Decided {
  const { commandId } = command;
  const same =
    held.kind === 'teeth_write' &&
    held.targetId === batch.visitId &&
    held.userId === batch.userId &&
    held.result.body === batch.hashOf(command);
  const { teeth = [], refused, charges = [], consent = null } = held.result;
  if (!same) return { commandId, teeth: [], refused: { code: 'command_id_taken' }, repeat: true };
  return {
    ...{ commandId, teeth, kept: { charges, consent }, repeat: true },
    refused: refused ? (refused as Refused) : null,
  };
}

/**
 * The teeth a command is about: those it names itself and those of the records it names; and whether
 * it names a record the mouth does not hold, so that nobody can say which.
 */
function aboutOf(mouth: Mouth, c: ToothCommand): { teeth: Set<number>; isUnknown: boolean } {
  const placed = new Map(mouth.events.map((e) => [e.recordId, versionKey(e)]));
  const made = new Set(newRecords(c));
  const named = [...(c.recordId === undefined ? [] : [c.recordId]), ...c.ends, ...(c.keep ?? [])];
  const known = named.flatMap((id) => placed.get(id) ?? []);
  return {
    teeth: new Set([
      ...c.baseVersions.map((v) => v.tooth),
      ...(c.parts ?? []).map(versionKey),
      ...(c.tooth === undefined ? [] : [c.tooth]),
      ...known,
    ]),
    isUnknown: named.some((id) => !placed.has(id) && !made.has(id)),
  };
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
  /** The person's own command as it was answered, now or before; null: it has no answer. */
  const answered = (id: string): Pick<Decided, 'refused' | 'about'> | null => {
    const now = decided.get(id);
    if (now && !now.repeat) return now.refused && PASSING.includes(now.refused.code) ? null : now;
    const before = held.get(id);
    if (before?.kind !== 'teeth_write' || before.userId !== batch.userId) return null;
    const { refused, about } = before.result;
    return { refused: refused ? (refused as Refused) : null, about };
  };
  /** What stands in the way of a command among those it was made after. */
  const earlier = (command: ToothCommand, { teeth, isUnknown }: ReturnType<typeof aboutOf>) => {
    const all = command.after.map(answered);
    if (all.includes(null)) return 'earlier_missing' as const;
    const follows = all.some(
      (a) => a?.refused && (isUnknown || !a.about || a.about.some((n) => teeth.has(n))),
    );
    return follows ? ('earlier_refused' as const) : null;
  };
  for (const command of batch.commands) {
    const { commandId } = command;
    const before = held.get(commandId);
    const place = aboutOf(mouth, command);
    const no = (refused: Refused): void => {
      const about = [...place.teeth];
      decided.set(commandId, { commandId, teeth: [], refused, about, repeat: false });
    };
    if (before) {
      decided.set(commandId, repeated(before, command, batch));
      continue;
    }
    if (!batch.isDraft) {
      no({ code: 'visit_signed' });
      continue;
    }
    const code = earlier(command, place);
    if (code) {
      no({ code });
      continue;
    }
    const known = new Set(mouth.events.map((e) => e.recordId));
    // Of another chart of the clinic: said as of one used here, and nothing more of it.
    if (newRecords(command).some((id) => taken.has(id) && !known.has(id))) {
      no({ code: 'impossible', reason: 'id_taken' });
      continue;
    }
    const picked = command.diagnosisCode === undefined ? undefined : batch.picked(command);
    if (picked === null) {
      no({ code: 'unknown_diagnosis' });
      continue;
    }
    const outcome = decide(mouth, commandOf(command, picked), context);
    if ('refused' in outcome) {
      no(outcome.refused);
      continue;
    }
    const question = batch.work.decide(command, mouth, outcome.mouth);
    if (question) {
      const { treatments, consent } = question;
      const asked = consent && { consent };
      no(
        treatments.length > 0
          ? { code: 'needs_charge', treatments, ...asked }
          : { code: 'needs_consent_answer', ...asked },
      );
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
