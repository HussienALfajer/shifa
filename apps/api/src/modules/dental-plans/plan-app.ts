// «في تطبيق المريض» on a plan (spec B-02a criterion 16; slice B-02-04): which offer the patient has,
// whether it was opened, and what the member may do about it. The responsible dentist sends the latest
// offer while it stands; taking it back needs neither the pack nor an active chart, and falls to the
// clinic's owner once that dentist cannot (OD-293).
import type { PlanRelease } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { isOver } from '@shifa/dental-plans';
import {
  mayRelease,
  type ReleaseRow,
  releasesOf,
  releaseView,
  seenOf,
  shownOffers,
  standsInFor,
} from '../clinical/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { type PlanMember, writesPlansIn } from './plan-access.ts';
import type { PlanNow } from './plan-state.ts';
import { offersById, type PlanRow } from './plans-store.ts';

/** Whether the member sends offers of this plan. */
export const sendsPlan = (member: PlanMember, row: PlanRow): boolean =>
  writesPlansIn(member, row.branchId) &&
  member.dentist === row.dentistMemberId &&
  mayRelease(member.who, row.branchId);

/** Whether the member takes it back: whoever answers for it, or the owner in their stead. */
export const takesPlanBack = async (
  tx: Tx,
  { who, me }: PlanMember,
  { dentistMemberId, branchId }: PlanRow,
): Promise<boolean> =>
  (me === dentistMemberId && mayRelease(who, branchId)) ||
  (await standsInFor(tx, who, dentistMemberId));

export interface PlanInApp {
  readonly app: PlanRelease;
  /** The latest offer stands and the patient does not have it. */
  readonly maySend: boolean;
}

/** Of plans of one chart, by the plan. */
export async function plansInApp(
  tx: Tx,
  member: PlanMember,
  chart: ClinicalChart,
  plans: readonly PlanNow[],
): Promise<Map<string, PlanInApp>> {
  const releases = await releasesOf(
    tx,
    'planId',
    plans.map((p) => p.kept.row.id),
  );
  const rows = [...releases.values()];
  const seen = await seenOf(tx, chart.id, rows);
  const sent = await shownOffers(tx, rows);
  const offers = await offersById(tx, [...sent.values()].flat());
  const lastSent = (release: ReleaseRow | undefined) =>
    offers.get((release && sent.get(release.id)?.at(-1)) ?? '');
  const views = new Map<string, PlanInApp>();
  for (const { kept, today } of plans) {
    const { row, offer } = kept;
    const release = releases.get(row.id);
    const has = lastSent(release);
    const stands = offer !== null && row.stoppedAt === null && !isOver({ ...offer, today });
    const maySend =
      stands && offer.id !== has?.id && chart.state === 'active' && sendsPlan(member, row);
    const mayTakeBack = release?.state === 'shown' && (await takesPlanBack(tx, member, row));
    const allowed = [
      ...(maySend ? (['show'] as const) : []),
      ...(mayTakeBack ? (['hide'] as const) : []),
    ];
    views.set(row.id, {
      app: {
        ...releaseView(release, seen, allowed),
        ...{ sentOffer: has?.number ?? null, account: seen.account },
      },
      maySend,
    });
  }
  return views;
}
