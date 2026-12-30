// «حسابات تحتاج مراجعة» (spec B-02b criteria 5, 8, 11, 13, 15; slice B-02-07): treatments whose work and
// invoice do not agree, for who charges invoices. Each row ends once: what was done is charged at a price,
// what was not done comes off its invoice by a reduction, or it is left as it is with a reason. The page
// asks for the list again by itself, so a member's reading of a chart is one audit row a day.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type EndReviewRequest,
  patientDisplayName,
  REVIEWS_MAX,
  type ReviewDone,
  type ReviewEnded,
  type ReviewPrices,
  type Reviews,
  type ReviewRow as ReviewWire,
} from '@shifa/contracts';
import { branch, type Tx } from '@shifa/db';
import { readyNameOf } from '@shifa/dental-plans';
import { ApiError } from '../../platform/errors.ts';
import {
  assertBillingDevice,
  cutAmounts,
  invoiceViews,
  listedTreatments,
  memberNames,
  reductionsBy,
  userNames,
  visibleInvoiceCharts,
  writeReach,
} from '../billing/index.ts';
import {
  auditedReads,
  auditVisit,
  type ClinicalWho,
  DENTAL_PACK,
  heldCommand,
  plansViewRow,
  rolesIn,
  saidByRecords,
} from '../clinical/index.ts';
import { featureOn } from '../entitlements/index.ts';
import { type AppChart, appCharts, clinicalChart } from '../patients/index.ts';
import { appointmentBranch, todayIn } from '../scheduling/index.ts';
import { cut, cutsOf } from './charge-cuts.ts';
import { assertReduces } from './plan-access.ts';
import { conflict } from './plan-checks.ts';
import { moneyOf } from './plan-views.ts';
import { PlanWrites } from './plan-writes.ts';
import { type KeptItem, type KeptPlan, plansOfItems } from './plans-store.ts';
import { unwritten, visibleTo } from './read-lists.ts';
import { chargeReviewed, pricesOfReview } from './review-charge.ts';
import { holdReview, type ReviewOn, reviewNow, waitingReviews } from './reviews-store.ts';
import { waitAgain } from './work-items.ts';
import { itemPrice, lineFor, listPrice } from './work-prices.ts';
import { changeWork, chargesOf, endReview, recordsOfWorks } from './work-store.ts';

type Action = ReviewWire['allowed'][number];
const isWork = ({ row: { cause } }: ReviewOn) => cause === 'not_charged' || cause === 'no_price';
const endsOf = (review: ReviewOn): Action[] =>
  isWork(review) ? ['charge', 'leave'] : ['reduce', 'leave'];

@Injectable()
export class ReviewsService {
  constructor(@Inject(PlanWrites) private readonly writes: PlanWrites) {}

  list(who: ClinicalWho, asked: string | undefined, requestId: string): Promise<Reviews> {
    const { tenants, clock } = this.writes;
    return auditedReads(tenants, who, async (tx) => {
      const all = await tx.select({ id: branch.id }).from(branch);
      const held = all.flatMap(({ id }) =>
        who.permissions.holdsIn(who.principal, 'billing.charge', id) ? [id] : [],
      );
      if (asked !== undefined && !held.includes(asked)) throw new ApiError(403, 'branch_not_held');
      const waiting = await waitingReviews(tx, asked === undefined ? held : [asked]);
      const of = waiting.map(({ row, patientId }) => ({ branchId: row.branchId, patientId }));
      const bills = await visibleInvoiceCharts(tx, who, of);
      const sees = await (await visibleTo(tx, who))(of.map((r) => r.patientId));
      const theirs = waiting.filter(
        ({ row, patientId }) => bills(row.branchId, patientId) && sees.has(patientId),
      );
      const shown = theirs.slice(0, REVIEWS_MAX);
      const charts = await appCharts(
        tx,
        shown.map((r) => r.patientId),
      );
      const pack = await featureOn(tx, who.scope.tenantId, DENTAL_PACK, clock.now());
      const rows = await this.#rows(tx, who, shown, { charts, pack });
      const news = await unwritten(tx, who, [...charts.keys()], { clock, part: 'reviews' });
      return {
        answer: { rows, count: theirs.length },
        rows: news.map((id) => plansViewRow(who, id, requestId, undefined, 'reviews')),
      };
    });
  }

