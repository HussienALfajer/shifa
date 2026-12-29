// One way to write on a mouth (spec B-01a criteria 4, 12–16): a command is refused, or becomes new
// events. The screen calls it before it sends, the server before it writes, on the same events.
import type { Command, CommandOf, Context } from './command.ts';
import { dentitionEvents, wordEvents } from './decide-words.ts';
import type { Unit } from './ends.ts';
import {
  type Held,
  inForce,
  isValue,
  type ToothEvent,
  type ToothValues,
  versionKey,
} from './events.ts';
import { isFound } from './items.ts';
import { groupOf, isPlanned, type Mouth, mouthOf, on, type ToothHeld } from './mouth.ts';
import { isMergedSince } from './questions.ts';
import { impossible, type Refusal } from './reasons.ts';
import { openSurfaces } from './refuse.ts';
import { rewrite, takeBack } from './rewrite.ts';
import { settle, unsettle } from './settle.ts';

export type Decision =
  | { readonly refused: Refusal }
  | {
      /** In the order to be written. */
      readonly events: readonly ToothEvent[];
      /** The mouth with them. */
      readonly mouth: Mouth;
      /** The version keys they touch. */
      readonly teeth: readonly number[];
    };
/**
 * The most events of a visit and of a chart, far above what a mouth collects: more would hold up
 * every clinic. What only corrects goes on past the first of each, so that a chart somebody filled
 * can still be put right.
 */
export const EVENTS_MAX = { visit: [1000, 1200], chart: [5000, 10_000] } as const;
const CORRECTS: readonly Command['kind'][] = [
  'remove',
  'set_aside',
  'undo',
  'mark_wrong',
  'settle',
];
function isFull(mouth: Mouth, { kind }: Command, visitId: string, added: number): boolean {
  const limit = CORRECTS.includes(kind) ? 1 : 0;
  const ofVisit = mouth.events.filter((e) => e.visitId === visitId).length;
  return (
    ofVisit + added > EVENTS_MAX.visit[limit] ||
    mouth.events.length + added > EVENTS_MAX.chart[limit]
  );
}
export type Outcome = { readonly refused: Refusal } | { readonly events: readonly ToothEvent[] };

const refused = (refusal: Refusal) => ({ refused: refusal });

const NOTHING_SAID: Omit<ToothValues, 'item' | 'status' | 'groupId' | 'role'> = {
  surfaces: [],
  detail: null,
  detailText: null,
  reason: null,
  reasonText: null,
  referred: false,
  doneOn: null,
};

/** The day a done treatment counts from; the visit's unless told. */
function dated(values: ToothValues, { visit }: Context): ToothValues {
  if (values.status === 'done_here') return { ...values, doneOn: values.doneOn ?? visit.day };
  const may = values.status === 'here_before' || values.status === 'elsewhere';
  return may ? values : { ...values, doneOn: null };
}
/** Earlier days are not taken (the contract's `DoneOn`): a year typed wrong. */
export const DONE_FROM = '1900-01-01';
const whyNotDay = (day: string, today: string): Refusal | null => {
  if (day > today) return { code: 'future_date' };
  return day < DONE_FROM ? impossible('not_allowed') : null;
};
/** What is said must be true today: a day not to come, a planned extraction's reason. */
function whyNotTrue(values: ToothValues, { today }: Context): Refusal | null {
  const wrongDay = values.doneOn === null ? null : whyNotDay(values.doneOn, today);
  if (wrongDay) return wrongDay;
  const why = values.reason ?? values.reasonText;
  return values.item === 'extracted' && isPlanned(values) && why === null
    ? { code: 'missing_reason' }
    : null;
}
/** All a visit writes counts from its day, also when its draft is finished on a later one. */
const dayOf = (values: ToothValues, { visit }: Context) => values.doneOn ?? visit.day;

/** The commands' versions against the mouth's: a tooth moved since is stale. */
function staleTeeth(mouth: Mouth, command: Command, teeth: readonly number[]): number[] {
  return [...new Set(teeth)].filter((n) => {
    if (command.baseVersions.get(n) === (mouth.versions.get(n) ?? 0)) return false;
    const last = mouth.events.findLast((e) => versionKey(e) === n);
    const isOwn = last && command.after.includes(last.commandId);
    return !(isOwn && !isMergedSince(mouth, n, last));
  });
}

