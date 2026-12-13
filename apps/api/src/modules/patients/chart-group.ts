// A chart and every chart merged into it (A-03-08 leaves merged charts in place, `merged_into_id`
// pointing at the kept one). Billing reads a patient's receipts, credit and balance across the
// group (A-06-07, backlog A-06-06), so a merge never hides money the patient paid or holds.
import { patient, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';

export interface ChartGroup {
  /** The chart asked for. */
  id: string;
  state: (typeof patient.$inferSelect)['state'];
  /** The chart and every chart merged into it, directly or through another merge. */
  ids: string[];
  /** Where the chart asked for was registered (null when unknown). */
  registeredBranchId: string | null;
}

/** The group of chart `id`, or null when the clinic has no such chart. */
export async function chartGroup(tx: Tx, id: string): Promise<ChartGroup | null> {
  const [row] = await tx
    .select({
      id: patient.id,
      state: patient.state,
      registeredBranchId: patient.registeredBranchId,
    })
    .from(patient)
    .where(inArray(patient.id, [id]));
  if (!row) return null;
  const ids = [row.id];
  let frontier = [row.id];
  // Merges chain at most a few deep; each round reads the charts merged into the last ones.
  while (frontier.length > 0) {
    const next = await tx
      .select({ id: patient.id })
      .from(patient)
      .where(inArray(patient.mergedIntoId, frontier));
    frontier = next.map((r) => r.id).filter((c) => !ids.includes(c));
    ids.push(...frontier);
  }
  return { id: row.id, state: row.state, ids, registeredBranchId: row.registeredBranchId };
}
