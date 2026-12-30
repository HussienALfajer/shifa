// Writes of one payment (spec A-06 criteria 15, 16, 21, 30, 33; slice A-06-06), inside the payment
// transaction once the plan is checked: the receipt numbered from the clinic's yearly counter, its
// lines, the invoices it paid and the allocation to their lines; one cash movement per currency
// net of change (a `sale` above zero, a `change` below, none at zero) and one non-cash `sale` for
// transfers; the invoices' paid amount, state and currency lock; the override audit rows (ids and
// codes only); the first posting lock and the session's signal.
import {
  allowLateMovement,
  auditEvent,
  cashMovement,
  receipt,
  receiptCounter,
  receiptInvoice,
  receiptLine,
  type Tx,
} from '@shifa/db';
import { type Currency, crossRate } from '@shifa/money';
import { sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { todayIn } from '../scheduling/index.ts';
import { allocate } from './allocations.ts';
import { writeCredit } from './credit-store.ts';
import { dueOf } from './invoices-store.ts';
import { keepCommand, saveInvoice } from './invoices-writes.ts';
import { writtenAt } from './payments-offline.ts';
import type { Plan } from './payments-plan.ts';
import { markFirstPosting, saveSession } from './sessions-writes.ts';

/** The clinic's next receipt number of `year`. */
export async function nextReceiptNumber(tx: Tx, tenantId: string, year: number): Promise<number> {
  const [row] = await tx
    .insert(receiptCounter)
    .values({ tenantId, year, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [receiptCounter.tenantId, receiptCounter.year],
      set: { lastNumber: sql`${receiptCounter.lastNumber} + 1` },
    })
    .returning({ n: receiptCounter.lastNumber });
  if (!row) throw new Error('receipt counter not written');
  return row.n;
}

/** Each currency's cash moved (tenders less change) and the non-cash total. */
function drawerMoves(plan: Plan): { cash: Map<Currency, bigint>; nonCash: bigint } {
  const cash = new Map<Currency, bigint>();
  let nonCash = 0n;
  for (const l of plan.lines) {
    if (l.credit) continue;
    if (l.nonCash) {
      nonCash += l.amount;
      continue;
    }
    const signed = l.direction === 'in' ? l.amount : -l.amount;
    cash.set(l.currency, (cash.get(l.currency) ?? 0n) + signed);
  }
  return { cash, nonCash };
}

export interface WriteInput {
  commandId: string;
  deviceTime: string;
  requestId: string;
  /**
   * Taken offline (A-06-08): the number the device printed, and `late` on a session closed before
   * the device synced (OD-208): the receipt and its movements are a difference for review, the
   * session's approved count and version stay as they were.
   */
  offline?: { provisionalNumber: number; deviceId: string; late: boolean } | undefined;
}

/** Writes the receipt and everything it moves; returns the receipt id. */
export async function writePayment(
  tx: Tx,
  scope: RequestScope,
  plan: Plan,
  input: WriteInput,
  clock: Clock,
): Promise<string> {
  const late = input.offline?.late === true;
  const at = writtenAt(plan.session, late, clock.now());
  if (late) await tx.execute(allowLateMovement);
  const year = Number(todayIn(plan.money.zone, clock).slice(0, 4));
  const number = await nextReceiptNumber(tx, scope.tenantId, year);
  const { rounding, toCredit } = plan.result;
  const [saved] = await tx
    .insert(receipt)
    .values({
      tenantId: scope.tenantId,
      branchId: plan.branchId,
      sessionId: plan.session.id,
      patientId: plan.patientId,
      cashierMemberId: plan.session.memberId,
      kind: plan.kind,
      numberYear: year,
      number,
      currency: plan.currency,
      baseCurrency: plan.money.base,
      roundingMinor: rounding?.minor ?? null,
      roundingBaseMinor: rounding?.baseEquivalent ?? null,
      toCreditMinor: toCredit && toCredit.minor > 0n ? toCredit.minor : null,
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
  if (!saved) throw new Error('receipt not written');
  const receiptId = saved.id;
  for (const [position, l] of plan.lines.entries()) {
    await tx.insert(receiptLine).values({
      tenantId: scope.tenantId,
      receiptId,
      position,
      direction: l.direction,
      currency: l.currency,
      amountMinor: l.amount,
      rateId: l.rateId,
      overrideRate: l.override?.rate ?? null,
      overrideReasonCode: l.override?.reasonCode ?? null,
      rate: l.rate,
      rateKind: l.rateKind,
      invoiceEquivalentMinor: l.invoiceEquivalent,
      baseEquivalentMinor: l.baseEquivalent,
      how: l.how,
      nonCash: l.nonCash,
      reference: l.reference,
      credit: l.credit,
    });
  }
  for (const [position, row] of plan.rows.entries()) {
    const part = plan.parts[position];
    await tx.insert(receiptInvoice).values({
      tenantId: scope.tenantId,
      receiptId,
      invoiceId: row.id,
      position,
      appliedMinor: part?.applied ?? 0n,
      rate:
        row.currency === plan.currency
          ? null
          : crossRate(plan.table, row.currency, plan.currency, 'receive').toString(),
    });
  }
  // Taken offline, it counts for whose the line was when the desk took it.
  const device = new Date(input.deviceTime);
  const counts = input.offline && device < at ? device : at;
  await allocate(tx, { tenantId: scope.tenantId, receiptId }, plan.allocations, counts);
  const moves = drawerMoves(plan);
  const movement = (currency: Currency, amountMinor: bigint, nonCash: boolean) =>
    tx.insert(cashMovement).values({
      tenantId: scope.tenantId,
      sessionId: plan.session.id,
      kind: amountMinor > 0n ? 'sale' : 'change',
      currency,
      amountMinor,
      nonCash,
      receiptId,
      late,
      createdBy: scope.userId,
      createdAt: at,
    });
  for (const [currency, amount] of moves.cash) {
    if (amount !== 0n) await movement(currency, amount, false);
  }
  if (moves.nonCash > 0n) await movement('SYP', moves.nonCash, true);
  for (const [i, row] of plan.rows.entries()) {
    const applied = plan.parts[i]?.applied ?? 0n;
    if (applied === 0n) continue;
    const paid = row.paidMinor + applied;
    const lock = row.currencyLock ?? (plan.kind === 'deposit' ? 'deposit' : 'payment');
    // A draft holds its deposit until it is issued (A-06-07, OD-206).
    const state = plan.draft ? 'draft' : paid === dueOf(row) ? 'paid' : 'partly_paid';
    await saveInvoice(tx, row, scope, at, {
      paidMinor: paid,
      state,
      currencyLock: lock,
      ...(plan.draft ? { currencyChosen: true } : {}),
    });
  }
  await writeCreditMoves(tx, scope, plan, receiptId, at);
  for (const o of plan.overrides) {
    await tx.insert(auditEvent).values({
      tenantId: scope.tenantId,
      actorId: scope.userId,
      targetId: receiptId,
      event: 'billing.rate_override_applied',
      requestId: input.requestId,
      data: {
        currency: o.currency,
        reasonCode: o.reasonCode,
        ...(o.rateId ? { rateId: o.rateId } : {}),
      },
    });
  }
  if (plan.chosenByCashier) {
    const lineIds = plan.allocations.map((a) => a.lineId);
    await tx.insert(auditEvent).values({
      tenantId: scope.tenantId,
      actorId: scope.userId,
      targetId: receiptId,
      event: 'billing.allocation_chosen',
      requestId: input.requestId,
      // The row's data is limited to 1 KB; every line stays on the receipt's allocations.
      data: { lines: lineIds.length, lineIds: lineIds.slice(0, 20) },
    });
  }
  await keepCommand(tx, scope, {
    commandId: input.commandId,
    deviceTime: input.deviceTime,
    kind: plan.kind,
    targetId: receiptId,
  });
  await markFirstPosting(tx, scope.tenantId, at);
  if (!late) await saveSession(tx, plan.session, at, {});
  return receiptId;
}

/** The credit spent (`applied`) and the credit gained (`deposit`, `receipt_residue`). */
async function writeCreditMoves(
  tx: Tx,
  scope: RequestScope,
  plan: Plan,
  receiptId: string,
  at: Date,
): Promise<void> {
  const base = plan.money.base;
  const invoiceId = plan.rows[0]?.id ?? null;
  const spent = plan.lines.find((l) => l.credit);
  if (spent) {
    await writeCredit(tx, scope, {
      patientId: plan.patientId,
      branchId: plan.branchId,
      source: 'applied',
      amount: -spent.amount,
      base,
      receiptId,
      invoiceId,
      from: {
        currency: plan.currency,
        minor: spent.invoiceEquivalent,
        rate: crossRate(plan.table, base, plan.currency, 'receive').toString(),
      },
      at,
    });
  }
  const gained = plan.result.toCredit;
  if (!gained || gained.minor <= 0n) return;
  const tenders = plan.lines.filter((l) => l.direction === 'in' && !l.credit);
  const only = tenders.length === 1 ? tenders[0] : undefined;
  const deposit = plan.rows.length === 0;
  await writeCredit(tx, scope, {
    patientId: plan.patientId,
    branchId: plan.branchId,
    source: deposit ? 'deposit' : 'receipt_residue',
    amount: gained.minor,
    base,
    receiptId,
    invoiceId,
    from: deposit && only ? { currency: only.currency, minor: only.amount, rate: only.rate } : null,
    at,
  });
}
