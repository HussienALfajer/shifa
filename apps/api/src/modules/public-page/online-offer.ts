// What a clinic's published copy and a doctor's rule say of booking online, shared by the public
// site's reads and the booking engine (spec A-11a criteria 9, 14, 45; slices A-11a-02, A-11a-04).
import { NotFoundException } from '@nestjs/common';
import type { Fee } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { shownPrices } from '../billing/index.ts';
import { type OfferedType, offeredTypes } from '../scheduling/index.ts';
import type { FoundClinic } from './copies.service.ts';
import type { CopyBranch, CopyDoctor } from './copy.ts';
import { typeFeeOf } from './fees.ts';
import { type Rule, ruleOf, rulesOf } from './rule-store.ts';
import { branchesOf } from './views.ts';

/** 404 for a doctor the page does not list. */
export function doctorOf({ copy }: FoundClinic, slug: string): CopyDoctor {
  const doctor = copy.doctors.find((d) => d.slug === slug);
  if (!doctor) throw new NotFoundException();
  return doctor;
}

/** The chosen branch, or the only one; null when there is one to choose. */
export function branchOf(
  found: FoundClinic,
  doctor: CopyDoctor,
  slug: string | undefined,
): CopyBranch | null {
  const branches = branchesOf(found, doctor);
  if (slug === undefined) return branches.length === 1 ? (branches[0] ?? null) : null;
  const branch = branches.find((b) => b.slug === slug);
  if (!branch) throw new NotFoundException();
  return branch;
}

export interface OnlineOffer {
  /** As it holds now, on or off. */
  rule: Rule;
  offered: OfferedType[];
  feeOf: (type: OfferedType) => Promise<Fee>;
}

/** What the doctor takes online in the branch, read now. */
export async function onlineOfferOf(
  tx: Tx,
  doctor: CopyDoctor,
  branchId: string,
): Promise<OnlineOffer> {
  const offered = (await offeredTypes(tx))(doctor.memberId);
  const held = doctor.branches.find((b) => b.id === branchId);
  const rows = await rulesOf(tx, held ? [held.scheduleId] : []);
  let prices: Awaited<ReturnType<typeof shownPrices>> | null = null;
  return {
    rule: ruleOf(rows.get(held?.scheduleId ?? ''), offered),
    offered,
    feeOf: async (type) => {
      prices ??= await shownPrices(tx);
      return typeFeeOf(prices, held?.fee.kind === 'service', type.defaultServiceId, branchId);
    },
  };
}