  async #rows(
    tx: Tx,
    who: ClinicalWho,
    shown: readonly ReviewOn[],
    { charts, pack }: { readonly charts: ReadonlyMap<string, AppChart>; readonly pack: boolean },
  ): Promise<ReviewWire[]> {
    const items = await plansOfItems(
      tx,
      shown.flatMap((r) => itemIdOf(r) ?? []),
    );
    const doctorOf = (r: ReviewOn) =>
      r.work?.doctorMemberId ?? items.get(itemIdOf(r) ?? '')?.plan.row.dentistMemberId;
    const names = await memberNames(
      tx,
      shown.flatMap((r) => doctorOf(r) ?? []),
    );
    const priced = await this.#prices(tx, shown, items);
    const named = who.principal.support === undefined;
    return shown.map((review) => {
      const { row, work, invoice } = review;
      const chart = charts.get(review.patientId);
      if (!chart) throw new Error('a row to review without its chart');
      const of = items.get(itemIdOf(review) ?? '');
      const { id, fileNumber, sex } = chart;
      return {
        ...{ id: row.id, cause: row.cause, branchId: row.branchId, day: row.day },
        patient: { id, name: named ? patientDisplayName(chart) : null, fileNumber, sex },
        treatment: {
          serviceId: work?.serviceId ?? of?.item.terms.serviceId ?? null,
          name: of?.item.terms.name ?? priced.names.get(row.id) ?? null,
          teeth: [...(work?.teeth ?? of?.item.terms.teeth ?? [])],
          count: row.units,
          planId: of?.plan.row.id ?? null,
          planName: of?.plan.row.name ?? null,
          doctorName: names.get(doctorOf(review) ?? '') ?? null,
        },
        invoice: invoice && { id: invoice.id, number: invoice.number, state: invoice.state },
        amount: priced.amounts.get(row.id) ?? null,
        allowed: pack && chart.state === 'active' ? allowedOn(who, review) : [],
      };
    });
  }

  /** What `charge` proposes and `reduce` takes off, by row, and what the list calls its treatment. */
  async #prices(
    tx: Tx,
    shown: readonly ReviewOn[],
    items: ReadonlyMap<string, { readonly plan: KeptPlan; readonly item: KeptItem }>,
  ) {
    const amounts = new Map<string, ReturnType<typeof moneyOf>>();
    const names = new Map<string, string>();
    const cuts = shown.flatMap(({ row, charge }) =>
      charge?.lineId ? [{ of: charge.invoiceId, id: charge.lineId, units: row.units }] : [],
    );
    const off = await cutAmounts(
      tx,
      Map.groupBy(cuts, (c) => c.of),
    );
    const today = new Map<string, string>();
    const dayIn = async (id: string) => {
      const zone = today.has(id) ? null : (await appointmentBranch(tx, id))?.timeZone;
      if (zone) today.set(id, todayIn(zone, this.writes.clock));
      return today.get(id) ?? '';
    };
    for (const [branchId, of] of Map.groupBy(shown, (r) => r.pricedIn)) {
      const listed = new Map((await listedTreatments(tx, branchId)).map((t) => [t.serviceId, t]));
      for (const review of of) {
        const { row, work, charge, invoice } = review;
        const service = listed.get(work?.serviceId ?? '');
        if (service) names.set(row.id, service.name);
        if (charge && invoice) {
          const amount = off.get(charge.lineId ?? '');
          if (amount !== undefined) amounts.set(row.id, moneyOf(invoice.currency, amount));
          continue;
        }
        const own = items.get(itemIdOf(review) ?? '');
        const price = own
          ? itemPrice(own.item, await dayIn(own.plan.row.branchId), listed)
          : listPrice(service);
        if (!price) continue;
        const { unitPrice, off: less } = lineFor(price, row.units, 'plan');
        amounts.set(row.id, moneyOf(price.currency, unitPrice * BigInt(row.units) - less));
      }
    }
    // Nothing of the clinic's list fits them: called as Shifa's ready list does.
    const bare = shown.filter((r) => r.work && !names.has(r.row.id) && !itemIdOf(r));
    const records = Map.groupBy(
      await recordsOfWorks(
        tx,
        bare.flatMap(({ work }) => work?.id ?? []),
      ),
      (r) => r.doneId,
    );
    const said = await saidByRecords(
      tx,
      [...records.values()].flat().map((r) => r.recordId),
    );
    for (const { row, work } of bare) {
      const units = (records.get(work?.id ?? '') ?? []).flatMap((r) => said.get(r.recordId) ?? []);
      const name = readyNameOf(units);
      if (name !== null) names.set(row.id, name);
    }
    return { amounts, names };
  }

  /** What its work may be charged as: the count and the price that `charge` goes by. */
  prices(who: ClinicalWho, id: string, requestId: string): Promise<ReviewPrices> {
    const { tenants, clock } = this.writes;
    return auditedReads(tenants, who, async (tx) => {
      const review = await reviewNow(tx, id);
      if (!review) throw new NotFoundException();
      const { row, patientId, pricedIn } = review;
      for (const branchId of new Set([row.branchId, pricedIn]))
        await writeReach(tx, who, { branchId, patientId });
      const roles = rolesIn(who.principal, row.branchId);
      const chart = await clinicalChart(tx, who.scope, roles, patientId);
      if (!chart) throw new NotFoundException();
      if (row.endedAt !== null) throw conflict('ended', { reviewEnded: await endedOf(tx, review) });
      if (!isWork(review)) throw new ApiError(403, 'forbidden');
      const items = await pricesOfReview(tx, { clock, chart }, review);
      const news = await unwritten(tx, who, [chart.id], { clock, part: 'reviews' });
      return {
        answer: { items },
        rows: news.map((of) => plansViewRow(who, of, requestId, undefined, 'reviews')),
      };
    });
  }

  end(
    who: ClinicalWho,
    id: string,
    body: EndReviewRequest,
    requestId: string,
  ): Promise<ReviewDone> {
    const { tenants, clock } = this.writes;
    const { commandId, how } = body;
    const { tenantId, userId } = who.scope;
    const hash = this.writes.hashOf(['review_end', id, { ...body, commandId: null }]);
    return tenants.run(who.scope, async (tx) => {
      const at = clock.now();
      const command = await heldCommand(tx, tenantId, commandId);
      const held = await holdReview(tx, id);
      const { review } = held;
      const { row, patientId } = review;
      await writeReach(tx, who, { branchId: row.branchId, patientId });
      await assertBillingDevice(tx, who);
      const roles = rolesIn(who.principal, row.branchId);
      const chart = await clinicalChart(tx, who.scope, roles, patientId);
      if (!chart) throw new NotFoundException();
      if (command) {
        this.writes.assertSame(who, command, hash, id);
        return this.#answer(tx, review, commandId);
      }
      if (row.endedAt !== null) throw conflict('ended', { reviewEnded: await endedOf(tx, review) });
      if (chart.state !== 'active') throw new ApiError(409, 'patient_archived');
      if (!endsOf(review).includes(how)) throw new ApiError(403, 'forbidden');
      // Another unit was done or taken back since the row was read.
      if (body.how !== 'leave' && body.units !== undefined && body.units !== row.units)
        throw new ApiError(409, 'stale');
      if (body.how === 'charge')
        await chargeReviewed(tx, { who, clock, at, requestId, chart }, held, body);
      else if (body.how === 'reduce')
        await this.#reduce(tx, who, review, { ...body, requestId, at });
      else await leave(tx, review);
      const reason = body.how === 'charge' ? null : body.reason;
      await endReview(tx, { userId, at }, id, how, reason);
      await this.writes.keep(tx, who, commandId, id, hash);
      const done = await reviewNow(tx, id);
      if (!done) throw new Error('a row to review ended and not found');
      const answer = await this.#answer(tx, done, commandId);
      const invoiceId = answer.invoice?.id;
      const actor = { tenantId, userId, requestId, at };
      await auditVisit(tx, actor, 'dental.review_ended', id, {
        ...{ patientId: chart.id, cause: row.cause, how },
        ...(invoiceId === undefined ? {} : { invoiceId }),
      });
      return answer;
    });
  }

  async #reduce(
    tx: Tx,
    who: ClinicalWho,
    { row, charge }: ReviewOn,
    {
      commandId,
      reason,
      excessAs,
      excess: shown,
      requestId,
      at,
    }: Extract<EndReviewRequest, { how: 'reduce' }> & {
      readonly requestId: string;
      readonly at: Date;
    },
  ): Promise<void> {
    if (!charge) throw new Error('a row to reduce without its charge');
    const cuts = [{ charge, units: row.units }];
    const invoices = await cutsOf(tx, cuts, { lock: true });
    for (const { invoice, reduction } of invoices) {
      assertReduces(who, invoice.branchId);
      const excess = reduction?.excess ?? 0n;
      const isOther = shown !== undefined && BigInt(shown) !== excess;
      if (isOther || excess > 0n !== (excessAs !== null)) throw new ApiError(409, 'stale');
    }
    const { clock } = this.writes;
    const as = excessAs ?? 'credit';
    await cut(tx, { who, clock, at, requestId, commandId, reason, as }, cuts, invoices);
    if (charge.planItemId !== null) await waitAgain(tx, [charge.planItemId], at);
  }

  /** What the command that ended it wrote. */
  async #answer(tx: Tx, review: ReviewOn, commandId: string): Promise<ReviewDone> {
    const { reductions, receipts } = await reductionsBy(tx, commandId);
    const { row, charge, work } = review;
    const own = work ? await chargesOf(tx, { doneIds: [work.id], itemIds: [] }) : [];
    const invoiceId =
      row.endedHow === 'reduce'
        ? charge?.invoiceId
        : own.find((c) => c.commandId === commandId)?.invoiceId;
    const [invoice] =
      invoiceId === undefined ? [] : await invoiceViews(tx, [invoiceId], this.writes.clock);
    return {
      ended: await endedOf(tx, review),
      invoice: invoice ?? null,
      reduction: reductions[0] ?? null,
      receipt: receipts[0] ?? null,
    };
  }
}

