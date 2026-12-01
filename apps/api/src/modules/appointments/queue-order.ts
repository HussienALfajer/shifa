// The order of an occurrence's waiting patients (spec A-05 criteria 5, 6, 8, 36, 44; slice
// A-05-03), pure, beside the move table so the appointment's reads (detail's `ahead`) and the
// queue's (board, search, list, walk-in options) share it:
// 1. the base order: in a slot shift by appointment time, a patient more than 10 minutes late by
//    arrival; in a queue shift by number; with the rule «حسب الوصول» everyone by arrival; ties by
//    ticket number;
// 2. places fixed at arrival (`placedAfter`, in arrival order): a walk-in's by the rule, a queue
//    number that passed while absent right after the next waiting patient (OD-172); a booked
//    patient who arrived after a walk-in never goes ahead of it (OD-175);
// 3. emergencies first, by their time;
// 4. places by hand (`manualAfter`, in the order they were set): each entry right after its
//    anchor (`NIL_ANCHOR`: the top).
// Patients no longer waiting stay in the list until the end, so an entry anchored to one that was
// called away takes that one's place (moves up); then only the waiting are returned.
import { NIL_ANCHOR } from '@shifa/db';
import { isLate } from './queue-rules.ts';

export { NIL_ANCHOR };

/**
 * The walk-in rule an occurrence orders by: the doctor × branch's (`every_n`, `arrival`) in a
 * slot shift; `number` in a queue shift, called by number with a walk-in at its own (criterion 6).
 */
export interface WalkInRule {
  rule: 'every_n' | 'arrival' | 'number';
  n: number;
}

/** A doctor × branch's saved rule (criterion 5; `queue_setting`, frozen per occurrence). */
export interface SavedRule extends WalkInRule {
  rule: 'every_n' | 'arrival';
}

/** The rule when the doctor × branch has none saved (criterion 5). */
export const DEFAULT_RULE: SavedRule = { rule: 'every_n', n: 2 };

/** The rule an occurrence of `mode` orders by: the saved one in a slot shift, else by number. */
export function ruleFor(rule: SavedRule, mode: 'slot' | 'queue'): WalkInRule {
  return mode === 'queue' ? { rule: 'number', n: rule.n } : rule;
}

export interface QueueItem {
  id: string;
  /** False for an entry that left waiting, kept as an anchor. */
  waiting: boolean;
  ticketNumber: number | null;
  /** The slot's start; null in a queue shift and for a walk-in. */
  slotStart: Date | null;
  arrivedAt: Date;
  walkIn: boolean;
  emergencyAt: Date | null;
  placedAfter: string | null;
  manualAfter: string | null;
  manualAt: Date | null;
}

export interface Ordered extends QueueItem {
  late: boolean;
  passedNumber: boolean;
  manualOrder: boolean;
}

const time = (d: Date | null) => d?.getTime() ?? Number.MAX_SAFE_INTEGER;

function baseKey(e: QueueItem, rule: WalkInRule): number | null {
  if (rule.rule === 'arrival') return e.arrivedAt.getTime();
  if (rule.rule === 'number' || e.slotStart === null) return null;
  return (isLate(e.slotStart, e.arrivedAt) ? e.arrivedAt : e.slotStart).getTime();
}

function baseOrder(items: readonly QueueItem[], rule: WalkInRule): QueueItem[] {
  return [...items].sort((a, b) => {
    const ka = baseKey(a, rule);
    const kb = baseKey(b, rule);
    if (ka !== null && kb !== null && ka !== kb) return ka - kb;
    const t =
      (a.ticketNumber ?? Number.MAX_SAFE_INTEGER) - (b.ticketNumber ?? Number.MAX_SAFE_INTEGER);
    return t !== 0 ? t : a.arrivedAt.getTime() - b.arrivedAt.getTime();
  });
}

