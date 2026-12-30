// What the work on the teeth is charged as (spec B-02b criteria 1–11; slice B-02-07): asked for each
// command of a request that changes the chart, by the module of the dental plans, which owns the
// answer. That module reads this one, so it provides the port (a global provider) and this module
// never imports it. In the write's own transaction: the visit and the mouth are held.
import type { ToothChargeOption, ToothCommand } from '@shifa/contracts';
import type { KeptToothCharge, Tx } from '@shifa/db';
import type { Mouth } from '@shifa/dental-chart';
import type { ClinicalWho } from './visit-access.ts';
import type { VisitRow } from './visit-store.ts';

export const TREATMENT_WORK_PORT = Symbol('TREATMENT_WORK_PORT');

export interface WorkedVisit {
  readonly who: ClinicalWho;
  readonly requestId: string;
  readonly row: VisitRow;
  /** Its day in its branch. */
  readonly day: string;
}
/** The work of one request. */
export interface TreatmentWork {
  /**
   * What `command` did to the mouth, before anything of it is written. An answer is a question: what
   * the work can be charged as; the command is refused with it, and came to nothing.
   */
  decide(
    command: Pick<ToothCommand, 'commandId' | 'deviceTime' | 'ask' | 'charges'>,
    before: Mouth,
    after: Mouth,
  ): readonly ToothChargeOption[] | null;
  /** Charges what was decided, by the command that did it; after its events are written. */
  write(at: Date): Promise<ReadonlyMap<string, readonly KeptToothCharge[]>>;
}
export interface TreatmentWorkPort {
  begin(tx: Tx, visit: WorkedVisit, mouth: Mouth): Promise<TreatmentWork>;
  /** The amounts of these lines as they stand, by line. */
  amounts(
    tx: Tx,
    lineIds: readonly string[],
  ): Promise<ReadonlyMap<string, NonNullable<ToothChargeOption['amount']>>>;
}