const itemIdOf = ({ work, charge }: ReviewOn): string | null =>
  charge?.planItemId ?? work?.planItemId ?? null;

function allowedOn(who: ClinicalWho, review: ReviewOn): Action[] {
  if (who.principal.support !== undefined) return [];
  const voids = who.permissions.holdsIn(
    who.principal,
    'billing.void',
    review.invoice?.branchId ?? review.row.branchId,
  );
  return endsOf(review).filter((how) => how !== 'reduce' || voids);
}

/** The invoice stays as it is; work that nothing charges is «دون حساب». */
async function leave(tx: Tx, review: ReviewOn): Promise<void> {
  const { work } = review;
  if (!work || !isWork(review)) return;
  const itemIds = work.planItemId === null ? [] : [work.planItemId];
  const others = await chargesOf(tx, { doneIds: [work.id], itemIds });
  await changeWork(tx, work.id, { how: others.length > 0 ? 'added' : 'free' });
}

async function endedOf(
  tx: Tx,
  { row: { endedAt, endedBy, endedHow: how } }: ReviewOn,
): Promise<ReviewEnded> {
  if (endedAt === null || endedBy === null || how === null) {
    throw new Error('a row to review ended by nobody');
  }
  const byName = (await userNames(tx, [endedBy])).get(endedBy) ?? null;
  return { how, at: endedAt.toISOString(), byName };
}
