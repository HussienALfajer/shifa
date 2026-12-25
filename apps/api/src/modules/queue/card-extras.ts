// What a staff queue card carries from other modules, by the member's permissions in the branch: the
// appointment's invoice (A-06-04b), its visit (A-07-02) and «ملف مشابه» (A-11a-05). Every staff answer
// with a card attaches them (the board, a move's or a call's answer, «دوري», the list, the offline snapshot), so a card
// the screen takes from a write holds what the board's does.
import type { QueueEntry } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Who } from './access.ts';
import { attachInvoices } from './card-invoices.ts';
import { attachSimilar } from './card-similar.ts';
import { attachVisits } from './card-visits.ts';

export async function attachExtras(
  tx: Tx,
  who: Who,
  branchId: string,
  entries: Map<string, QueueEntry>,
): Promise<void> {
  if (entries.size === 0) return;
  await attachInvoices(tx, who, branchId, entries);
  await attachVisits(tx, who, branchId, entries);
  await attachSimilar(tx, who, branchId, entries);
}
