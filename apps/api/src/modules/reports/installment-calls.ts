// A call about an unpaid installment (spec A-12 criterion 56; slice A-12-02): who may take money for
// the invoice records it (`billing.charge` in its branch, a doctor for their own patients). Kept as
// it was made: a later call is another row, and the last one shows. A repeated request answers the
// row of the first one.
import { NotFoundException } from '@nestjs/common';
import type { InstallmentCallRequest, InstallmentCallResult } from '@shifa/contracts';
import { branch, installment, installmentCall, installmentPlan, invoice, type Tx } from '@shifa/db';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { fill, userNames, writeReach } from '../billing/index.ts';
import { DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import type { Who } from './report-scope.ts';

/** The installment in force with its invoice; 404 for a replaced one, or out of the reader's reach. */
async function reachable(tx: Tx, who: Who, id: string) {
  const [found] = await tx
    .select({ row: installment, plan: installmentPlan, invoice, zone: branch.timeZone })
    .from(installment)
    .innerJoin(installmentPlan, eq(installmentPlan.id, installment.planId))
    .innerJoin(invoice, eq(invoice.id, installmentPlan.invoiceId))
    .leftJoin(branch, eq(branch.id, invoice.branchId))
    .where(and(eq(installment.id, id), isNull(installment.retiredAt)));
  if (!found) throw new NotFoundException();
  await writeReach(tx, who, found.invoice);
  return found;
}

async function isPaid(tx: Tx, found: Awaited<ReturnType<typeof reachable>>): Promise<boolean> {
  const { invoice: inv, plan, row } = found;
  if (inv.state !== 'issued' && inv.state !== 'partly_paid') return true;
  const rows = await tx
    .select()
    .from(installment)
    .where(and(eq(installment.planId, plan.id), isNull(installment.retiredAt)))
    .orderBy(asc(installment.position));
  const { paid } = fill(plan.downPaymentMinor, rows, inv.paidMinor - plan.paidBeforeMinor);
  return (paid.get(row.id) ?? 0n) >= row.amountMinor;
}

export async function addCall(
  tx: Tx,
  who: Who,
  id: string,
  body: InstallmentCallRequest,
  clock: Clock,
): Promise<InstallmentCallResult> {
  const found = await reachable(tx, who, id);
  const [held] = await tx
    .select()
    .from(installmentCall)
    .where(eq(installmentCall.commandId, body.commandId));
  const kept = held ?? (await write(tx, who, found, body, clock));
  if (kept.installmentId !== id) throw new ApiError(409, 'command_id_taken');
  const names = await userNames(tx, [kept.createdBy]);
  return {
    installmentId: id,
    lastCall: {
      result: kept.result,
      promisedOn: kept.promisedOn,
      at: kept.createdAt.toISOString(),
      byName: names.get(kept.createdBy) ?? null,
    },
  };
}

async function write(
  tx: Tx,
  who: Who,
  found: Awaited<ReturnType<typeof reachable>>,
  body: InstallmentCallRequest,
  clock: Clock,
) {
  if (await isPaid(tx, found)) throw new ApiError(409, 'installment_paid');
  const promisedOn = body.promisedOn ?? null;
  if (promisedOn !== null && promisedOn < todayIn(found.zone ?? DEFAULT_TIME_ZONE, clock)) {
    throw new RequestValidationError([
      { path: 'body.promisedOn', code: 'custom', reason: 'promise_in_past' },
    ]);
  }
  const [saved] = await tx
    .insert(installmentCall)
    .values({
      tenantId: who.scope.tenantId,
      installmentId: found.row.id,
      result: body.result,
      promisedOn,
      commandId: body.commandId,
      createdBy: who.scope.userId,
      createdAt: clock.now(),
    })
    .onConflictDoNothing({ target: [installmentCall.tenantId, installmentCall.commandId] })
    .returning();
  if (saved) return saved;
  // The same request twice at one moment: the other one's row, seen now that it is committed.
  const [other] = await tx
    .select()
    .from(installmentCall)
    .where(eq(installmentCall.commandId, body.commandId));
  if (!other) throw new Error('installment call not written');
  return other;
}
