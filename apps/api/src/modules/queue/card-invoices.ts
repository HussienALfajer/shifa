// The queue card's invoice (spec A-06 criterion 11; slice A-06-04b; the screen contract's
// `QueueEntry.invoice`): for a member who may see the branch's billing, each entry carries its
// appointment's invoices that are not voided and the latest of them, or null; for anyone else they
// stay absent. The
// board (`GET /queue/today`) and the offline snapshot share it, so their cards stay the same.
import type { QueueEntry } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { appointmentInvoices } from '../billing/index.ts';
import type { Who } from './access.ts';

export async function attachInvoices(
  tx: Tx,
  who: Who,
  branchId: string,
  entries: Map<string, QueueEntry>,
): Promise<void> {
  const { here } = who.permissions.rolesGranting(who.principal, 'billing.view', branchId);
  if (here.length === 0) return;
  const invoices = await appointmentInvoices(tx, [...entries.keys()]);
  for (const [id, entry] of entries) {
    const own = invoices.get(id) ?? [];
    entry.invoice = own.at(-1) ?? null;
    entry.invoices = own;
  }
}
