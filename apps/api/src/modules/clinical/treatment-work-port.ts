// What the work on the teeth is charged as (spec B-02b criteria 1–11; slice B-02-07), and whether the
// patient's consent covers it (spec B-02c criterion 12; slice B-02-09): asked for each command of a request that changes the chart, by the module of the dental plans, which owns the
// answer. That module reads this one, so it provides the port (a global provider) and this module
// never imports it. In the write's own transaction: the visit and the mouth are held.
import type {
  ConsentKind,
  ConsentStanding,
  ToothChargeOption,
  ToothCommand,
} from '@shifa/contracts';
import type { KeptToothCharge, Tx } from '@shifa/db';
import type { Mouth } from '@shifa/dental-chart';
import type { ClinicalChart } from '../patients/index.ts';
import type { ClinicalWho } from './visit-access.ts';
import type { VisitRow } from './visit-store.ts';

export const TREATMENT_WORK_PORT = Symbol('TREATMENT_WORK_PORT');

export interface WorkedVisit {
  readonly who: ClinicalWho;
  readonly requestId: string;
  readonly row: VisitRow;
  readonly chart: ClinicalChart;
  /** Its day in its branch. */
  readonly day: string;
}
/** What the dentist is asked before the work is recorded; one of the two, or both. */
export interface WorkQuestion {
  /** What the work can be charged as; empty: that is not the question. */
  readonly treatments: readonly ToothChargeOption[];
  /** How the consent it needs does not cover it, the day of that one, and which it needs; null: that is
   * not. */
  readonly consent: {
    readonly word: ConsentStanding;
    readonly on: string | null;
    readonly kind: ConsentKind;
  } | null;
}
/** What is kept with a command whose work was recorded. */
export interface WorkKept {
  readonly charges: readonly KeptToothCharge[];
  readonly consent: ConsentStanding | null;
}
/** The work of one request. */
export interface TreatmentWork {
  /**
   * What `command` did to the mouth, before anything of it is written. An answer is a question: the
   * command is refused with it, and came to nothing. A consent never refuses one without `ask`.
   */
  decide(
    command: Pick<ToothCommand, 'commandId' | 'deviceTime' | 'ask' | 'charges' | 'consentAnswer'>,
    before: Mouth,
    after: Mouth,
  ): WorkQuestion | null;
  /** Charges what was decided, by the command that did it; after its events are written. */
  write(at: Date): Promise<ReadonlyMap<string, WorkKept>>;
}
export interface TreatmentWorkPort {
  begin(tx: Tx, visit: WorkedVisit, mouth: Mouth): Promise<TreatmentWork>;
  /** The amounts of these lines as they stand, by line. */
  amounts(
    tx: Tx,
    lineIds: readonly string[],
  ): Promise<ReadonlyMap<string, NonNullable<ToothChargeOption['amount']>>>;
}
