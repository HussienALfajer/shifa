// What voiding an invoice asks of the dental plans (spec B-02b criteria 7, 8; slice B-02-07): its
// treatments' lines are charges of theirs; and what opening one asks, for what was charged before it
// was done. That module reads this one, so it provides the port (a
// global provider) and this module never imports it. Runs in the caller's transaction.
import type { Tx } from '@shifa/db';
import type { LineWriter } from './draft-restate.ts';
import type { InvoiceSubject } from './invoice-drafts.ts';

export const TREATMENT_LINES_PORT = Symbol('TREATMENT_LINES_PORT');

/** A line that charges a treatment, by its ids. */
export interface ChargedLine {
  readonly invoiceId: string;
  readonly lineId: string;
}

export interface TreatmentLinesPort {
  /** Before the invoice is held: the patient's mouth, so that no tooth or plan changes meanwhile. */
  hold(tx: Tx, scope: LineWriter['scope'], patientId: string): Promise<void>;
  /** The lines whose work was taken back since: a new draft leaves them out. */
  undone(tx: Tx, invoiceId: string): Promise<ReadonlySet<string>>;
  /** The invoice is voided. `moved`: where each line went on, by its id; null: nowhere. */
  voided(
    tx: Tx,
    writer: LineWriter,
    invoiceId: string,
    moved: ReadonlyMap<string, ChargedLine> | null,
  ): Promise<void>;
  /**
   * Whether an agreement charges this service already for what the visit is for: it waits to be done,
   * or this visit did it. The type's own service is then no second charge.
   */
  chargedAhead(tx: Tx, visit: PatientVisit, serviceId: string): Promise<boolean>;
}
/** A visit, or the appointment it will be of. */
export interface PatientVisit extends InvoiceSubject {
  readonly patientId: string;
}