function add(mouth: Mouth, command: CommandOf<'add'>, context: Context): Outcome {
  const { item, parts, groupId } = command;
  // A bridge is named by its id as a record is, so neither takes the other's.
  const known = new Set([
    ...mouth.events.map((e) => e.recordId),
    ...mouth.records.flatMap((r) => r.values.groupId ?? []),
  ]);
  const ids = [...parts.map((p) => p.recordId), ...(groupId === null ? [] : [groupId])];
  if (ids.some((id) => known.has(id)) || new Set(ids).size !== ids.length) {
    return refused(impossible('id_taken'));
  }
  const status = command.said.status ?? (isFound(item) ? 'finding' : 'existing');
  const said = dated(
    { ...NOTHING_SAID, ...command.said, item, status, groupId, role: null },
    context,
  );
  const untrue = whyNotTrue(said, context);
  if (untrue) return refused(untrue);
  const day = dayOf(said, context);
  const units = parts.map(({ recordId, tooth, beside, area, role }): Unit => {
    const at = on(mouth.records, { tooth, beside, area });
    const surfaces = openSurfaces(said, at);
    return { id: recordId, tooth, beside, area, day, values: { ...said, role, surfaces } };
  });
  return rewrite(mouth, command, context, units, 'added');
}

/** A visit changes what it wrote; of another's only a plan (its dentist may have left). */
const isOpenTo = (r: ToothHeld, { visit }: Context) =>
  r.said?.visitId === visit.id || isPlanned(r.values);

function change(
  mouth: Mouth,
  command: CommandOf<'change'>,
  held: readonly ToothHeld[],
  context: Context,
): Outcome {
  if (!held.every((r) => isOpenTo(r, context))) return refused(impossible('not_allowed'));
  const units: Unit[] = [];
  for (const r of held) {
    const values = dated({ ...r.values, ...command.said }, context);
    // A plan is done by «تم», and a done one is not planned again.
    if (isPlanned(values) !== isPlanned(r.values)) return refused(impossible('wrong_status'));
    const untrue = whyNotTrue(values, context);
    if (untrue) return refused(untrue);
    // A treatment of no known day still counts from when it was told.
    const told = !isFound(values.item) && !isPlanned(values) && r.values.doneOn === null;
    units.push({ ...unitOf(r), values, day: told ? r.since : dayOf(values, context) });
  }
  return rewrite(mouth, command, context, units, 'changed');
}
const unitOf = ({ id, tooth, beside, area }: ToothHeld) => ({ id, tooth, beside, area });

function markDone(
  mouth: Mouth,
  command: CommandOf<'mark_done'>,
  held: readonly ToothHeld[],
  context: Context,
): Outcome {
  if (!held.every((r) => isPlanned(r.values))) return refused(impossible('not_allowed'));
  const doneOn = command.doneOn ?? context.visit.day;
  const wrongDay = whyNotDay(doneOn, context.today);
  if (wrongDay) return refused(wrongDay);
  const units = held.map((r): Unit => {
    // Of a plan partly done already, what is left is done now. Sent to another dentist, it was
    // done there.
    const status = r.values.referred ? 'elsewhere' : 'done_here';
    return { ...unitOf(r), day: doneOn, values: { ...r.values, status, doneOn } };
  });
  return rewrite(mouth, command, context, units, 'marked_done');
}

/**
 * Whether the event is the record's own: not its end by another record, nor that end taken back,
 * which are that other record's.
 */
function isOwn(event: ToothEvent, all: ReadonlyMap<string, ToothEvent>): boolean {
  if (event.kind === 'ended') return event.end.byRecordId === null;
  if (event.kind !== 'undone') return true;
  const target = all.get(event.undoes);
  return target !== undefined && isOwn(target, all);
}
const allHeld = (m: Mouth): readonly Held[] => [
  ...m.records,
  ...m.notes,
  ...m.diagnoses,
  ...m.dentitions,
  ...m.settlements,
];
const byId = (events: readonly ToothEvent[]) => new Map(events.map((e) => [e.id, e]));

