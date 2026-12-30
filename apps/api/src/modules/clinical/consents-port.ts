// The consents to treatment behind the clinical module's papers, timeline and mouth (B-02-09). The
// module of the plans keeps them and builds on this one, so it provides the port (a global provider) and
// this module never imports it.
import type { ConsentBrief, ToothConsent, WorkWithoutConsent } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Cursor } from './timeline.ts';

export const CONSENTS_PORT = Symbol('CONSENTS_PORT');

/** A consent the patient took back: the day, and when it was recorded. */
export interface TakenBack {
  readonly on: string;
  readonly at: Date;
}
/** A row of the timeline: a refusal nobody signed, which has no document. */
export interface RefusalRow extends Cursor {
  readonly consent: ConsentBrief;
}
export interface ConsentsPort {
  /** Of these documents, those whose consent was withdrawn. */
  withdrawn(tx: Tx, documentIds: readonly string[]): Promise<ReadonlyMap<string, TakenBack>>;
  /** The consent of each of these documents that is one, as it stands. */
  ofDocuments(tx: Tx, documentIds: readonly string[]): Promise<ReadonlyMap<string, ConsentBrief>>;
  /** Refusals without a document, in these branches, newest first. */
  refusals(
    tx: Tx,
    patientId: string,
    where: {
      readonly branches: readonly string[];
      readonly doctorId: string | undefined;
      readonly before: Cursor | undefined;
      readonly limit: number;
    },
  ): Promise<RefusalRow[]>;
  /** The branches and the dentists of those refusals, each pair once. */
  refusalPlaces(
    tx: Tx,
    patientId: string,
  ): Promise<{ readonly branchId: string; readonly doctorMemberId: string }[]>;
  /** The chart's consents of the branches `reads` says, but those nobody answered yet, newest first. */
  ofChart(tx: Tx, patientId: string, reads: (branchId: string) => boolean): Promise<ToothConsent[]>;
  /** The chart's work that stands and was done without a consent in order, the oldest first. */
  without(
    tx: Tx,
    patientId: string,
    reads: (branchId: string) => boolean,
  ): Promise<WorkWithoutConsent[]>;
}
