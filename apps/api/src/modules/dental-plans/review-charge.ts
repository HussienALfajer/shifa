// A row of «حسابات تحتاج مراجعة» charged (spec B-02b criteria 5, 11; slice B-02-07): on the draft of the
// visit where the work was done, for the dentist who did it, at the price that was entered. What the
// patient said yes to, or the list, is what it is measured by: below it, it is a discount under the
// clinic's limit.
import type { EndReviewRequest, ReviewPrice } from '@shifa/contracts';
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
import { chargedAhead } from './charged-ahead.ts';
import { invalid } from './plan-checks.ts';
import { moneyOf } from './plan-views.ts';
import { type KeptItem, plansOfItems } from './plans-store.ts';
import type { HeldReview, ReviewOn } from './reviews-store.ts';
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
  const { as } = await chargeableAs(tx, { clock, chart }, { row, work }, visit.branchId);
  const found = as(serviceId);
  if (!found) throw invalid('body.serviceId', 'no_price');
  const { price, units, isIts } = found;
  // Its price was moved to another currency since the list was read.
  if (price.currency !== currency) throw new ApiError(409, 'stale');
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
  const made = await addTreatmentLine(
    tx,
    done,
    { ...line, isEntered: true },
    {
      ...{ scope: who.scope, clock, at, requestId, found: new Map() },
      isAhead: (id) => chargedAhead(tx, { ...visit, visitId: visit.id }, id),
    },
  );
  if (!made) throw new ApiError(409, 'invoice_full');
  const { typed, ...on } = made;
  const itemIds = work.planItemId === null ? [] : [work.planItemId];
  const others = await chargesOf(tx, { doneIds: [work.id], itemIds });
  await insertCharge(
    tx,
    { tenantId, userId, at },
    {
      ...{ planItemId: work.planItemId, doneId: work.id, units, commandId, ...on },
      by: others.length > 0 ? 'extra' : 'visit',
    },
  );
  const now = { serviceId, units: row.units === work.units ? units : work.units };
  const gaveWay = typed > 0 ? { typedServiceId: serviceId, typedUnits: typed } : {};
  await changeWork(tx, work.id, { ...now, ...gaveWay, how: 'added' });
}

/** What the row may be charged as, as `chargeReviewed` would. */
export async function pricesOfReview(
  tx: Tx,
  of: Pick<Charging, 'clock' | 'chart'>,
  { row, work, pricedIn }: ReviewOn,
): Promise<ReviewPrice[]> {
  if (!work) throw new Error('a row to charge without its work');
  const { ids, as } = await chargeableAs(tx, of, { row, work }, pricedIn);
  return ids.flatMap((id) => {
    const found = as(id);
    if (!found) return [];
    const { price, units: count } = found;
    const { net } = lineOfTerms(price.terms, count);
    return [{ serviceId: id, name: price.name, count, amount: moneyOf(price.currency, net) }];
  });
}

interface Chargeable {
  readonly price: WorkPrice;
  readonly units: number;
  /** The treatment its plan has, at the price of that. */
  readonly isIts: boolean;
}
/** A treatment for this work: its price, and how many of its unit the work is. */
async function chargeableAs(
  tx: Tx,
  { clock, chart }: Pick<Charging, 'clock' | 'chart'>,
  { row, work }: { readonly row: ReviewOn['row']; readonly work: DoneRow },
  branchId: string,
): Promise<{ readonly ids: string[]; as: (serviceId: string) => Chargeable | null }> {
  const listed = new Map(
    (await listedTreatments(tx, branchId)).map((t) => [t.serviceId, t] as const),
  );
  const itemIds = work.planItemId === null ? [] : [work.planItemId];
  const [own] = (await plansOfItems(tx, itemIds)).values();
  const itsId = own?.item.terms.serviceId;
  const its = own ? await itsPrice(tx, clock, own.item, own.plan.row.branchId, listed) : null;
  const records = await recordsOf(tx, clock, chart, work);
  const as = (serviceId: string): Chargeable | null => {
    const isIts = serviceId === itsId;
    const service = listed.get(serviceId);
    const price = isIts ? its : listPrice(service);
    if (!price) return null;
    // Some of its units are charged already, or it is what the work is counted as.
    const isCounted = serviceId === work.serviceId || row.units !== work.units || !service;
    const units = isCounted ? row.units : countOf(service.dental.per, records) || 1;
    return { price, units, isIts };
  };
  return { ids: [...new Set([...(itsId === undefined ? [] : [itsId]), ...listed.keys()])], as };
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

/** The records of the work that still stand, as the mouth has them. */
async function recordsOf(tx: Tx, clock: Clock, chart: ClinicalChart, work: DoneRow) {
  const { mouth } = await mouthOfChart(tx, chart, todayIn(DEFAULT_TIME_ZONE, clock));
  const rows = await tx
    .select({ id: dentalDoneRecord.recordId })
    .from(dentalDoneRecord)
    .where(and(eq(dentalDoneRecord.doneId, work.id), eq(dentalDoneRecord.done, true)));
  const ids = new Set(rows.map((r) => r.id));
  return mouth.records.filter((r) => ids.has(r.id));
}

/** Another amount than its price: less is off the line, more is a higher unit price. */
function pricedAt(price: WorkPrice, units: number, gross: bigint, asked: bigint): TreatmentLine {
  const { terms, ...of } = price;
  const count = BigInt(units);
  const unitPrice = asked > gross ? (asked + count - 1n) / count : terms.unitPrice;
  return { ...of, units, unitPrice, off: unitPrice * count - asked, treatment: 'chair' };
}
