// What the work of one request is matched to, read once before its first command: the plans, the price
// list, the work already done with its charges, and the consents (treatment-work.ts).
import type { Tx } from '@shifa/db';
import type { Mouth } from '@shifa/dental-chart';
import type { Clock } from '../../platform/clock.ts';
import { holdInvoices, type ListedTreatment, listedTreatments } from '../billing/index.ts';
import type { WorkedVisit } from '../clinical/index.ts';
import { appointmentBranch, todayIn } from '../scheduling/index.ts';
import { fitsOf } from './consent-needs.ts';
import { ConsentsNow } from './consent-standing.ts';
import { type KeptPlan, plansOfChart } from './plans-store.ts';
import { WorkConsents } from './work-consents.ts';
import type { WorkLedger } from './work-ledger.ts';
import { chargesOf, type KeptWork, leftCharges, openReviewsOf, worksOf } from './work-store.ts';

/** What a request found, before its first command. */
export interface Found {
  readonly plans: readonly KeptPlan[];
  /** By plan: today in its branch. */
  readonly today: ReadonlyMap<string, string>;
  readonly listed: ReadonlyMap<string, ListedTreatment>;
  readonly works: readonly KeptWork[];
  readonly consents: WorkConsents;
  /** The branch's day of a moment. */
  readonly dayOf: (at: Date) => string;
  readonly ledger: Omit<ConstructorParameters<typeof WorkLedger>[0], 'tx' | 'writer' | 'visit'>;
}

export async function workFound(
  tx: Tx,
  clock: Clock,
  visit: WorkedVisit,
  mouth: Mouth,
): Promise<Found> {
  const { patientId, branchId, id, appointmentId } = visit.row;
  const plans = await plansOfChart(tx, patientId);
  const today = new Map<string, string>();
  for (const { row } of plans) {
    const branch = await appointmentBranch(tx, row.branchId);
    if (!branch) throw new Error('a plan without its branch');
    today.set(row.id, todayIn(branch.timeZone, clock));
  }
  const items = plans.flatMap((p) => p.items);
  const itemIds = items.map((i) => i.id);
  const works = await worksOf(tx, { recordIds: mouth.records.map((r) => r.id), itemIds });
  const charges = await chargesOf(tx, { doneIds: works.map((w) => w.row.id), itemIds });
  const reviews = await openReviewsOf(tx, {
    doneIds: works.map((w) => w.row.id),
    chargeIds: charges.map((c) => c.id),
  });
  const agreed = charges.filter((c) => c.by === 'agreement').map((c) => c.id);
  const left = await leftCharges(tx, agreed);
  const invoices = await holdInvoices(
    tx,
    { id, appointmentId },
    charges.map((c) => c.invoiceId),
  );
  const listed = new Map((await listedTreatments(tx, branchId)).map((t) => [t.serviceId, t]));
  const own = await appointmentBranch(tx, branchId);
  if (!own) throw new Error('a visit without its branch');
  const itemOf = (itemId: string) => items.find((i) => i.id === itemId);
  const planOf = (itemId: string) => plans.find((p) => p.items.some((i) => i.id === itemId))?.row;
  const facts = {
    itemOf,
    dentistOf: (itemId: string) => planOf(itemId)?.dentistMemberId,
    isStopped: (itemId: string) => (planOf(itemId)?.stoppedAt ?? null) !== null,
    isLeft: (chargeId: string, cause: string) =>
      left.some((l) => l.chargeId === chargeId && l.cause === cause),
  };
  return {
    ...{ plans, today, listed, works },
    consents: new WorkConsents(
      await ConsentsNow.read(tx, visit.chart, mouth),
      visit,
      clock.now(),
      fitsOf({ listed }),
    ),
    dayOf: (at) => todayIn(own.timeZone, { now: () => at }),
    ledger: { charges, reviews, invoices, ...facts },
  };
}
