// «إيقاف وتخفيض الفاتورة» (spec B-02b criteria 17–21; slice B-02-07): the plan stopped, or treatments
// taken off it, with what they are charged on: what is on no invoice is cancelled, a draft loses its
// lines, an issued invoice is reduced. The preview works out what the act then writes, all of it in
// one transaction, and the act takes the versions the preview was worked from.
import { Inject, Injectable } from '@nestjs/common';
import type {
  PlanStoppedCharged,
  StopChargedRequest,
  StopPreview,
  StopPreviewRequest,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { netOf } from '@shifa/dental-plans';
import type { Currency } from '@shifa/money';
import { ApiError } from '../../platform/errors.ts';
import { type CutInvoice, reductionsBy } from '../billing/index.ts';
import {
  auditedRead,
  type ClinicalWho,
  heldCommand,
  mayRead,
  plansViewRow,
} from '../clinical/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { type ChargeCut, cut, cutsOf } from './charge-cuts.ts';
import { assertReduces, planAccountOf, planMember, planToReduce } from './plan-access.ts';
import type { PlanLine } from './plan-lines.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { AUDITED, assertStoppable, stopWhole, takeOff } from './plan-stopping.ts';
import { deskPlan, moneyOf } from './plan-views.ts';
import { PlanWrites } from './plan-writes.ts';
import { chargesOf, endReview, openReviewsOf } from './work-store.ts';

const sum = <T>(all: readonly T[], of: (one: T) => bigint) => all.reduce((n, x) => n + of(x), 0n);

/** What a stop is of, and what it does. */
interface Stop {
  /** The treatments that stop: those asked for, or all that wait. */
  readonly lines: readonly PlanLine[];
  readonly cuts: readonly ChargeCut[];
  readonly invoices: readonly CutInvoice[];
}
async function stopOf(
  tx: Tx,
  now: PlanNow,
  itemIds: readonly string[],
  { lock }: { readonly lock: boolean },
): Promise<Stop> {
  if (now.kept.row.stoppedAt !== null) throw new ApiError(409, 'plan_stopped');
  assertStoppable(now, itemIds);
  const lines = now.lines.filter((l) =>
    itemIds.length > 0
      ? itemIds.includes(l.id)
      : l.state !== 'done' &&
        l.state !== 'cancelled' &&
        (l.state !== 'declined' || l.charged !== null),
  );
  const charges = await chargesOf(tx, { doneIds: [], itemIds: lines.map((l) => l.id) });
  const cuts = charges.map((charge) => ({ charge, units: charge.units }));
  return { lines, cuts, invoices: await cutsOf(tx, cuts, { lock }) };
}
const excessOf = ({ invoices }: Stop): bigint => sum(invoices, (i) => i.reduction?.excess ?? 0n);

@Injectable()
export class PlanStopsService {
  constructor(@Inject(PlanWrites) private readonly writes: PlanWrites) {}

  preview(
    who: ClinicalWho,
    id: string,
    { itemIds }: StopPreviewRequest,
    requestId: string,
  ): Promise<StopPreview> {
    const { tenants, clock } = this.writes;
    return auditedRead(tenants, who, async (tx) => {
      const { row, chart } = await planAccountOf(tx, who, id);
      assertReduces(who, row.branchId);
      if (chart.state !== 'active') throw new ApiError(409, 'patient_archived');
      const now = (await ChartPlans.read(tx, clock, chart)).of(id);
      const stop = await stopOf(tx, now, itemIds, { lock: false });
      for (const { invoice } of stop.invoices) assertReduces(who, invoice.branchId);
      return {
        answer: previewOf(who, now, stop),
        row: plansViewRow(who, chart.id, requestId, id, 'plan_account'),
      };
    });
  }

  stop(
    who: ClinicalWho,
    id: string,
    body: StopChargedRequest,
    requestId: string,
  ): Promise<PlanStoppedCharged> {
    const { tenants, clock } = this.writes;
    const { commandId, itemIds, reason, versions, excessAs } = body;
    const { tenantId, userId } = who.scope;
    const hash = this.writes.hashOf(['stop_charged', id, { ...body, commandId: null }]);
    return tenants.run(who.scope, async (tx) => {
      const at = clock.now();
      const command = await heldCommand(tx, tenantId, commandId);
      const { row, chart } = await planToReduce(tx, who, id, { heldBefore: command !== undefined });
      const all = await ChartPlans.read(tx, clock, chart);
      if (command) {
        this.writes.assertSame(who, command, hash, id);
        return this.#answer(tx, who, { all, chart, id, commandId, at });
      }
      const now = all.of(id);
      const stop = await stopOf(tx, now, itemIds, { lock: true });
      const same =
        row.version === versions.plan &&
        stop.invoices.length === versions.invoices.length &&
        stop.invoices.every(({ invoice: { id: of, version } }) =>
          versions.invoices.some((v) => v.id === of && v.version === version),
        );
      if (!same || excessOf(stop) > 0n !== (excessAs !== null)) throw new ApiError(409, 'stale');
      for (const { invoice } of stop.invoices) assertReduces(who, invoice.branchId);
      const by = { who, clock, at, requestId, commandId, reason, as: excessAs ?? 'credit' };
      await cut(tx, by, stop.cuts, stop.invoices);
      const chargeIds = stop.cuts.map((c) => c.charge.id);
      for (const review of await openReviewsOf(tx, { doneIds: [], chargeIds })) {
        await endReview(tx, { userId, at }, review.id, 'reduce', reason);
      }
      const stopping = { tx, at, userId, reason };
      const told = await (itemIds.length > 0
        ? takeOff(stopping, now, itemIds)
        : stopWhole(stopping, now));
      await this.writes.keep(tx, who, commandId, id, hash);
      await this.writes.audit({ tx, who, at, requestId, chart }, id, {
        event: 'dental.plan_stopped',
        data: { ...told, invoiceIds: stop.invoices.map((i) => i.invoice.id).slice(0, AUDITED / 3) },
      });
      return this.#answer(tx, who, { all, chart, id, commandId, at });
    });
  }

  async #answer(
    tx: Tx,
    who: ClinicalWho,
    of: { all: ChartPlans; chart: ClinicalChart; id: string; commandId: string; at: Date },
  ): Promise<PlanStoppedCharged> {
    const { all, chart, id, commandId, at } = of;
    const reads = mayRead(who, all.of(id).kept.row.branchId);
    const member = await planMember(tx, who, at);
    return {
      plan: reads ? await this.writes.answer(tx, who, all, id, at) : null,
      desk: reads ? null : await deskPlan(tx, member, chart, await all.again(id)),
      ...(await reductionsBy(tx, commandId)),
    };
  }
}

