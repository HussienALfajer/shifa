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
  isOf,
  isValue,
  recordsOf,
  type ToothEvent,
} from './events.ts';
import { type Mouth, mouthOf, standing, type ToothHeld, unitsWith } from './mouth.ts';
import { afterIn, orderOf, retaken } from './order.ts';
import { apartIn, mergeProblems } from './questions.ts';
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
    day: string = ctx.visit.day,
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
    said(unit: Unit, kind: 'added' | 'changed' | 'marked_done', surfaces = unit.values.surfaces) {
      const at = { ...unit, recordId: unit.id };
      const values = { ...unit.values, surfaces };
      events.push({ ...base(at, unit.day), subject: 'tooth', kind, values });
    },
    /**
     * The surfaces others took stay the record's own, to come back when those are taken back; one
     * that is named again is back now.
     */
    changed(record: ToothHeld, unit: Unit) {
      const { surfaces } = unit.values;
      const kept = inForce(record.events);
      const named = (e: EndedEvent) => (e.end.surfaces ?? []).some((s) => surfaces.includes(s));
      const taken = record.events.filter(
        (e): e is EndedEvent => e.kind === 'ended' && kept.has(e.id),
      );
      for (const e of taken.filter(named)) {
        this.undone(e);
        const rest = (e.end.surfaces ?? []).filter((s) => !surfaces.includes(s));
        if (rest.length > 0) this.ended(record, { ...e.end, surfaces: rest }, e.day);
      }
      const others = taken.flatMap((e) => e.end.surfaces ?? []);
      const own = ownSurfaces(record);
      // Not sent: in the order they were.
      const all = surfaces === record.values.surfaces ? own : [...surfaces, ...own];
      const left = all.filter((s) => surfaces.includes(s) || others.includes(s));
      this.said(unit, 'changed', [...new Set(left)]);
    },
    /** A note, a diagnosis, the dentition or an answer. */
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
        ...base(target, ctx.today),
        subject: target.subject,
        kind: 'undone',
        undoes: target.id,
      });
    },
  };
}
/** All it was said to be on, what others took of it too. */
const ownSurfaces = (r: ToothHeld | undefined): readonly Surface[] =>
  r?.said?.subject === 'tooth' && isValue(r.said) ? r.said.values.surfaces : [];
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
const endOf = ({ by, how, surfaces }: End) =>
  ({ how, surfaces, reason: null, byRecordId: by }) as const;

/** What can end a record: what stands where it is. */
const near = (r: ToothHeld) => (x: ToothHeld) => {
  if (r.tooth === null) return x.values.item === r.values.item;
  // An implant in the gap of a planned bridge ends all of it, on its other teeth too.
  if (r.values.item === 'bridge') return ['bridge', 'implant'].includes(x.values.item);
  return x.tooth === r.tooth && x.beside === r.beside;
};

/**
 * What of the records given back a later one treats: ended again by it, on its day. `whole`: the
 * mouth with all its events, where `mouth` is without some.
 */
function endAgain(
  w: Writer,
  mouth: Mouth,
  given: readonly ToothEvent[],
  whole: Mouth = mouth,
): Mouth {
  const order = orderOf(mouth.events);
  const now = mouthOf([...mouth.events, ...w.events], mouth.age, mouth.merges);
  if (given.length === 0) return now;
  const records = new Map(now.records.map((r) => [r.id, r]));
  const live = standing(now.records);
  const apart = apartIn(
    whole === mouth ? now : mouthOf([...whole.events, ...w.events], whole.age, whole.merges),
  );
  for (const id of new Set(given.map((e) => e.recordId))) {
    const back = records.get(id);
    if (!back || back.ended) continue;
    // Asked of each only for this record: a mouth can hold thousands of treatments of one area.
    const at = live.filter((x) => near(back)(x) && !apart(back, x));
    const beside = back.tooth === null ? [] : at.filter((r) => r.id !== id);
    const after = afterIn(order, at);
    let left: ToothHeld = back;
    for (const x of at) {
      if (x.id === id || left.ended || records.get(x.id)?.ended) continue;
      const units = unitsWith(at, x).map(asUnit);
      const found = endsOf([left, ...beside], units, after).find((end) => end.record.id === id);
      if (!found) continue;
      const count = w.events.length;
      w.ended(found.record, endOf(found), x.since);
      const [held] = recordsOf([...left.events, ...w.events.slice(count)]).filter(isOf('tooth'));
      left = held ?? left;
    }
    records.set(id, left);
  }
  // One note stands on a tooth: the last said.
  const notes = new Set(standing(now.notes));
  for (const e of given) {
    const back = [...notes].find((n) => n.id === e.recordId);
    if (!back) continue;
    const other = [...notes].find((n) => n.tooth === back.tooth && n !== back && !apart(back, n));
    if (!other) continue;
    const end = { how: 'replaced', surfaces: null, reason: null, byRecordId: other.id } as const;
    w.ended(back, end, other.since);
    notes.delete(back);
  }
  return { ...now, records: [...records.values()] };
}

/** A problem the mouth did not have before the command, nor from a merge of charts. */
export function newProblem(before: Mouth, after: Mouth): Problem | null {
  const had = conflicts(before.records, before.teeth);
  const fresh = [...conflicts(after.records, after.teeth)].filter(([key]) => !had.has(key));
  if (fresh.length === 0) return null;
  const merged = mergeProblems(after);
  return fresh.find(([key]) => !merged.has(key))?.[1] ?? null;
}
export function settled(mouth: Mouth, events: readonly ToothEvent[]): Outcome {
  const after = mouthOf([...mouth.events, ...events], mouth.age, mouth.merges);
  const problem = newProblem(mouth, after);
  return problem ? { refused: impossible(problem.reason, problem.tooth) } : { events };
}

