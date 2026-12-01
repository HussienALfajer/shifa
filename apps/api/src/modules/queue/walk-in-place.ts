// Where a walk-in would go in a doctor's occurrence now (spec A-05 criteria 5, 6, 38; slice
// A-05-03): the waiting it would follow by the occurrence's rule (`arrivalPlace()` with a would-be
// walk-in: after the N-th booked since the last walk-in, or after everyone by arrival), how many
// wait before it, the next number of the occurrence's counter and whether it passes a queue
// shift's capacity. Read in the caller's transaction (RLS).
import { randomUUID } from 'node:crypto';
import type { Tx } from '@shifa/db';
import {
  arrivalPlace,
  lastNumbers,
  NIL_ANCHOR,
  type OccurrenceItem,
  occurrenceItems,
  occurrenceKey,
  orderQueue,
  type SavedRule,
} from '../appointments/index.ts';
import type { DayOccurrence } from './day.ts';
import { occurrenceRules } from './queue-store.ts';

export interface WalkInPlace {
  /** The doctor's saved rule (the queue of a queue shift goes by number whatever it is). */
  rule: SavedRule;
  /** The chart ids of the waiting it would follow, in order. */
  after: string[];
  nextNumber: number;
  overCapacity: boolean;
}

export async function walkInPlace(tx: Tx, o: DayOccurrence, now: Date): Promise<WalkInPlace> {
  const facts = (await occurrenceRules(tx, o.branchId, [o])).get(o.queueId);
  if (!facts) throw new Error('occurrence rule not read');
  const { rule } = facts;
  const items: OccurrenceItem[] = (await occurrenceItems(tx, [o.queueId])).get(o.queueId) ?? [];
  const order = orderQueue(
    items.map((i) => i.item),
    rule,
  );
  const anchor = arrivalPlace(
    items.map((i) => i.item),
    {
      id: randomUUID(),
      waiting: true,
      ticketNumber: null,
      slotStart: null,
      arrivedAt: now,
      walkIn: true,
      emergencyAt: null,
      placedAfter: null,
      manualAfter: null,
      manualAt: null,
    },
    rule,
    false,
  );
  const until =
    anchor === null
      ? order.length
      : anchor === NIL_ANCHOR
        ? 0
        : order.findIndex((e) => e.id === anchor) + 1;
  const patientOf = new Map(items.map((i) => [i.item.id, i.patientId]));
  const last = (await lastNumbers(tx, o.memberId, o.branchId, [o.date])).get(
    occurrenceKey(o.date, o.shiftStart),
  );
  const nextNumber = (last ?? 0) + 1;
  return {
    rule: facts.saved,
    after: order.slice(0, until).map((e) => patientOf.get(e.id) ?? ''),
    nextNumber,
    overCapacity: o.mode === 'queue' && o.capacity !== null && nextNumber > o.capacity,
  };
}
