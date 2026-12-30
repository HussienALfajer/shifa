// Who does what with a dental plan (spec B-02a, Permissions; slice B-02-02). Reading is of who reads
// the chart (`clinical.notes.view`, «مرضاي فقط»); its amounts of who also holds `billing.view` in the
// plan's branch. Only a dentist of that branch writes one, and only its own dentist: another takes it
// over first. The patient's answer is of `dental.plans.accept` there, and of whoever may see the chart.
// Never in a support session.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { assertBillingDevice, readReach, writeReach } from '../billing/index.ts';
import {
  type ClinicalWho,
  DENTAL_PACK,
  isDentist,
  mayRead,
  mayWrite,
  rolesIn,
  visibleRecord,
  writableRecord,
} from '../clinical/index.ts';
import { featureOn } from '../entitlements/index.ts';
import { type ClinicalChart, clinicalChart, holdChart, holdMouth } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { findPlan, lockPlan, type PlanRow } from './plans-store.ts';

export const seesPrices = (who: ClinicalWho, branchId: string): boolean =>
  who.permissions.holdsIn(who.principal, 'billing.view', branchId);

const writesIn = (who: ClinicalWho, branchId: string): boolean =>
  mayRead(who, branchId) && mayWrite(who, branchId) && seesPrices(who, branchId);

export const acceptsIn = (who: ClinicalWho, branchId: string): boolean =>
  who.principal.support === undefined &&
  who.permissions.holdsIn(who.principal, 'dental.plans.accept', branchId);

/** What the member may do with plans, before any one of them is looked at. */
export interface PlanMember {
  readonly who: ClinicalWho;
  /** Their membership; null in a support session. */
  readonly me: string | null;
  /** The same, where they are a dentist here. */
  readonly dentist: string | null;
  readonly pack: boolean;
}
export async function planMember(tx: Tx, who: ClinicalWho, now: Date): Promise<PlanMember> {
  const me = await memberOfUser(tx, who.scope.userId);
  return {
    ...{ who, me },
    dentist: me !== null && (await isDentist(tx, me)) ? me : null,
    pack: await featureOn(tx, who.scope.tenantId, DENTAL_PACK, now),
  };
}
export const writesPlansIn = ({ who, dentist, pack }: PlanMember, branchId: string): boolean =>
  pack && dentist !== null && writesIn(who, branchId);

/** The member as the dentist who writes in `branchId`, or 403. */
export async function planWriter(
  tx: Tx,
  who: ClinicalWho,
  branchId: string,
  now: Date,
): Promise<string> {
  const member = await planMember(tx, who, now);
  if (member.dentist === null || !writesPlansIn(member, branchId)) {
    throw new ApiError(403, 'forbidden');
  }
  return member.dentist;
}

/** The chart, its mouth, then the plan: a merge that was faster took the plan along, so again. */
export async function holdPlan(tx: Tx, id: string): Promise<PlanRow> {
  let row = await findPlan(tx, id);
  for (let hop = 0; row && hop < 5; hop += 1) {
    const { patientId } = row;
    await holdChart(tx, patientId);
    row = await findPlan(tx, id);
    if (row?.patientId !== patientId) continue;
    await holdMouth(tx, patientId);
    await lockPlan(tx, id);
    const held = await findPlan(tx, id);
    if (!held) break;
    return held;
  }
  throw new NotFoundException();
}

export interface HeldPlan {
  readonly row: PlanRow;
  readonly chart: ClinicalChart;
}
/** The plan of a chart the member may see and that takes writes, held until the transaction ends. */
export async function planToWrite(tx: Tx, who: ClinicalWho, id: string): Promise<HeldPlan> {
  const row = await holdPlan(tx, id);
  return { row, chart: await writableRecord(tx, who, row.patientId) };
}

/** The same for what its patient sees of it: of an archived chart too, which says why not. */
export async function planToRelease(tx: Tx, who: ClinicalWho, id: string): Promise<HeldPlan> {
  const row = await holdPlan(tx, id);
  return { row, chart: await visibleRecord(tx, who, row.patientId) };
}

/** The same for an answer, by whoever records one in its branch, the notes theirs to read or not. */
export async function planToAnswer(tx: Tx, who: ClinicalWho, id: string): Promise<HeldPlan> {
  const row = await holdPlan(tx, id);
  const roles = rolesIn(who.principal, row.branchId);
  const chart = acceptsIn(who, row.branchId)
    ? await clinicalChart(tx, who.scope, roles, row.patientId)
    : null;
  if (!chart) throw new NotFoundException();
  if (chart.state === 'archived') throw new ApiError(409, 'patient_archived');
  return { row, chart };
}

/**
 * The same for its money, by whoever reads or charges invoices in its branch (a doctor those of their
 * own patients); `heldBefore`: a command that comes again is answered on an archived chart too.
 */
export async function planToCharge(
  tx: Tx,
  who: ClinicalWho,
  id: string,
  { heldBefore }: { readonly heldBefore: boolean },
): Promise<HeldPlan> {
  const row = await holdPlan(tx, id);
  await writeReach(tx, who, row);
  await assertBillingDevice(tx, who);
  const chart = await chartOfPlan(tx, who, row);
  if (chart.state !== 'active' && !heldBefore) throw new ApiError(409, 'patient_archived');
  return { row, chart };
}
/** The same for what comes off its invoices again: `billing.void` in its branch. */
export async function planToReduce(
  tx: Tx,
  who: ClinicalWho,
  id: string,
  { heldBefore }: { readonly heldBefore: boolean },
): Promise<HeldPlan> {
  const row = await holdPlan(tx, id);
  await readReach(tx, who, row);
  assertReduces(who, row.branchId);
  await assertBillingDevice(tx, who);
  const chart = await chartOfPlan(tx, who, row);
  if (chart.state !== 'active' && !heldBefore) throw new ApiError(409, 'patient_archived');
  return { row, chart };
}
export function assertReduces(who: ClinicalWho, branchId: string): void {
  if (who.permissions.holdsIn(who.principal, 'billing.void', branchId)) return;
  throw new ApiError(403, 'forbidden');
}
export async function planAccountOf(tx: Tx, who: ClinicalWho, id: string): Promise<HeldPlan> {
  const row = await findPlan(tx, id);
  if (!row) throw new NotFoundException();
  await readReach(tx, who, row);
  return { row, chart: await chartOfPlan(tx, who, row) };
}
/** 404 for a chart the member may not see, and for a plan never offered to who reads no notes. */
async function chartOfPlan(tx: Tx, who: ClinicalWho, row: PlanRow): Promise<ClinicalChart> {
  const roles = rolesIn(who.principal, row.branchId);
  const chart = await clinicalChart(tx, who.scope, roles, row.patientId);
  if (!chart || (row.offered === 0 && !mayRead(who, row.branchId))) throw new NotFoundException();
  return chart;
}