/** This visit's events in force. */
function ownEvents(mouth: Mouth, { visit }: Context): ToothEvent[] {
  const kept = inForce(mouth.events);
  return mouth.events.filter((e) => e.visitId === visit.id && kept.has(e.id));
}
/** Whether another visit wrote on the records after one of the events to be taken back. */
function isMoved(mouth: Mouth, ids: ReadonlySet<string>, back: readonly ToothEvent[]): boolean {
  const kept = inForce(mouth.events);
  const own = new Set(back.map((e) => e.id));
  const visitId = back[0]?.visitId;
  const from = mouth.events.findIndex((e) => own.has(e.id) && ids.has(e.recordId));
  return mouth.events
    .slice(from)
    .some((e) => ids.has(e.recordId) && e.visitId !== visitId && kept.has(e.id) && isValue(e));
}

/** Takes back what this visit wrote on the records and what they ended in it. */
function remove(mouth: Mouth, command: Command, ids: ReadonlySet<string>, context: Context) {
  const events = ownEvents(mouth, context);
  const written = events.filter((e) => ids.has(e.recordId));
  if (written.length > 0 && isMoved(mouth, ids, written)) {
    return refused(impossible('changed_elsewhere'));
  }
  const all = byId(mouth.events);
  const theirs = (e: ToothEvent | undefined) =>
    e?.kind === 'ended' && e.end.byRecordId !== null && ids.has(e.end.byRecordId);
  const back = events.filter((e) => {
    if (e.kind === 'undone') {
      // An end of an earlier visit that a change here took back is there again.
      const target = all.get(e.undoes);
      const steps = ['undo', 'remove', 'set_aside'].includes(e.command);
      return !steps && theirs(target) && target?.visitId !== context.visit.id;
    }
    return theirs(e) || (ids.has(e.recordId) && isOwn(e, all));
  });
  return back.some((e) => ids.has(e.recordId))
    ? takeBack(mouth, command, context, back)
    : refused(impossible('not_allowed'));
}

/** Takes back the last command on the records in this visit that still stands and is no undo. */
function undo(mouth: Mouth, command: Command, ids: ReadonlySet<string>, context: Context) {
  const events = ownEvents(mouth, context);
  const all = byId(mouth.events);
  const last = events.findLast((e) => ids.has(e.recordId) && e.command !== 'undo' && isOwn(e, all));
  if (!last) return refused(impossible('nothing_to_undo'));
  const back = events.filter((e) => e.commandId === last.commandId);
  if (isMoved(mouth, ids, back)) return refused(impossible('changed_elsewhere'));
  // What another visit's dentist found to be recorded by mistake stays so.
  const reached = new Set(back.map((e) => e.recordId));
  const wrong = allHeld(mouth).some(
    ({ id, ended }) =>
      reached.has(id) &&
      ended?.how === 'wrong' &&
      all.get(ended.eventId)?.visitId !== context.visit.id,
  );
  return wrong ? refused({ code: 'already_ended' }) : takeBack(mouth, command, context, back);
}

/** What only the dentist writes or takes back: words, an answer, and what ends as wrong. */
function isDentists(event: ToothEvent, all: ReadonlyMap<string, ToothEvent>): boolean {
  if (['note', 'diagnosis', 'settled'].includes(event.subject)) return true;
  if (event.kind === 'ended') return event.end.how === 'wrong';
  if (event.kind !== 'undone') return false;
  const target = all.get(event.undoes);
  return target !== undefined && isDentists(target, all);
}