function previewOf(
  who: ClinicalWho,
  { kept: { row } }: PlanNow,
  { lines, cuts, invoices }: Stop,
): StopPreview {
  const issued = invoices.flatMap(({ invoice, reduction }) =>
    reduction ? [{ ...reduction, invoice }] : [],
  );
  const parts = [...Map.groupBy(issued, (r) => r.invoice.currency)].map(([currency, of]) => {
    const [reduction, after] = [sum(of, (r) => r.amount), sum(of, (r) => r.due)];
    const [paid, excess] = [sum(of, (r) => r.invoice.paidMinor), sum(of, (r) => r.excess)];
    const inIt = (minor: bigint) => moneyOf(currency, minor);
    return {
      ...{ currency, before: inIt(after + reduction), reduction: inIt(reduction) },
      ...{ after: inIt(after), paid: inIt(paid), excess: inIt(excess) },
      left: inIt(after - (paid - excess)),
    };
  });
  const offLine = new Map(issued.flatMap((r) => r.parts.map((p) => [p.id, p.amount] as const)));
  const offItem = (id: string): bigint | null => {
    const own = cuts.filter((c) => c.charge.planItemId === id);
    const known = own.flatMap((c) => offLine.get(c.charge.lineId ?? '') ?? []);
    return known.length === 0 ? null : sum(known, (n) => n);
  };
  const itemOf = (l: PlanLine, currency: Currency, amount: bigint) => {
    return { id: l.id, name: l.name, teeth: [...l.teeth], amount: moneyOf(currency, amount) };
  };
  const branches = [row.branchId, ...issued.map((r) => r.invoice.branchId)];
  return {
    parts: parts.toSorted((a, b) => (a.currency < b.currency ? -1 : 1)),
    schedule: issued.flatMap(scheduleOf),
    reduced: lines.flatMap((l) => {
      const off = offItem(l.id);
      return off === null ? [] : [itemOf(l, l.currency, off)];
    }),
    cancelled: lines.flatMap((l) =>
      offItem(l.id) === null ? [itemOf(l, l.currency, netOf(l))] : [],
    ),
    mayRefund: branches.every((id) => who.permissions.holdsIn(who.principal, 'billing.refund', id)),
    versions: {
      plan: row.version,
      invoices: invoices.map(({ invoice: { id, version } }) => ({ id, version })),
    },
  };
}

/** Each part of the invoice's installment plan, as it is and as it will be. */
function scheduleOf({ invoice, schedule }: NonNullable<CutInvoice['reduction']>) {
  if (!schedule) return [];
  const { id: invoiceId, currency } = invoice;
  const row = (dueDate: string | null, before: bigint, after: bigint) => ({
    ...{ invoiceId, dueDate },
    ...{ before: moneyOf(currency, before), after: moneyOf(currency, after) },
  });
  const { plan, before, after } = schedule;
  const down = plan.downPaymentMinor;
  const left = new Map(after.rows.map((r) => [r.id, r.amount]));
  return [
    ...(down > 0n ? [row(null, down, after.downPayment)] : []),
    ...before.map((r) => row(r.dueDate, r.amount, left.get(r.id) ?? 0n)),
  ];
}
