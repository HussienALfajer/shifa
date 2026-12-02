// An occurrence as a call sees it under its lock (slice A-05-04): its version, the patient in the
// room and the waiting in the server's order (A-05-03's `orderQueue()` with the occurrence's rule),
// made of every arrived entry, charts the member may not see included.
import type { Tx } from '@shifa/db';
import { occurrenceItems, orderQueue, type QueueItem } from '../appointments/index.ts';
import type { DayOccurrence } from './day.ts';
import { occurrenceRules } from './queue-store.ts';

export interface CallState {
  version: number;
  inRoom: QueueItem | null;
  waiting: QueueItem[];
}

export async function callState(tx: Tx, o: DayOccurrence): Promise<CallState> {
  const items = (await occurrenceItems(tx, [o.queueId])).get(o.queueId) ?? [];
  const rules = (await occurrenceRules(tx, o.branchId, [o])).get(o.queueId);
  const inRoom = items.find((i) => i.status === 'in_room')?.item ?? null;
  const waiting = rules
    ? orderQueue(
        items.map((i) => i.item),
        rules.rule,
      )
    : [];
  return { version: rules?.version ?? 0, inRoom, waiting };
}
