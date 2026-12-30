// What a person did on the teeth, on its way to the server (slice B-01-05; the contract's
// `ToothCommand`): made once with its id, its time and the teeth it was made on, and sent as it is
// however often it takes, so that the server knows it again. As JSON it is also what the device
// keeps.
import type { Schemas } from '@shifa/api-client-ts';
import {
  type Command,
  decide,
  MILK_TEETH,
  type Mouth,
  PERMANENT_TEETH,
  versionKey,
} from '@shifa/dental-chart';

export type ToothCommand = Schemas['ToothCommand'];
export type ToothCharge = Schemas['ToothCharge'];
type Bare<C> = C extends Command ? Omit<C, 'commandId' | 'baseVersions' | 'after'> : never;
/** A command before it is given its place among the others. */
export type Draft = Bare<Command>;

/** One that waits for its answer. */
export interface Queued {
  readonly commandId: string;
  /** When it was pressed. */
  readonly deviceTime: string;
  /** The versions its teeth had on the server when it was made. */
  readonly base: readonly (readonly [tooth: number, version: number])[];
  /** Those made before it on its teeth and not answered then. */
  readonly after: readonly string[];
  /** The teeth it touches; `0`: the mouth. */
  readonly teeth: readonly number[];
  readonly draft: Draft;
  /** Of a choice between two: not a step of the person's own to take back. Kept here, never sent. */
  readonly ofChoice?: true;
  /** What the dentist said the work is charged as (B-02-08). */
  readonly charges?: readonly ToothCharge[];
  /** «متابعة دون موافقة»: the dentist saw how the consent stands (B-02-10). */
  readonly consentAnswer?: 'went_on';
  /** With an undo: the command it takes back. Kept here, never sent. */
  readonly undoes?: string;
  /** What it says again is work done here. Kept here, never sent. */
  readonly ofWork?: true;
  /** Made where no question could be shown: nothing is asked about it, now or later. Never sent. */
  readonly quiet?: true;
}

/** Of `after` one command may name (the contract's `TEETH_RULES.namedMax`). */
const NAMED_MAX = 200;

/** What is said of a command when it is made. */
export type Step = Pick<Queued, 'commandId' | 'draft' | 'teeth' | 'undoes' | 'consentAnswer'>;
export function queued(
  { commandId, draft, teeth, undoes, consentAnswer }: Step,
  server: Pick<Mouth, 'versions'>,
  before: readonly Queued[],
  deviceTime = new Date().toISOString(),
  ofChoice = false,
): Queued {
  return {
    commandId,
    deviceTime,
    base: teeth.map((n) => [n, server.versions.get(n) ?? 0] as const),
    after: before
      .filter((q) => sharesTooth(q, teeth))
      .map((q) => q.commandId)
      .slice(-NAMED_MAX),
    teeth,
    draft,
    ...(ofChoice ? { ofChoice } : {}),
    ...(undoes === undefined ? {} : { undoes }),
    ...(consentAnswer === undefined ? {} : { consentAnswer }),
  };
}
export const sharesTooth = (a: Pick<Queued, 'teeth'>, teeth: readonly number[]) =>
  a.teeth.some((n) => teeth.includes(n));

const parts = (draft: Extract<Draft, { kind: 'add' }>) => draft.parts.map((p) => ({ ...p }));

/** Work done here, which is charged with it (spec B-02b criterion 1). */
export const isWork = (draft: Draft): boolean =>
  draft.kind === 'mark_done' ||
  ((draft.kind === 'add' || draft.kind === 'change') && draft.said.status === 'done_here');

/** The same of what waits: a correction is work when what it corrects is. */
export const charges = ({ draft, ofWork }: Pick<Queued, 'draft' | 'ofWork'>): boolean =>
  isWork(draft) || ofWork === true;

