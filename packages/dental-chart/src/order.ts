// Which of two records was there first (spec B-01a criterion 13): a treatment ends what was on the
// tooth before it, never what was recorded after it, however late its details are corrected.
import { type EndedEvent, type Held, inForce, isValue, left, type ToothEvent } from './events.ts';
import type { ToothHeld } from './mouth.ts';
import type { Surface } from './teeth.ts';

export type Order = ReadonlyMap<string, number>;
export const orderOf = (events: readonly ToothEvent[]): Order =>
  new Map(events.map((e, i) => [e.id, i]));

/** The ends of some of a record's surfaces that these changes of the record itself took back. */
export function retaken(
  events: readonly ToothEvent[],
  changes: readonly ToothEvent[],
): EndedEvent[] {
  const written = new Set(changes.map((e) => `${e.commandId} ${e.recordId}`));
  if (written.size === 0) return [];
  const back = new Set(
    events.flatMap((e) =>
      e.kind === 'undone' && written.has(`${e.commandId} ${e.recordId}`) ? [e.undoes] : [],
    ),
  );
  return events.filter((e): e is EndedEvent => e.kind === 'ended' && back.has(e.id));
}

/** The surfaces a record has again by each command that wrote on it. */
function regainedBy(events: readonly ToothEvent[]): ReadonlyMap<string, readonly Surface[]> {
  const ends = new Map(events.flatMap((e) => (e.kind === 'ended' ? [[e.id, e] as const] : [])));
  const taken = Map.groupBy(ends.values(), (e) => e.commandId);
  const undone = events.filter((e) => e.kind === 'undone');
  return new Map(
    [...Map.groupBy(undone, (e) => e.commandId)].map(([command, own]) => {
      const back = own.flatMap((e) => ends.get(e.undoes)?.end.surfaces ?? []);
      const still = (taken.get(command) ?? []).flatMap((e) => e.end.surfaces ?? []);
      return [command, left(back, still)] as const;
    }),
  );
}

/**
 * Since when a record is what it is, as a place in the order of writing: the whole of it (null), or
 * one of its surfaces. A plan carried out starts then; a surface gained later starts later.
 */
export function startOf(order: Order, record: Held): (surface: Surface | null) => number {
  const kept = inForce(record.events);
  const regained = regainedBy(record.events);
  let whole = -1;
  let surfaces = new Map<Surface, number>();
  for (const e of record.events) {
    if (!kept.has(e.id) || !isValue(e) || e.subject !== 'tooth') continue;
    const at = order.get(e.id) ?? -1;
    const before = e.kind === 'changed' ? surfaces : new Map<Surface, number>();
    if (e.kind !== 'changed') whole = at;
    const again = new Set(regained.get(e.commandId));
    surfaces = new Map(
      e.values.surfaces.map((s) => [s, again.has(s) ? at : (before.get(s) ?? at)] as const),
    );
  }
  return (surface) => (surface === null ? whole : (surfaces.get(surface) ?? whole));
}

/** The same of a record that may be ended: one taken off and brought back is there since then. */
function thereSince(order: Order, record: Held): (surface: Surface | null) => number {
  const kept = inForce(record.events);
  const byId = new Map(record.events.map((e) => [e.id, e]));
  const targetOf = (e: ToothEvent | undefined) =>
    e?.kind === 'undone' ? byId.get(e.undoes) : undefined;
  const back = record.events.findLast(
    (e) => kept.has(e.id) && targetOf(targetOf(e))?.kind === 'added',
  );
  const start = startOf(order, record);
  const from = back ? (order.get(back.id) ?? -1) : -1;
  return (surface) => Math.max(start(surface), from);
}

/** Whether the unit `id` came after a record, on one surface or as a whole. */
export type After = (id: string, record: ToothHeld, surface: Surface | null) => boolean;

/** By the order of writing; `now` says what of a unit is being written in this command. */
export function afterIn(
  order: Order,
  records: readonly ToothHeld[],
  now: (id: string, surface: Surface | null) => boolean = () => false,
): After {
  const byId = new Map(records.map((r) => [r.id, r]));
  // Each record's events are walked once, however many are asked about.
  const once = (walk: typeof startOf) => {
    const known = new Map<ToothHeld, ReturnType<typeof startOf>>();
    return (r: ToothHeld) => {
      const start = known.get(r) ?? walk(order, r);
      known.set(r, start);
      return start;
    };
  };
  const [starts, since] = [once(startOf), once(thereSince)];
  return (id, record, surface) => {
    if (now(id, surface)) return true;
    const unit = byId.get(id);
    return !unit || starts(unit)(surface) > since(record)(surface);
  };
}
