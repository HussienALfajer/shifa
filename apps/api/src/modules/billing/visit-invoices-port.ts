// What reception's change of an invoice tells the clinical module (A-07 criterion 17; slice
// A-07-06): the visit shows its invoices' lines as its services, so its open screens are told when
// a draft opens, changes, is issued or voided. The clinical module reads this one, so it provides
// this port (a global provider) and this module never imports it. Runs in the change's transaction.
import type { Tx } from '@shifa/db';

export const VISIT_INVOICES_PORT = Symbol('VISIT_INVOICES_PORT');

export interface VisitInvoicesPort {
  /** Signals the visit an invoice belongs to, by its own link or its appointment's; else nothing. */
  changed(
    tx: Tx,
    invoice: { tenantId: string; visitId: string | null; appointmentId: string | null },
  ): Promise<void>;
}
