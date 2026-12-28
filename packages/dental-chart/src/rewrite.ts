// The new events of a command: what it says of its records, what that ends, and what it gives back.
// The records and all they had ended are first taken out of the mouth, then put as they are to be;
// only the difference is written. What is given back but was treated meanwhile by a later record is
// ended again by that one.
import type { Command, Context } from './command.ts';
import type { Outcome } from './decide.ts';
import { type End, endsOf, type Unit } from './ends.ts';
import {
  type EndedEvent,
  type EventEnd,
  type Held,
  inForce,
  isValue,
  type ToothEvent,
} from './events.ts';
import { type Mouth, mouthOf, standing, type ToothHeld } from './mouth.ts';
import { impossible } from './reasons.ts';
import { conflicts, type Problem, whyNot } from './refuse.ts';
import type { Surface } from './teeth.ts';

/** Makes this command's events, each with its record's next version. */
export function writer(mouth: Mouth, command: Pick<Command, 'commandId' | 'kind'>, ctx: Context) {
  const versions = new Map<string, number>();
  for (const e of mouth.events) versions.set(e.recordId, (versions.get(e.recordId) ?? 0) + 1);
  const events: ToothEvent[] = [];
  const base = (
    at: Pick<ToothEvent, 'recordId' | 'tooth' | 'beside' | 'area'>,
    day: string = ctx.today,
  ) => {
    const version = (versions.get(at.recordId) ?? 0) + 1;
    versions.set(at.recordId, version);
    return {
      id: ctx.newId(),
      commandId: command.commandId,
      command: command.kind,
      visitId: ctx.visit.id,
      recordId: at.recordId,
      tooth: at.tooth,
      beside: at.beside,
      area: at.area,
      version,
      day,
    };
  };
  return {
    events,
    said(unit: Unit, kind: 'added' | 'changed' | 'marked_done') {
      const at = { ...unit, recordId: unit.id };
      events.push({ ...base(at, unit.day), subject: 'tooth', kind, values: unit.values });
    },
    /** A note, a diagnosis or the dentition. */
    write<E extends ToothEvent>(
      at: Pick<ToothEvent, 'recordId' | 'tooth'>,
      rest: E extends unknown ? Pick<E, Extract<keyof E, 'subject' | 'kind' | 'values'>> : never,
    ) {
      const made = { ...base({ ...at, beside: false, area: null }), ...rest };
      events.push(made as unknown as ToothEvent);
    },
    ended(record: Held, end: EventEnd, day?: string) {
      const at = { ...record, recordId: record.id };
      events.push({ ...base(at, day), subject: record.subject, kind: 'ended', end });
    },
    undone(target: ToothEvent) {
      events.push({
        ...base(target),
        subject: target.subject,
        kind: 'undone',
        undoes: target.id,
      });
    },
  };
}
type Writer = ReturnType<typeof writer>;

const endsBy = (mouth: Mouth, ids: ReadonlySet<string>): EndedEvent[] => {
  const kept = inForce(mouth.events);
  return mouth.events.filter(
    (e): e is EndedEvent =>
      e.kind === 'ended' &&
      e.end.byRecordId !== null &&
      ids.has(e.end.byRecordId) &&
      kept.has(e.id),
  );
};
const asUnit = (r: ToothHeld): Unit => ({ ...r, day: r.since });

/** What of the records given back a later one treats: ended again by it, on its day. */
function endAgain(w: Writer, mouth: Mouth, given: readonly EndedEvent[]): Mouth {
  let now = mouthOf([...mouth.events, ...w.events], mouth.age);
  const orderOf = new Map(mouth.events.map((e, i) => [e.id, i]));
  for (const e of given) {
    const from = orderOf.get(e.id) ?? 0;
    const later = standing(now.records).filter(
      (x) => x.id !== e.recordId && (orderOf.get(x.said?.id ?? '') ?? -1) > from,
    );
    for (const x of later) {
      const found = endsOf(now.records, bridgeOrAlone(now, x)).find(
        (end) => end.record.id === e.recordId,
      );
      if (!found) continue;
      w.ended(found.record, { ...endOf(found), byRecordId: x.id }, x.since);
      now = mouthOf([...mouth.events, ...w.events], mouth.age);
    }
  }
  return now;
}
const bridgeOrAlone = (mouth: Mouth, x: ToothHeld): Unit[] =>
  (x.values.groupId === null
    ? [x]
    : standing(mouth.records).filter((r) => r.values.groupId === x.values.groupId)
  ).map(asUnit);
const endOf = ({ how, surfaces }: End) => ({ how, surfaces, reason: null });

