// The queue card's invoice (A-05's `QueueEntry.invoice`; slice A-06-04b): the newest invoice of
// each appointment that is not voided, for the queue module to put on its cards when the member
// holds `billing.view` in the branch.
import type { QueueEntryInvoice } from '@shifa/contracts';
import { invoice, type Tx } from '@shifa/db';
import { and, asc, inArray, ne } from 'drizzle-orm';
import { numberText } from './invoices-store.ts';

export async function appointmentInvoices(
  tx: Tx,
  appointmentIds: readonly string[],
): Promise<Map<string, QueueEntryInvoice>> {
  if (appointmentIds.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(invoice)
    .where(and(inArray(invoice.appointmentId, [...appointmentIds]), ne(invoice.state, 'voided')))
    .orderBy(asc(invoice.createdAt), asc(invoice.id));
  const out = new Map<string, QueueEntryInvoice>();
  // Oldest first, so the newest of an appointment is the one kept.
  for (const r of rows) {
    if (r.appointmentId === null) continue;
    out.set(r.appointmentId, { id: r.id, state: r.state, number: numberText(r) });
  }
  return out;
}
