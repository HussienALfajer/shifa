// A row of «حسابات تحتاج مراجعة» charged (spec B-02b criteria 5, 11; slice B-02-07): on the draft of the
// visit where the work was done, for the dentist who did it, at the price that was entered. What the
// patient said yes to, or the list, is what it is measured by: below it, it is a discount under the
// clinic's limit.
import type { EndReviewRequest } from '@shifa/contracts';
import { dentalDoneRecord, type Tx } from '@shifa/db';
import { countOf, lineOfTerms } from '@shifa/dental-plans';
import { and, eq } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  addTreatmentLine,
  assertPriced,
  type ListedTreatment,
  listedTreatments,
  type TreatmentLine,
  writeReach,
} from '../billing/index.ts';
import { type ClinicalWho, mouthOfChart } from '../clinical/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { appointmentBranch, DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { invalid } from './plan-checks.ts';
import { type KeptItem, plansOfItems } from './plans-store.ts';
import type { HeldReview } from './reviews-store.ts';
import { itemPrice, lineFor, listPrice, type WorkPrice } from './work-prices.ts';
import { changeWork, chargesOf, type DoneRow, insertCharge } from './work-store.ts';

interface Charging {
  readonly who: ClinicalWho;
  readonly clock: Clock;
  readonly at: Date;
  readonly requestId: string;
  readonly chart: ClinicalChart;
}
export async function chargeReviewed(
  tx: Tx,
  { who, clock, at, requestId, chart }: Charging,
  { review, visit }: HeldReview,
  { commandId, serviceId, price: asked, currency }: Extract<EndReviewRequest, { how: 'charge' }>,
): Promise<void> {
  const { row, work } = review;
  if (!work || !visit) throw new Error('work to charge without its visit');
  // The line goes on the visit's draft, wherever the row waits.
  await writeReach(tx, who, visit);
  const listed = new Map(
    (await listedTreatments(tx, visit.branchId)).map((t) => [t.serviceId, t] as const),
  );
  const itemIds = work.planItemId === null ? [] : [work.planItemId];
  const [own] = (await plansOfItems(tx, itemIds)).values();
  const isIts = own?.item.terms.serviceId === serviceId;
  const price = isIts
    ? await itsPrice(tx, clock, own.item, own.plan.row.branchId, listed)
    : listPrice(listed.get(serviceId));
  if (!price) throw invalid('body.serviceId', 'no_price');
  // Its price was moved to another currency since the list was read.
  if (price.currency !== currency) throw new ApiError(409, 'stale');
  const units =
    serviceId === work.serviceId || row.units !== work.units
      ? row.units
      : await unitsUnder(tx, clock, chart, work, listed.get(serviceId));
  const minor = BigInt(asked);
  const { gross, net } = lineOfTerms(price.terms, units);
  await assertPriced(tx, who, visit.branchId, { asked: minor, price: net });
  const line =
    minor === net
      ? lineFor(price, units, isIts ? 'plan' : 'chair')
      : pricedAt(price, units, gross, minor);
  const { tenantId, userId } = who.scope;
  // The dentist who did it, whoever has the visit now.
  const done = { ...visit, doctorMemberId: work.doctorMemberId };
  const made = await addTreatmentLine(tx, done, line, {
    ...{ scope: who.scope, clock, at, requestId },
  });
  if (!made) throw new ApiError(409, 'invoice_full');
  const others = await chargesOf(tx, { doneIds: [work.id], itemIds });
  await insertCharge(
    tx,
    { tenantId, userId, at },
    {
      ...{ planItemId: work.planItemId, doneId: work.id, units, commandId, ...made },
      by: others.length > 0 ? 'extra' : 'visit',
    },
  );
  const now = { serviceId, units: row.units === work.units ? units : work.units };
  await changeWork(tx, work.id, { ...now, how: 'added' });
}

async function itsPrice(
  tx: Tx,
  clock: Clock,
  item: KeptItem,
  branchId: string,
  listed: ReadonlyMap<string, ListedTreatment>,
): Promise<WorkPrice | null> {
  const zone = (await appointmentBranch(tx, branchId))?.timeZone ?? DEFAULT_TIME_ZONE;
  return itemPrice(item, todayIn(zone, clock), listed);
}

/** How many of its unit another treatment makes of the same work. */
async function unitsUnder(
  tx: Tx,
  clock: Clock,
  chart: ClinicalChart,
  work: DoneRow,
  service: ListedTreatment | undefined,
): Promise<number> {
  if (!service) return work.units;
  const { mouth } = await mouthOfChart(tx, chart, todayIn(DEFAULT_TIME_ZONE, clock));
  const rows = await tx
    .select({ id: dentalDoneRecord.recordId })
    .from(dentalDoneRecord)
    .where(and(eq(dentalDoneRecord.doneId, work.id), eq(dentalDoneRecord.done, true)));
  const ids = new Set(rows.map((r) => r.id));
  return (
    countOf(
      service.dental.per,
      mouth.records.filter((r) => ids.has(r.id)),
    ) || 1
  );
}

/** Another amount than its price: less is off the line, more is a higher unit price. */
function pricedAt(price: WorkPrice, units: number, gross: bigint, asked: bigint): TreatmentLine {
  const { terms, ...of } = price;
  const count = BigInt(units);
  const unitPrice = asked > gross ? (asked + count - 1n) / count : terms.unitPrice;
  return { ...of, units, unitPrice, off: unitPrice * count - asked, treatment: 'chair' };
}