/** A problem the mouth did not have before the command. */
export function newProblem(before: Mouth, after: Mouth): Problem | null {
  const had = conflicts(before.records, before.teeth);
  for (const [key, problem] of conflicts(after.records, after.teeth)) {
    if (!had.has(key)) return problem;
  }
  return null;
}
export function settled(mouth: Mouth, events: readonly ToothEvent[]): Outcome {
  const problem = newProblem(mouth, mouthOf([...mouth.events, ...events], mouth.age));
  return problem ? { refused: impossible(problem.reason, problem.tooth) } : { events };
}

const sameSurfaces = (a: readonly Surface[] | null, b: readonly Surface[] | null) =>
  a === null || b === null ? a === b : a.length === b.length && a.every((s) => b.includes(s));

/** Records `units` (one command's) as they are to be, in place of what they were. */
export function rewrite(
  mouth: Mouth,
  command: Command,
  context: Context,
  units: readonly Unit[],
  kind: 'added' | 'changed' | 'marked_done',
): Outcome {
  const ids = new Set(units.map((u) => u.id));
  const old = endsBy(mouth, ids);
  const without: Mouth = { ...mouth, events: mouth.events.filter((e) => !ids.has(e.recordId)) };
  const back = writer(mouth, command, context);
  for (const e of old) back.undone(e);
  const base = { ...endAgain(back, without, old), teeth: mouth.teeth };

  const problem = whyNot(base, units);
  if (problem) return { refused: impossible(problem.reason, problem.tooth) };
  const ends = endsOf(base.records, units);
  const known = new Set([...command.ends, ...old.map((e) => e.recordId)]);
  if (ends.some((e) => !known.has(e.record.id))) {
    const recordIds = [...new Set(ends.map((e) => e.record.id))];
    return { refused: { code: 'would_end', recordIds } };
  }

  // Written again only where it differs from what is there.
  const [first] = units;
  const by = (end: End) => units.find((u) => u.tooth === end.record.tooth) ?? first;
  const since = new Map(mouth.records.map((r) => [r.id, r.since]));
  // What the plan ended stays ended on its day; what a day that is now corrected ended does not.
  const sameDay = (e: ToothEvent, x: Unit | undefined) =>
    kind === 'marked_done' || e.day === x?.day || e.day !== since.get(x?.id ?? '');
  const same = (end: End) =>
    old.find(
      (e) =>
        e.recordId === end.record.id &&
        e.end.byRecordId === by(end)?.id &&
        e.end.how === end.how &&
        sameDay(e, by(end)) &&
        sameSurfaces(e.end.surfaces, end.surfaces),
    );
  const stays = new Set(ends.flatMap((end) => same(end)?.id ?? []));
  const w = writer(mouth, command, context);
  const given = old.filter((e) => !stays.has(e.id));
  for (const e of given) w.undone(e);
  endAgain(w, without, given);
  for (const unit of units) w.said(unit, kind);
  for (const end of ends) {
    if (same(end)) continue;
    w.ended(end.record, { ...endOf(end), byRecordId: by(end)?.id ?? null }, by(end)?.day);
  }
  return settled(mouth, w.events);
}

/**
 * What the records had ended under other commands (given back to them, say, by another record's
 * undo), and do not end as they are without `events`.
 */
function endsLost(mouth: Mouth, events: readonly ToothEvent[], context: Context): EndedEvent[] {
  const back = new Set(events.map((e) => e.id));
  const ids = new Set(events.filter(isValue).map((e) => e.recordId));
  const others = endsBy(mouth, ids).filter((e) => !back.has(e.id));
  if (others.length === 0) return [];
  const w = writer(mouth, { commandId: '', kind: 'undo' }, context);
  for (const e of [...events, ...others]) w.undone(e);
  const without = mouthOf([...mouth.events, ...w.events], mouth.age);
  return others.filter((e) => {
    const x = standing(without.records).find((r) => r.id === e.end.byRecordId);
    const ends = x ? endsOf(without.records, bridgeOrAlone(without, x)) : [];
    return !ends.some((end) => end.record.id === e.recordId);
  });
}

/** Takes back `events`; with `wrong`, its records are ended as wrong and all they ended returns. */
export function takeBack(
  mouth: Mouth,
  command: Command,
  context: Context,
  events: readonly ToothEvent[],
  wrong?: { readonly held: readonly Held[]; readonly reason: string },
): Outcome {
  const w = writer(mouth, command, context);
  const old = wrong
    ? endsBy(mouth, new Set(wrong.held.map((r) => r.id)))
    : endsLost(mouth, events, context);
  for (const e of [...events, ...old].toReversed()) w.undone(e);
  for (const record of wrong?.held ?? []) {
    w.ended(record, {
      how: 'wrong',
      reason: wrong?.reason ?? null,
      surfaces: null,
      byRecordId: null,
    });
  }
  const given = [...events, ...old].filter((e): e is EndedEvent => e.kind === 'ended');
  endAgain(w, mouth, given);
  return settled(mouth, w.events);
}
