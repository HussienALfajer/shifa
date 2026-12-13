// Who may read a patient's balance and movements (spec A-06 criterion 45; slice A-06-07): the
// branches where the patient has billing rows (invoices, receipts, credit) or was registered, and
// where the member holds `billing.view`; a doctor whose only role there is the doctor's counts a
// branch only for own patients. No such branch answers 404, as if the chart did not exist. Both
// reads cover the chart and every chart merged into it; a merged chart itself answers 404 (its
// rows are read through the kept chart).
import { NotFoundException } from '@nestjs/common';
import { invoice, patientCreditEntry, receipt, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { chartGroup } from '../patients/index.ts';
import { reachIn, visibleCharts, type Who } from './invoice-access.ts';
import { activeBranches } from './settings-store.ts';

export interface PatientReach {
  /** The chart asked for. */
  id: string;
  /** It and the charts merged into it. */
  ids: string[];
  /** The branches whose rows the member may read, the registered branch first when among them. */
  branches: string[];
}

async function branchesOfRows(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  const list = [...ids];
  const [invoices, receipts, credit] = await Promise.all([
    tx
      .selectDistinct({ id: invoice.branchId })
      .from(invoice)
      .where(inArray(invoice.patientId, list)),
    tx
      .selectDistinct({ id: receipt.branchId })
      .from(receipt)
      .where(inArray(receipt.patientId, list)),
    tx
      .selectDistinct({ id: patientCreditEntry.branchId })
      .from(patientCreditEntry)
      .where(inArray(patientCreditEntry.patientId, list)),
  ]);
  return new Set([...invoices, ...receipts, ...credit].map((r) => r.id));
}

/** The member's reach over chart `patientId`'s billing (404 when none). */
export async function patientReach(tx: Tx, who: Who, patientId: string): Promise<PatientReach> {
  const group = await chartGroup(tx, patientId);
  if (!group || group.state === 'merged') throw new NotFoundException();
  const found = await branchesOfRows(tx, group.ids);
  if (group.registeredBranchId) found.add(group.registeredBranchId);
  // A chart with no billing row and no registered branch belongs to the clinic as a whole.
  const candidates = found.size > 0 ? [...found] : (await activeBranches(tx)).map((b) => b.id);
  const branches: string[] = [];
  for (const branchId of candidates) {
    const reach = await reachIn(tx, who, branchId);
    if (!reach) continue;
    if ((await visibleCharts(tx, reach, [group.id])).has(group.id)) branches.push(branchId);
  }
  if (branches.length === 0) throw new NotFoundException();
  const home = group.registeredBranchId;
  if (home && branches.includes(home)) {
    branches.sort((a, b) => (a === home ? -1 : b === home ? 1 : 0));
  }
  return { id: group.id, ids: group.ids, branches };
}