/** Neither where nor when it was, nor whose: what it had ended stays ended. */
const isWordOnly = ({ values: a }: Unit, b: ToothHeld | undefined) =>
  a.surfaces === b?.values.surfaces && a.doneOn === b.values.doneOn && a.status === b.values.status;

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
  const was = new Map(mouth.records.filter((r) => ids.has(r.id)).map((r) => [r.id, r]));
  const old = endsBy(mouth, ids);
  const without: Mouth = { ...mouth, events: mouth.events.filter((e) => !ids.has(e.recordId)) };
  const back = writer(mouth, command, context);
  for (const e of old) back.undone(e);
  const base = { ...endAgain(back, without, old, mouth), teeth: mouth.teeth };

  const problem = whyNot(base, units);
  if (problem) return { refused: impossible(problem.reason, problem.tooth) };
  if (kind === 'changed' && units.every((u) => isWordOnly(u, was.get(u.id)))) {
    const w = writer(mouth, command, context);
    for (const unit of units) w.said(unit, kind, ownSurfaces(was.get(unit.id)));
    return settled(mouth, w.events);
  }
  // A correction reaches what was there before the treatment; a surface it gains is treated now.
  const isNow = (id: string, surface: Surface | null) =>
    kind !== 'changed' ||
    (surface !== null && was.get(id)?.values.surfaces.includes(surface) === false);
  const after = afterIn(orderOf(mouth.events), mouth.records, isNow);
  const ends = endsOf(base.records, units, after);
  const known = new Set([...command.ends, ...old.map((e) => e.recordId)]);
  if (ends.some((e) => !known.has(e.record.id))) {
    const recordIds = [...new Set(ends.map((e) => e.record.id))];
    return { refused: { code: 'would_end', recordIds } };
  }

  // Written again only where it differs from what is there.
  const dayOf = new Map(units.map((u) => [u.id, u.day]));
  // What was ended on a day that is now corrected is ended on the new one; the rest keeps its day.
  const moved = (e: EndedEvent) => {
    const r = was.get(e.end.byRecordId ?? '');
    const unit = units.find((u) => u.id === r?.id);
    const corrected = kind === 'changed' && r?.values.doneOn !== unit?.values.doneOn;
    return corrected && e.day === r?.since && e.day !== unit?.day;
  };
  const same = (end: End) =>
    old.find(
      (e) =>
        e.recordId === end.record.id &&
        e.end.byRecordId === end.by &&
        e.end.how === end.how &&
        !moved(e) &&
        sameSurfaces(e.end.surfaces, end.surfaces),
    );
  const stays = new Set(ends.flatMap((end) => same(end)?.id ?? []));
  const w = writer(mouth, command, context);
  const given = old.filter((e) => !stays.has(e.id));
  for (const e of given) w.undone(e);
  endAgain(w, without, given, mouth);
  for (const unit of units) {
    const r = was.get(unit.id);
    if (kind === 'changed' && r) w.changed(r, unit);
    else w.said(unit, kind);
  }
  for (const end of ends) {
    if (!same(end)) w.ended(end.record, endOf(end), dayOf.get(end.by));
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
  const standsStill = standing(without.records);
  return others.filter((e) => {
    const x = standsStill.find((r) => r.id === e.end.byRecordId);
    const ends = x ? endsOf(without.records, unitsWith(standsStill, x).map(asUnit)) : [];
    return !ends.some(
      ({ record, surfaces }) =>
        record.id === e.recordId &&
        (surfaces === null || (e.end.surfaces ?? []).every((s) => surfaces.includes(s))),
    );
  });
}

/** Records that end whole and give back all they had ended. */
interface Ending {
  readonly held: readonly Held[];
  readonly how: Extract<EventEnd['how'], 'wrong' | 'replaced'>;
  readonly reason: string | null;
  /** The dentist's answer that this is, and on which tooth. */
  readonly settled?: { readonly recordId: string; readonly tooth: number | null };
}
/** Takes back `events`; with `ending`, its records end and all they ended returns. */
export function takeBack(
  mouth: Mouth,
  command: Command,
  context: Context,
  events: readonly ToothEvent[],
  ending?: Ending,
): Outcome {
  const w = writer(mouth, command, context);
  const old = ending
    ? endsBy(mouth, new Set(ending.held.map((r) => r.id)))
    : endsLost(mouth, events, context);
  // A surface that a change took back is treated again by what stands there now, if anything does.
  const changes = events.filter((e) => e.kind === 'changed');
  const regained = retaken(mouth.events, changes);
  const left = new Set(regained.map((e) => e.id));
  const isLeft = (e: ToothEvent) => e.kind === 'undone' && left.has(e.undoes);
  for (const e of [...events, ...old].filter((e) => !isLeft(e)).toReversed()) w.undone(e);
  if (ending?.settled) w.write(ending.settled, { subject: 'settled', kind: 'added', values: {} });
  if (ending) {
    const { how, reason } = ending;
    for (const record of ending.held) {
      w.ended(record, { how, reason, surfaces: null, byRecordId: null }, context.today);
    }
  }
  // Also what goes back to what it was before: a treatment made since may have treated that.
  const given = [...events, ...old, ...regained].filter((e) => e.kind !== 'undone');
  endAgain(w, mouth, given);
  return settled(mouth, w.events);
}
