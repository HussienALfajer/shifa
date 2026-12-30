// Writes of one refund (spec A-06 criteria 20, 33, 44; OD-205; slice A-06-07), inside the refund
// transaction once the plan is checked: a receipt of `kind: refund` numbered from the clinic's
// yearly counter with its out lines at give rates (the unit's remainder kept as its rounding, what
// the rates' move since the payment kept or cost as its exchange difference), the invoice it gives
// back from with what its paid amount falls by, negative allocations (of the payment it names first,
// then from the last lines), one `refund` drawer movement per currency, the credit it gains or spends, the invoice
// moved back (`paid` → `partly_paid` → `issued`) and owed again, the audit row (ids and codes only)
// and the kept command id.
import {
  allowLateMovement,
  auditEvent,
  cashMovement,
  markRefund,
  receipt,
  receiptInvoice,
  receiptLine,
  type Tx,
} from '@shifa/db';
import { dec, fromBase, toMinor } from '@shifa/money';
import type { RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { todayIn } from '../scheduling/index.ts';
import { type Allocated, heldByReceipt, takeFrom, writeAllocations } from './allocations.ts';
import { writeCredit } from './credit-store.ts';
import { dueOf, type InvoiceRow, linesOf } from './invoices-store.ts';
import { keepCommand, saveInvoice } from './invoices-writes.ts';
import { writtenAt } from './payments-offline.ts';
import { nextReceiptNumber } from './payments-writes.ts';
import type { RefundPlan } from './refunds-plan.ts';
import { saveSession } from './sessions-writes.ts';

export interface RefundInput {
  commandId: string;
  deviceTime: string;
  requestId: string;
  reasonCode: 'not_provided' | 'wrong_charge' | 'patient_request' | 'other';
  note: string | null;
  /** Taken offline (A-06-08): as a payment's (`WriteInput.offline`). */
  offline?: { provisionalNumber: number; deviceId: string; late: boolean } | undefined;
}

/**
 * Negative allocations of `amount`: of what the payment it names brought, then of the rest, from the
 * invoice's last lines first. Each leaves the doctor it was collected for.
 */
async function takeBack(
  tx: Tx,
  scope: RequestScope,
  row: InvoiceRow,
  receiptId: string,
  {
    paidDrop: amount,
    from,
    fromReceiptId,
  }: Pick<RefundPlan, 'paidDrop' | 'from' | 'fromReceiptId'>,
): Promise<void> {
  const held = await heldByReceipt(tx, row.id);
  const of = from ?? (await linesOf(tx, [row.id])).reverse().map(({ id }) => ({ id, amount }));
  /** By line and doctor. */
  const back = new Map<string, Allocated>();
  let left = amount;
  for (const isNamed of fromReceiptId === null ? [false] : [true, false]) {
    for (const { id: lineId, amount: most } of of) {
      const parts = (held.get(lineId) ?? []).filter(
        (p) => (p.receiptId === fromReceiptId) === isNamed,
      );
      for (const { part, amount: take } of takeFrom(parts, most < left ? most : left)) {
        const key = `${lineId} ${part.doctor ?? ''}`;
        const before = back.get(key)?.amount ?? 0n;
        const own = { invoiceId: row.id, lineId, doctor: part.doctor };
        back.set(key, { ...own, amount: before - take });
        left -= take;
      }
    }
  }
  await writeAllocations(tx, { tenantId: scope.tenantId, receiptId }, [...back.values()]);
}

export async function writeRefund(
  tx: Tx,
  scope: RequestScope,
  plan: RefundPlan,
  input: RefundInput,
  clock: Clock,
): Promise<string> {
  const late = input.offline?.late === true;
  const at = writtenAt(plan.session, late, clock.now());
  if (late) await tx.execute(allowLateMovement);
  const year = Number(todayIn(plan.money.zone, clock).slice(0, 4));
  const number = await nextReceiptNumber(tx, scope.tenantId, year);
  const toCash = plan.to === 'cash';
  const { rounding, exchange } = toCash ? plan.kept : { rounding: 0n, exchange: 0n };
  const keptIn =
    rounding > 0n
      ? toMinor(fromBase(plan.table, plan.currency, dec(rounding.toString()), 'give'))
      : 0n;
  // A cut below one minor unit of the receipt's currency is no rounding line: it stays counted.
  const moved = exchange + (keptIn === 0n ? rounding : 0n);
  const [saved] = await tx
    .insert(receipt)
    .values({
      tenantId: scope.tenantId,
      branchId: plan.branchId,
      sessionId: plan.session?.id ?? null,
      patientId: plan.patientId,
      cashierMemberId: plan.memberId,
      kind: 'refund',
      numberYear: year,
      number,
      currency: plan.currency,
      baseCurrency: plan.money.base,
      roundingMinor: keptIn !== 0n ? keptIn : null,
      roundingBaseMinor: keptIn !== 0n ? rounding : null,
      exchangeBaseMinor: moved !== 0n ? moved : null,
      toCreditMinor: toCash ? null : plan.total,
      reasonCode: input.reasonCode,
      note: input.note,
      refundsReceiptId: plan.fromReceiptId,
      commandId: input.commandId,
      ...(input.offline
        ? {
            offline: true,
            provisionalNumber: input.offline.provisionalNumber,
            provisionalDeviceId: input.offline.deviceId,
            late,
          }
        : {}),
      createdBy: scope.userId,
      createdAt: at,
    })
    .returning({ id: receipt.id });
  if (!saved) throw new Error('refund not written');
  const receiptId = saved.id;
  for (const [position, l] of plan.lines.entries()) {
    await tx.insert(receiptLine).values({
      tenantId: scope.tenantId,
      receiptId,
      position,
      direction: 'out',
      currency: l.currency,
      amountMinor: l.amount,
      rateId: l.rateId,
      rate: l.rate,
      rateKind: 'give',
      invoiceEquivalentMinor: l.invoiceEquivalent,
      baseEquivalentMinor: l.baseEquivalent,
      how: 'nearest_unit',
      nonCash: false,
      reference: null,
      credit: false,
    });
    if (plan.session) {
      await tx.insert(cashMovement).values({
        tenantId: scope.tenantId,
        sessionId: plan.session.id,
        kind: 'refund',
        currency: l.currency,
        amountMinor: -l.amount,
        nonCash: false,
        receiptId,
        late,
        createdBy: scope.userId,
        createdAt: at,
      });
    }
  }
  const row = plan.invoice;
  if (row) {
    await tx.insert(receiptInvoice).values({
      tenantId: scope.tenantId,
      receiptId,
      invoiceId: row.id,
      position: 0,
      appliedMinor: plan.paidDrop,
    });
    // The invoice guard takes the fall in what it has paid from this refund (savepoints too).
    await tx.execute(markRefund(receiptId));
    if (row.state !== 'draft') await takeBack(tx, scope, row, receiptId, plan);
    const paid = row.paidMinor - plan.paidDrop;
    let state = row.state;
    if (row.state !== 'draft') {
      state = paid === 0n ? 'issued' : paid < dueOf(row) ? 'partly_paid' : 'paid';
    }
    await saveInvoice(tx, row, scope, at, { paidMinor: paid, state });
  }
  if (!toCash || !row) {
    await writeCredit(tx, scope, {
      patientId: plan.patientId,
      branchId: plan.branchId,
      source: toCash ? 'refunded' : 'refund_to_credit',
      amount: toCash ? -plan.used : plan.total,
      base: plan.money.base,
      receiptId,
      invoiceId: row?.id ?? null,
      at,
    });
  }
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: receiptId,
    event: 'billing.refund_issued',
    requestId: input.requestId,
    data: { reasonCode: input.reasonCode, to: plan.to },
  });
  await keepCommand(tx, scope, {
    commandId: input.commandId,
    deviceTime: input.deviceTime,
    kind: 'refund',
    targetId: receiptId,
  });
  if (plan.session && !late) await saveSession(tx, plan.session, at, {});
  return receiptId;
}
