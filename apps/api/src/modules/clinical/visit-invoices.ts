// The visit of an invoice reception changed (the billing module's VISIT_INVOICES_PORT; slice
// A-07-06): its open screens refetch their services. The signal carries the visit's version as it
// is: nothing of the visit's own changed, and taking its next version here would lock the visit
// after the invoice, the reverse of a doctor's add.
import { Injectable } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import type { VisitInvoicesPort } from '../billing/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { findVisit, visitOfAppointment } from './visit-store.ts';

export async function signalInvoiceVisit(
  tx: Tx,
  invoice: { tenantId: string; visitId: string | null; appointmentId: string | null },
): Promise<void> {
  const { tenantId, visitId, appointmentId } = invoice;
  const row =
    (visitId === null ? undefined : await findVisit(tx, visitId)) ??
    (appointmentId === null ? undefined : await visitOfAppointment(tx, appointmentId));
  if (row) await visitSignal(tx, tenantId, row.id, row.version);
}

@Injectable()
export class VisitInvoices implements VisitInvoicesPort {
  changed(
    tx: Tx,
    invoice: { tenantId: string; visitId: string | null; appointmentId: string | null },
  ): Promise<void> {
    return signalInvoiceVisit(tx, invoice);
  }
}
