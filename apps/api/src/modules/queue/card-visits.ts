// The queue card's visit (slice A-07-02; the A-07 screen contract's `QueueEntry.visit`): for a
// member who reads notes or records vitals in the branch, each entry carries its appointment's
// visit, or null; for anyone else it stays absent. Beside the invoice (card-invoices.ts), shared by
// the board and the offline snapshot, so their cards stay the same.
import type { QueueEntry } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { appointmentVisits } from '../clinical/index.ts';
import type { Who } from './access.ts';

export async function attachVisits(
  tx: Tx,
  who: Who,
  branchId: string,
  entries: Map<string, QueueEntry>,
): Promise<void> {
  const visits = await appointmentVisits(tx, who, branchId, [...entries.keys()]);
  if (visits === null) return;
  for (const [id, entry] of entries) entry.visit = visits.get(id) ?? null;
}
