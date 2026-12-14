// Payments (spec A-06 criteria 8, 15–17, 21, 30, 33, 39–41; slice A-06-06; contract rows «الدفع»,
// «دفع الكل، الأقدم أولًا»):
// * `preview`: the server's lines for the dialog, what is left in every currency with a rate
//   today, and `drawerShort[]` (change currencies the drawer cannot cover: codes only, never
//   amounts; it never blocks);
// * `pay`: one transaction; a replayed command id answers the first receipt; `ratesSeen[]` older
//   than today's rates is 409 `rates_changed` with the fresh rates (nothing written); then the
//   receipt and everything it moves (payments-writes). Payments other than `kind: payment` are
//   A-06-07's (400).
import { Inject, Injectable } from '@nestjs/common';
import type {
  PaymentPreview,
  PaymentPreviewRequest,
  PaymentRequest,
  PaymentResult,
  ReceiptLine,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { assertBillingDevice, type Who } from './invoice-access.ts';
import { findInvoice, invoiceView, money, moneyOf } from './invoices-store.ts';
import { replayOf } from './invoices-writes.ts';
import { type Plan, type PlanLine, paymentPlan } from './payments-plan.ts';
import { writePayment } from './payments-writes.ts';
import { BillingRatesService } from './rates.service.ts';
import { findReceipt, receiptView } from './receipts-store.ts';
import { expectedCash } from './sessions-store.ts';

function lineWire(plan: Plan, l: PlanLine): ReceiptLine {
  return {
    direction: l.direction,
    currency: l.currency,
    amount: money(l.currency, l.amount),
    rateId: l.rateId,
    override: l.override,
    rate: l.rate,
    rateKind: l.rateKind,
    invoiceEquivalent: money(plan.currency, l.invoiceEquivalent),
    baseEquivalent: money(plan.money.base, l.baseEquivalent),
    how: l.how,
    nonCash: l.nonCash,
    reference: l.reference,
    credit: l.credit,
  };
}

@Injectable()
export class BillingPaymentsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BillingRatesService) private readonly rates: BillingRatesService,
  ) {}

  preview(who: Who, body: PaymentPreviewRequest): Promise<PaymentPreview> {
    return this.tenants.run(who.scope, async (tx) => {
      const plan = await paymentPlan(this.#ctx(tx, who), body, { lock: false, pay: false });
      const { result } = plan;
      const cur = plan.currency;
      return {
        currency: cur,
        due: money(cur, plan.due),
        lines: plan.lines.map((l) => lineWire(plan, l)),
        applied: money(cur, result.applied),
        remainder: money(cur, result.remainder),
        remainderIn: result.remainderIn.map((r) => money(r.currency, r.minor)),
        rounding: result.rounding ? money(cur, result.rounding.minor) : null,
        toCredit: result.toCredit ? money(result.toCredit.currency, result.toCredit.minor) : null,
        allocations: plan.allocations.map((a) => ({
          invoiceId: a.invoiceId,
          lineId: a.lineId,
          amount: money(plan.rows.find((r) => r.id === a.invoiceId)?.currency ?? cur, a.amount),
        })),
        drawerShort: await this.#short(tx, plan),
        ratesSeen: plan.seen,
        patientCredit: money(plan.money.base, plan.creditBefore),
      };
    });
  }

  pay(who: Who, body: PaymentRequest, requestId: string): Promise<PaymentResult> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const kind = body.kind;
      if (kind === 'refund') {
        throw new RequestValidationError([{ path: 'body.kind', code: 'invalid_value' }]);
      }
      await assertBillingDevice(tx, who);
      // A retry racing the first request waits for it, then answers its receipt (gap 20).
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${scope.tenantId}), hashtext(${body.commandId}))`,
      );
      const prior = await replayOf(tx, scope, body.commandId, kind);
      if (prior) return this.#result(tx, prior);
      const plan = await paymentPlan(this.#ctx(tx, who), body, { lock: true, pay: true });
      if (plan.seen.some((id) => !body.ratesSeen.includes(id))) {
        const error = new ApiError(409, 'rates_changed');
        error.figures = { rates: await this.rates.nowIn(tx, scope.tenantId, plan.branchId) };
        throw error;
      }
      const id = await writePayment(
        tx,
        scope,
        plan,
        { commandId: body.commandId, deviceTime: body.deviceTime, requestId },
        this.clock,
      );
      return this.#result(tx, id);
    });
  }

  #ctx(tx: Tx, who: Who) {
    return { tx, who, clock: this.clock, rates: this.rates };
  }

  /** Change currencies the drawer cannot cover after this payment's tenders. */
  async #short(tx: Tx, plan: Plan): Promise<Currency[]> {
    const outs = plan.lines.filter((l) => l.direction === 'out');
    if (outs.length === 0) return [];
    const expected = await expectedCash(tx, plan.session.id);
    const left = new Map<Currency, bigint>();
    for (const l of plan.lines) {
      if (l.nonCash) continue;
      const now = left.get(l.currency) ?? expected.get(l.currency) ?? 0n;
      left.set(l.currency, now + (l.direction === 'in' ? l.amount : -l.amount));
    }
    return [...new Set(outs.map((l) => l.currency))].filter((c) => (left.get(c) ?? 0n) < 0n);
  }

  async #result(tx: Tx, receiptId: string): Promise<PaymentResult> {
    const row = await findReceipt(tx, receiptId);
    if (!row) throw new Error('receipt missing');
    const view = await receiptView(tx, row);
    const m = await moneyOf(tx, row.tenantId, row.branchId, this.clock);
    const invoices = [];
    for (const id of view.invoiceIds) {
      const inv = await findInvoice(tx, id);
      if (inv) invoices.push(await invoiceView(tx, inv, m));
    }
    return { receipt: view, invoices };
  }
}
