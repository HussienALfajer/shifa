// `PUT /billing/invoices/:id/plan` (spec A-06 criteria 19, 33, 43; A-06-01 gap 21; slice A-06-07;
// contract rows «التقسيط» `planNew`, `planEdit`): `billing.charge` in the invoice's branch (the
// doctor's own patients only), `expectVersion` (409 `stale`), an issued or partly paid invoice
// (409 `not_issued`). The down payment and the installments add up to what was owed when the plan
// was first made (400 `plan_sum_mismatch` with `difference`); a new date is today or later in the
// branch (400 `past_due_date`). An edit keeps what payments reached unchanged (409
// `paid_installment_locked`): those rows stay, the others are retired and new rows written. The
// invoice's version moves on (its signal), the plan's own version too; audited (counts only).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Invoice, PlanRemindersRequest, PlanRequest } from '@shifa/contracts';
import { auditEvent, installment, installmentPlan, type Tx } from '@shifa/db';
import { eq, inArray } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type Who, writeReach } from './invoice-access.ts';
import {
  dueOf,
  findInvoice,
  type InvoiceRow,
  invoiceView,
  lockInvoice,
  money,
  moneyOf,
} from './invoices-store.ts';
import { invalid, saveInvoice } from './invoices-writes.ts';
import { activeRows, fill, findPlan, type InstallmentRow, type PlanRow } from './plans-store.ts';

const locked = () => new ApiError(409, 'paid_installment_locked');

/** 409 unless the request keeps the down payment and the rows payments reached as they are. */
function assertKept(
  plan: PlanRow,
  rows: readonly InstallmentRow[],
  row: InvoiceRow,
  body: PlanRequest,
): InstallmentRow[] {
  const filled = fill(plan.downPaymentMinor, rows, row.paidMinor - plan.paidBeforeMinor);
  if (filled.downPaid > 0n && BigInt(body.downPayment) !== plan.downPaymentMinor) throw locked();
  const reached = rows.filter((r) => (filled.paid.get(r.id) ?? 0n) > 0n);
  for (const [i, r] of reached.entries()) {
    const asked = body.installments[i];
    if (asked?.dueDate !== r.dueDate || BigInt(asked.amount) !== r.amountMinor) throw locked();
  }
  return reached;
}

@Injectable()
export class BillingPlansService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  save(who: Who, id: string, body: PlanRequest, requestId: string): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const found = await findInvoice(tx, id);
      if (!found) throw new NotFoundException();
      await writeReach(tx, who, found);
      const row = await lockInvoice(tx, id);
      if (!row) throw new NotFoundException();
      const m = await moneyOf(tx, scope.tenantId, row.branchId, this.clock);
      if (row.version !== body.expectVersion) {
        const error = new ApiError(409, 'stale');
        error.figures = { invoice: await invoiceView(tx, row, m) };
        throw error;
      }
      if (row.state !== 'issued' && row.state !== 'partly_paid') {
        throw new ApiError(409, 'not_issued');
      }
      const plan = await findPlan(tx, id);
      const rows = plan ? await activeRows(tx, plan.id) : [];
      const kept = plan ? assertKept(plan, rows, row, body) : [];
      const paidBefore = plan?.paidBeforeMinor ?? row.paidMinor;
      const sum = body.installments.reduce(
        (s, i) => s + BigInt(i.amount),
        BigInt(body.downPayment),
      );
      const owed = dueOf(row) - paidBefore;
      if (sum !== owed) {
        throw new RequestValidationError(
          [{ path: 'body.installments', code: 'custom', reason: 'plan_sum_mismatch' }],
          { difference: money(row.currency, owed - sum) },
        );
      }
      for (const [i, asked] of body.installments.entries()) {
        if (i >= kept.length && asked.dueDate < m.today) {
          throw invalid(`body.installments.${String(i)}.dueDate`, 'past_due_date');
        }
      }
      const at = this.clock.now();
      const planId = await this.#write(tx, who, row, plan, rows, kept, body, paidBefore, at);
      const saved = await saveInvoice(tx, row, scope, at, {});
      await tx.insert(auditEvent).values({
        tenantId: scope.tenantId,
        actorId: scope.userId,
        targetId: row.id,
        event: 'billing.plan_changed',
        requestId,
        data: { planId, installments: body.installments.length, edit: plan !== null },
      });
      return invoiceView(tx, saved, m);
    });
  }

  /** «لا تذكّر» (A-09-03): neither the plan's version nor the invoice's rises. */
  reminders(who: Who, id: string, body: PlanRemindersRequest, requestId: string): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const found = await findInvoice(tx, id);
      if (!found) throw new NotFoundException();
      await writeReach(tx, who, found);
      const row = await lockInvoice(tx, id);
      const plan = row ? await findPlan(tx, id) : null;
      if (!row || !plan) throw new NotFoundException();
      if (plan.remindersOn !== body.on) {
        if (plan.version !== body.expectVersion) throw new ApiError(409, 'stale');
        await tx
          .update(installmentPlan)
          .set({ remindersOn: body.on })
          .where(eq(installmentPlan.id, plan.id));
        await tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId: row.id,
          event: 'billing.plan_reminders_changed',
          requestId,
          data: { planId: plan.id, on: body.on },
        });
      }
      return invoiceView(tx, row, await moneyOf(tx, scope.tenantId, row.branchId, this.clock));
    });
  }

  async #write(
    tx: Tx,
    who: Who,
    row: InvoiceRow,
    plan: PlanRow | null,
    rows: readonly InstallmentRow[],
    kept: readonly InstallmentRow[],
    body: PlanRequest,
    paidBefore: bigint,
    at: Date,
  ): Promise<string> {
    const { scope } = who;
    let planId: string;
    if (plan) {
      planId = plan.id;
      await tx
        .update(installmentPlan)
        .set({
          version: plan.version + 1,
          downPaymentMinor: BigInt(body.downPayment),
          updatedBy: scope.userId,
          updatedAt: at,
        })
        .where(eq(installmentPlan.id, plan.id));
      const keptIds = new Set(kept.map((r) => r.id));
      const retire = rows.filter((r) => !keptIds.has(r.id)).map((r) => r.id);
      if (retire.length > 0) {
        await tx.update(installment).set({ retiredAt: at }).where(inArray(installment.id, retire));
      }
    } else {
      const [made] = await tx
        .insert(installmentPlan)
        .values({
          tenantId: scope.tenantId,
          invoiceId: row.id,
          downPaymentMinor: BigInt(body.downPayment),
          paidBeforeMinor: paidBefore,
          createdBy: scope.userId,
          updatedBy: scope.userId,
          createdAt: at,
          updatedAt: at,
        })
        .returning({ id: installmentPlan.id });
      if (!made) throw new Error('plan not written');
      planId = made.id;
    }
    for (const [position, asked] of body.installments.entries()) {
      if (position < kept.length) continue;
      await tx.insert(installment).values({
        tenantId: scope.tenantId,
        planId,
        position,
        dueDate: asked.dueDate,
        amountMinor: BigInt(asked.amount),
        createdAt: at,
      });
    }
    return planId;
  }
}
