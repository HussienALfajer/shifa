// The dental plans a clinic sent, as papers of the patient's app (spec B-02a criterion 16; slice
// B-02-04). The module of the plans builds on this one, so it provides the port (a global provider)
// and this module never imports it. Whose plan it is and whether its file is open is asked before.
import type { PaperMark, PlanCopy, PlanCopyWhyNot } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { z } from 'zod';
import type { ReleaseRow } from './release-store.ts';

export const PLAN_PAPERS_PORT = Symbol('PLAN_PAPERS_PORT');

/** Why this reader may not answer, whatever the plan is; null: they may. */
export type ReaderWhyNot = Extract<
  z.infer<typeof PlanCopyWhyNot>,
  'other_adult' | 'guardian_needed' | 'phone_unproven' | 'call_clinic'
> | null;

export interface PlanPaper {
  /** The chart it is on now. */
  readonly patientId: string;
  readonly doctorName: string;
  /** The day it was offered. */
  readonly date: string;
  /** For who may answer it, opened or not; `new` is the reader's. */
  readonly mark: Exclude<z.infer<typeof PaperMark>, 'new'> | null;
}

export interface PlanPapersPort {
  /** Of these releases, which are shown and of plans, by their ids. */
  papers(tx: Tx, releases: readonly ReleaseRow[]): Promise<ReadonlyMap<string, PlanPaper>>;
  copy(tx: Tx, release: ReleaseRow, reader: ReaderWhyNot): Promise<PlanCopy>;
}