/** Moves `item` right after `anchor` in `list` (the top for `NIL_ANCHOR`; the end if absent). */
function placeAfter(list: QueueItem[], item: QueueItem, anchor: string): void {
  const from = list.indexOf(item);
  if (from >= 0) list.splice(from, 1);
  if (anchor === NIL_ANCHOR) {
    list.unshift(item);
    return;
  }
  const at = list.findIndex((e) => e.id === anchor);
  if (at < 0) list.push(item);
  else list.splice(at + 1, 0, item);
}

/** The occurrence's entries in calling order (waiting only), with their marks. */
export function orderQueue(items: readonly QueueItem[], rule: WalkInRule): Ordered[] {
  const anchored = (e: QueueItem) => e.placedAfter !== null && e.placedAfter !== e.id;
  const list = baseOrder(
    items.filter((e) => !anchored(e)),
    rule,
  );
  const fixed = items
    .filter(anchored)
    .sort((a, b) => a.arrivedAt.getTime() - b.arrivedAt.getTime());
  for (const e of fixed) {
    placeAfter(list, e, e.placedAfter ?? NIL_ANCHOR);
    if (!e.walkIn) continue;
    // OD-175: who arrived after the walk-in goes behind it (their own order kept).
    const at = list.indexOf(e);
    const later = list
      .slice(0, at)
      .filter((o) => !o.walkIn && o.placedAfter === null && o.arrivedAt > e.arrivedAt);
    for (const o of later.reverse()) placeAfter(list, o, e.id);
  }
  const emergencies = list
    .filter((e) => e.emergencyAt !== null)
    .sort((a, b) => time(a.emergencyAt) - time(b.emergencyAt));
  const ordered = [...emergencies, ...list.filter((e) => e.emergencyAt === null)];
  const manual = items
    .filter((e) => e.manualAfter !== null && e.manualAfter !== e.id)
    .sort((a, b) => time(a.manualAt) - time(b.manualAt));
  for (const e of manual) {
    if (e.manualAfter !== NIL_ANCHOR) {
      placeAfter(ordered, e, e.manualAfter ?? NIL_ANCHOR);
      continue;
    }
    // The top by hand is the top after the emergencies, which stay first (criterion 8).
    ordered.splice(ordered.indexOf(e), 1);
    const first = ordered.findIndex((o) => o.emergencyAt === null);
    ordered.splice(first < 0 ? ordered.length : first, 0, e);
  }
  return ordered
    .filter((e) => e.waiting)
    .map((e) => ({
      ...e,
      late: !e.walkIn && isLate(e.slotStart, e.arrivedAt),
      passedNumber: !e.walkIn && anchored(e),
      manualOrder: e.manualAfter !== null,
    }));
}

/**
 * The place an arriving entry keeps (`placedAfter`), from the order as it is at its arrival
 * (`current`: the occurrence's entries without it): a walk-in under «بعد كل N» after the N-th
 * booked patient since the last walk-in, else after the last waiting patient (the top when none
 * waits); a queue number that passed while absent (`passed`) after the next waiting patient;
 * otherwise none (its own place in the base order).
 */
export function arrivalPlace(
  current: readonly QueueItem[],
  arriving: QueueItem,
  rule: WalkInRule,
  passed: boolean,
): string | null {
  const order = orderQueue(current, rule);
  if (!arriving.walkIn) return passed && order[0] ? order[0].id : null;
  if (rule.rule !== 'every_n') return null;
  const last = order.findLastIndex((e) => e.walkIn);
  let booked = 0;
  for (const e of order.slice(last + 1)) {
    if (e.walkIn) continue;
    booked += 1;
    if (booked === rule.n) return e.id;
  }
  return order.at(-1)?.id ?? NIL_ANCHOR;
}

/** The rule in force at an occurrence's start: the saved row with the latest `appliesFrom`. */
export function ruleAt(
  rows: readonly { walkInRule: 'every_n' | 'arrival'; n: number; appliesFrom: Date }[],
  start: Date,
): SavedRule {
  const row = rows
    .filter((r) => r.appliesFrom.getTime() <= start.getTime())
    .sort((a, b) => b.appliesFrom.getTime() - a.appliesFrom.getTime())[0];
  return row ? { rule: row.walkInRule, n: row.n } : DEFAULT_RULE;
}