/** As the contract has it. `asks`: a question about its charge or its consent can be shown now. */
export function wireOf(own: Queued, asks = false): ToothCommand {
  return {
    ...bareWire(own),
    ...(asks && own.quiet === undefined && charges(own) ? { ask: true } : {}),
    ...(own.charges === undefined ? {} : { charges: own.charges.map((c) => ({ ...c })) }),
    ...(own.consentAnswer === undefined ? {} : { consentAnswer: own.consentAnswer }),
  };
}
function bareWire({ commandId, deviceTime, base, after, draft }: Queued): ToothCommand {
  const common = {
    commandId,
    deviceTime,
    baseVersions: base.map(([tooth, version]) => ({ tooth, version })),
    after: [...after],
    ends: [...draft.ends],
  };
  switch (draft.kind) {
    case 'add': {
      const { kind, item, said, groupId } = draft;
      return { ...common, kind, item, ...saidOf(said), parts: parts(draft), groupId };
    }
    case 'change':
      return { ...common, kind: 'change', recordId: draft.recordId, ...saidOf(draft.said) };
    case 'mark_done':
      return { ...common, kind: 'mark_done', recordId: draft.recordId, doneOn: draft.doneOn };
    case 'mark_wrong':
      return {
        ...common,
        kind: 'mark_wrong',
        recordId: draft.recordId,
        wrongReason: draft.reason,
      };
    case 'remove':
    case 'set_aside':
    case 'undo':
      return { ...common, kind: draft.kind, recordId: draft.recordId };
    case 'note': {
      const { kind, recordId, tooth, text } = draft;
      return { ...common, kind, recordId, tooth, text };
    }
    case 'diagnosis': {
      const { kind, recordId, tooth, diagnosis } = draft;
      const { code, listVersion, text, kind: diagnosisKind } = diagnosis;
      return code !== null && listVersion !== null
        ? { ...common, kind, recordId, tooth, diagnosisCode: code, listVersion }
        : { ...common, kind, recordId, tooth, diagnosisKind, text };
    }
    case 'dentition': {
      const { kind, recordId, teeth } = draft;
      const { dentition, milkTeeth } = teeth;
      return { ...common, kind, recordId, dentition, milkTeeth: [...milkTeeth] };
    }
    case 'settle': {
      const { kind, recordId, tooth, keep } = draft;
      return { ...common, kind, recordId, keep: [...keep], ...(tooth === null ? {} : { tooth }) };
    }
  }
}
type Said = Extract<Draft, { kind: 'change' }>['said'];
/** Only what was said: the rest stays as it is. */
const saidOf = ({ surfaces, ...said }: Said) =>
  ({ ...said, ...(surfaces ? { surfaces: [...surfaces] } : {}) }) as Pick<
    ToothCommand,
    | 'status'
    | 'surfaces'
    | 'detail'
    | 'detailText'
    | 'reason'
    | 'reasonText'
    | 'referred'
    | 'doneOn'
  >;

/** Who writes, where and when. */
export interface Writer {
  readonly visitId: string;
  readonly day: string;
  readonly today: string;
  readonly by: 'dentist' | 'assistant';
}

/** The versions of a mouth, `0` for a tooth without an event: nothing made on them is stale. */
function versionsNow(mouth: Mouth): ReadonlyMap<number, number> {
  const none = [0, ...PERMANENT_TEETH, ...MILK_TEETH].map((n) => [n, 0] as const);
  return new Map([...none, ...mouth.versions]);
}

/** `draft` on the mouth as it is shown now. */
export function decideHere(
  mouth: Mouth,
  draft: Draft,
  commandId: string,
  { visitId, day, today, by }: Writer,
) {
  const command = { ...draft, commandId, baseVersions: versionsNow(mouth), after: [] } as Command;
  return decide(mouth, command, {
    visit: { id: visitId, day },
    today,
    by,
    newId: () => crypto.randomUUID(),
  });
}

/** The teeth a draft names itself: what a decision touches comes beside them. */
export function namedTeeth(draft: Draft, mouth: Mouth | null): number[] {
  if (draft.kind === 'add') return [...new Set(draft.parts.map(versionKey))];
  if (draft.kind === 'dentition') return [0];
  if (draft.kind === 'settle') return [draft.tooth ?? 0];
  if (draft.kind === 'note' || draft.kind === 'diagnosis') return [draft.tooth];
  const { recordId } = draft;
  const events = mouth?.events.filter((e) => e.recordId === recordId) ?? [];
  return [...new Set(events.map(versionKey))];
}
/** The record a step is taken back by. */
export const recordOf = (draft: Draft): string =>
  madeBy(draft)[0] ?? ('recordId' in draft ? draft.recordId : '');
/** What can still be taken back of what waits: neither «تراجع» itself nor what it took back. */
export function stepsIn(queue: readonly Queued[]): readonly Queued[] {
  const steps: Queued[] = [];
  for (const q of queue) {
    if (q.ofChoice) continue;
    if (q.draft.kind !== 'undo') {
      steps.push(q);
      continue;
    }
    const { recordId } = q.draft;
    const last = steps.findLastIndex((s) => recordOf(s.draft) === recordId);
    if (last !== -1) steps.splice(last, 1);
  }
  return steps;
}
/** The records a draft makes. */
export function madeBy(draft: Draft): string[] {
  if (draft.kind === 'add') return draft.parts.map((p) => p.recordId);
  const makes = ['note', 'diagnosis', 'dentition', 'settle'].includes(draft.kind);
  return makes && 'recordId' in draft ? [draft.recordId] : [];
}
