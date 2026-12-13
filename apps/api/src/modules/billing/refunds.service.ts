// Refunds (spec A-06 criteria 20, 44, 13, 33; A-06-01 gaps 22–25; OD-205; slice A-06-07): the
// preview (the cap, the lines at give rates, what the drawer lacks with SYP offered) and the
// refund, idempotent on `commandId` (a retry answers the first receipt). See refunds-plan.ts for
// the checks and refunds-writes.ts for what a refund writes.
import { Inject, Injectable } from '@nestjs/common';
import type {
  Money,
  ReceiptLine,
  RefundPreview,
  RefundPreviewRequest,
  RefundRequest,
  RefundResult,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type Currency, dec, floorToUnit, fromBase, majorToMinor } from '@shifa/money';
import { sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { assertBillingDevice, type Who } from './invoice-access.ts';
import { findInvoice, invoiceView, money, moneyOf } from './invoices-store.ts';
import { replayOf } from './invoices-writes.ts';
import { findReceipt, receiptView } from './receipts-store.ts';
import { type RefundPlan, refundPlan } from './refunds-plan.ts';
import { writeRefund } from './refunds-writes.ts';
import { expectedCash } from './sessions-store.ts';
import { billingValues } from './settings-store.ts';

function lineWire(plan: RefundPlan, l: RefundPlan['lines'][number]): ReceiptLine {
  return {
    direction: 'out',
    currency: l.currency,
    amount: money(l.currency, l.amount),
    rateId: l.rateId,
    override: null,
    rate: l.rate,
    rateKind: 'give',
    invoiceEquivalent: money(plan.currency, l.invoiceEquivalent),
    baseEquivalent: money(plan.money.base, l.baseEquivalent),
    how: 'nearest_unit',
    nonCash: false,
    reference: null,
    credit: false,
  };
}

@Injectable()
export class BillingRefundsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  preview(who: Who, body: RefundPreviewRequest): Promise<RefundPreview> {
    return this.tenants.run(who.scope, async (tx) => {
      const plan = await refundPlan({ tx, who, clock: this.clock }, body, false);
      const base = plan.money.base;
      const short = await this.#short(tx, plan);
      return {
        cap: {
          base: money(base, plan.cap.base),
          perCurrency: [...plan.cap.perCurrency].map(([c, v]) => money(c, v)),
        },
        to: plan.to,
        lines: plan.lines.map((l) => lineWire(plan, l)),
        total: money(base, plan.total),
        toCredit: plan.to === 'credit' ? money(base, plan.total) : null,
        drawerShort: short,
        sypOffer: short.length > 0 ? await this.#sypOffer(tx, who, plan) : null,
      };
    });
  }

  refund(who: Who, body: RefundRequest, requestId: string): Promise<RefundResult> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      await assertBillingDevice(tx, who);
      // A retry racing the first request waits for it, then answers its receipt.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${scope.tenantId}), hashtext(${body.commandId}))`,
      );
      const prior = await replayOf(tx, scope, body.commandId, 'refund');
      if (prior) return this.#result(tx, prior);
      const plan = await refundPlan({ tx, who, clock: this.clock }, body, true);
      const id = await writeRefund(
        tx,
        scope,
        plan,
        {
          commandId: body.commandId,
          deviceTime: body.deviceTime,
          requestId,
          reasonCode: body.reasonCode,
          note: body.note ?? null,
        },
        this.clock,
      );
      return this.#result(tx, id);
    });
  }

  /** Currencies the drawer cannot cover after this refund's lines (gap 24). */
  async #short(tx: Tx, plan: RefundPlan): Promise<Currency[]> {
    if (!plan.session || plan.lines.length === 0) return [];
    const expected = await expectedCash(tx, plan.session.id);
    return plan.lines
      .filter((l) => (expected.get(l.currency) ?? 0n) < l.amount)
      .map((l) => l.currency);
  }

  /** The whole refund in SYP at today's give rate, rounded down to the cash unit. */
  async #sypOffer(tx: Tx, who: Who, plan: RefundPlan): Promise<Money | null> {
    if (!plan.money.enabled.includes('SYP')) return null;
    if (plan.money.base !== 'SYP' && !plan.table.rates.SYP) return null;
    const values = await billingValues(tx, who.scope.tenantId);
    const amount = floorToUnit(
      fromBase(plan.table, 'SYP', dec(plan.total.toString()), 'give'),
      majorToMinor('SYP', values.cashUnits.SYP),
    );
    return amount > 0n ? money('SYP', amount) : null;
  }

  async #result(tx: Tx, receiptId: string): Promise<RefundResult> {
    const row = await findReceipt(tx, receiptId);
    if (!row) throw new Error('refund missing');
    const view = await receiptView(tx, row);
    const invoiceId = view.invoiceIds[0];
    const inv = invoiceId ? await findInvoice(tx, invoiceId) : null;
    const m = await moneyOf(tx, row.tenantId, row.branchId, this.clock);
    return { receipt: view, invoice: inv ? await invoiceView(tx, inv, m) : null };
  }
}