function outcome(mouth: Mouth, command: Command, context: Context): Outcome {
  if (command.kind === 'add') return add(mouth, command, context);
  if (command.kind === 'dentition') return dentitionEvents(mouth, command, context);
  if (command.kind === 'note' || command.kind === 'diagnosis') {
    return wordEvents(mouth, command, context);
  }
  if (command.kind === 'settle') return settle(mouth, command, context);
  const { recordId } = command;
  const tooth = groupOf(mouth.records, recordId);
  const word = allHeld(mouth).find((r) => r.id === recordId && r.subject !== 'tooth');
  const held: readonly Held[] = tooth.length > 0 ? tooth : word ? [word] : [];
  if (held.length === 0) return refused(impossible('unknown_record'));
  const ids = new Set(held.map((r) => r.id));
  if (command.kind === 'undo') return undo(mouth, command, ids, context);
  if (command.kind === 'mark_wrong') {
    // What something else replaced may still have been wrong from the start.
    const over = held.some(({ ended }) => ended?.how === 'wrong' || ended?.how === 'undone');
    if (over) return refused({ code: 'already_ended' });
    if (word?.subject === 'dentition') return refused(impossible('not_allowed'));
    // In the visit that recorded it, it is taken off or changed.
    const own = held.some((r) => r.visitId === context.visit.id);
    if (own) return refused(impossible('not_allowed'));
    const { reason } = command;
    const answer = mouth.settlements.find((s) => s.id === recordId);
    return answer
      ? unsettle(mouth, command, context, answer, reason)
      : takeBack(mouth, command, context, [], { held, how: 'wrong', reason });
  }
  if (held.some((r) => r.ended !== null)) return refused({ code: 'already_ended' });
  if (command.kind === 'remove' || command.kind === 'set_aside') {
    // Of an answer it would leave what the answer ended: that is undone.
    if (word?.subject === 'settled') return refused(impossible('not_allowed'));
    return remove(mouth, command, ids, context);
  }
  if (tooth.length === 0) return refused(impossible('not_allowed'));
  if (command.kind === 'change') return change(mouth, command, tooth, context);
  return markDone(mouth, command, tooth, context);
}

/** The teeth a command names itself, for its versions to be asked before anything else. */
function namedTeeth(mouth: Mouth, command: Command): number[] {
  if (command.kind === 'add') return command.parts.map(versionKey);
  if (command.kind === 'dentition') return [0];
  if (command.kind === 'settle') return [command.tooth ?? 0];
  if (command.kind === 'note' || command.kind === 'diagnosis') return [command.tooth];
  const { recordId } = command;
  return [
    ...groupOf(mouth.records, recordId),
    ...allHeld(mouth).filter((r) => r.id === recordId),
  ].map(versionKey);
}

export function decide(mouth: Mouth, command: Command, context: Context): Decision {
  const stale = staleTeeth(mouth, command, namedTeeth(mouth, command));
  if (stale.length > 0) return refused({ code: 'stale_tooth', teeth: stale });
  // Whatever it is, it adds one: a full chart is no work.
  if (isFull(mouth, command, context.visit.id, 1)) return refused(impossible('chart_full'));
  const decided = outcome(mouth, command, context);
  if ('refused' in decided) return decided;
  const { events } = decided;
  if (isFull(mouth, command, context.visit.id, events.length)) {
    return refused(impossible('chart_full'));
  }
  const all = byId([...mouth.events, ...events]);
  if (context.by === 'assistant' && events.some((e) => isDentists(e, all))) {
    return refused({ code: 'forbidden' });
  }
  const teeth = [...new Set(events.map(versionKey))];
  const reached = staleTeeth(mouth, command, teeth);
  if (reached.length > 0) return refused({ code: 'stale_tooth', teeth: reached });
  const after = mouthOf([...mouth.events, ...events], mouth.age, mouth.merges);
  return { events, mouth: after, teeth };
}

/** What the member may do with a record in the visit that is open; null: in none. */
export type RecordAction = 'change' | 'remove' | 'mark_done' | 'mark_wrong';
export function allowedOn(
  record: Held,
  { visitId, by }: { visitId: string | null; by: Context['by'] },
): RecordAction[] {
  const { ended, subject, values } = record;
  if (visitId === null || ended?.how === 'wrong' || ended?.how === 'undone') return [];
  if (subject === 'settled') {
    return by === 'dentist' && record.visitId !== visitId ? ['mark_wrong'] : [];
  }
  if (by === 'assistant' && (subject === 'note' || subject === 'diagnosis')) return [];
  const allowed: RecordAction[] = [];
  const written = record.said?.visitId === visitId;
  const planned = subject === 'tooth' && isPlanned(values as ToothValues);
  if (!ended) {
    if (written ? subject !== 'dentition' : planned) allowed.push('change');
    if (written) allowed.push('remove');
    if (planned) allowed.push('mark_done');
  }
  if (record.visitId !== visitId && subject !== 'dentition' && by === 'dentist') {
    allowed.push('mark_wrong');
  }
  return allowed;
}
