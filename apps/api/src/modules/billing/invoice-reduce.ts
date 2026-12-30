// Taking units of treatments off an issued invoice (spec B-02b criteria 17–21; slice B-02-07), in the
// caller's transaction, which holds the invoice. It keeps its number, its date, its lines and its
// payments; a numbered, dated, append-only reduction names the lines and the units. In this order:
// * what was paid above what stays goes back (excess-back.ts), from the lines the plan says;
// * the reduction and its lines, and what the invoice asks for falls by it; one that asks for no more
//   than it was paid is `paid`;
// * what other lines still hold above their cost moves to those that stay, as pairs of allocations on
//   the receipt the money came with that sum to zero;
// * the installments lose it from the last one back.
import type { ExcessAs, InvoiceReduction, Receipt } from '@shifa/contracts';
import {
  installment,
  installmentPlan,
  invoiceReduction,
  invoiceReductionLine,
  type Tx,
} from '@shifa/db';
import { and, eq, inArray, max } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { derivedId } from '../../platform/derived-id.ts';
import {
  type Allocated,
  type HeldOf,
  heldByReceipt,
  lineDoctorsAt,
  writeAllocations,
} from './allocations.ts';
import { giveBack } from './excess-back.ts';
import type { Who } from './invoice-access.ts';
import { reductionsOf } from './invoice-reductions.ts';
import { dueOf, findInvoice, type InvoiceRow } from './invoices-store.ts';
import { saveInvoice } from './invoices-writes.ts';
import { insertRows } from './plans-writes.ts';
import { findReceipt, receiptView } from './receipts-store.ts';
import type { ReductionPlan, ScheduleCut } from './reduction-plan.ts';

export interface Reducing {
  readonly who: Who;
  readonly clock: Clock;
  readonly at: Date;
  readonly requestId: string;
  readonly commandId: string;
  readonly reason: string;
  /** What to do with an excess. */
  readonly as: ExcessAs;
}
export async function reduceInvoice(tx: Tx, by: Reducing, plan: ReductionPlan): Promise<void> {
  const { who, at, commandId, reason } = by;
  const { tenantId, userId } = who.scope;
  const { id: invoiceId } = plan.invoice;
  const back = plan.excess > 0n ? await excessBack(tx, by, plan) : null;
  const row = await findInvoice(tx, invoiceId);
  if (!row) throw new Error('an invoice reduced and not found');
  const { number, reduced } = { number: await nextNumber(tx, invoiceId), reduced: plan.amount };
  const [made] = await tx
    .insert(invoiceReduction)
    .values({
      ...{ tenantId, invoiceId, number, amountMinor: reduced, reason, commandId },
      excessAs: back?.as ?? null,
      excessMinor: back ? plan.excess : null,
      receiptId: back?.receiptId ?? null,
      ...{ createdBy: userId, createdAt: at },
    })
    .returning({ id: invoiceReduction.id });
  if (!made) throw new Error('a reduction not written');
  const inBase = baseParts(row, plan);
  await tx.insert(invoiceReductionLine).values(
    plan.parts.map(({ id: invoiceLineId, units, amount: amountMinor }, i) => ({
      ...{ tenantId, reductionId: made.id, invoiceId, invoiceLineId, units, amountMinor },
      baseMinor: inBase[i] ?? null,
    })),
  );
  const reducedMinor = row.reducedMinor + reduced;
  const due = dueOf({ ...row, reducedMinor });
  const state = row.paidMinor === due ? 'paid' : row.paidMinor > 0n ? 'partly_paid' : 'issued';
  await saveInvoice(tx, row, who.scope, at, { reducedMinor, state });
  await moveHeld(tx, by, { ...plan, reductionId: made.id });
  if (plan.schedule && reduced > 0n) await cutRows(tx, by, plan.schedule, due);
}

const excessBack = (tx: Tx, by: Reducing, { invoice, excess: amount, settled }: ReductionPlan) =>
  giveBack(
    tx,
    by.who,
    by.clock,
    { invoice, amount, from: settled.back, as: by.as },
    {
      // One command may reduce several invoices: each gives back by a command of its own.
      commandId: derivedId(`reduction:${by.commandId}:${invoice.id}`),
      deviceTime: by.at.toISOString(),
      requestId: by.requestId,
      ...{ reasonCode: 'not_provided', note: null },
    },
  );

async function nextNumber(tx: Tx, invoiceId: string): Promise<number> {
  const [last] = await tx
    .select({ number: max(invoiceReduction.number) })
    .from(invoiceReduction)
    .where(eq(invoiceReduction.invoiceId, invoiceId));
  return (last?.number ?? 0) + 1;
}

/**
 * Each part in the base currency at the rate the invoice was issued at: of what is reduced in all, so
 * that an invoice reduced to nothing has nothing left there either.
 */
function baseParts(row: InvoiceRow, { parts }: ReductionPlan): (bigint | null)[] {
  const { baseTotalMinor: base, totalMinor: total } = row;
  if (base === null) return parts.map(() => null);
  const worth = (minor: bigint) => (total === 0n ? 0n : (2n * base * minor + total) / (2n * total));
  let off = row.reducedMinor;
  return parts.map(({ amount }) => {
    const before = worth(off);
    off += amount;
    return worth(off) - before;
  });
}

/** What the lines hold above their cost, counted for those that stay from now on (criterion 21). */
async function moveHeld(
  tx: Tx,
  { who, at }: Reducing,
  { invoice, settled: { moves }, reductionId }: ReductionPlan & { readonly reductionId: string },
): Promise<void> {
  if (moves.length === 0) return;
  const held = await heldByReceipt(tx, invoice.id);
  const doctors = await lineDoctorsAt(
    tx,
    moves.map((m) => m.to),
    at,
  );
  const pairs = new Map<string, Allocated[]>();
  for (const { from, to, amount } of moves) {
    const parts = held.get(from) ?? [];
    let left = amount;
    const rest: HeldOf[] = [];
    for (const part of parts) {
      const take = part.amount < left ? part.amount : left;
      left -= take;
      if (take < part.amount) rest.push({ ...part, amount: part.amount - take });
      if (take === 0n) continue;
      const of = { invoiceId: invoice.id, amount: take };
      pairs.set(part.receiptId, [
        ...(pairs.get(part.receiptId) ?? []),
        { ...of, lineId: from, doctor: part.doctor, amount: -take },
        { ...of, lineId: to, doctor: doctors.get(to) ?? null },
      ]);
    }
    if (left > 0n) throw new Error('a line holds what no receipt brought');
    held.set(from, rest);
  }
  const { tenantId } = who.scope;
  for (const [receiptId, rows] of pairs) {
    await writeAllocations(tx, { tenantId, receiptId }, rows, reductionId);
  }
}

/** The rows that went are retired; the last one that stays is written again when it is smaller. */
async function cutRows(
  tx: Tx,
  { who, at }: Reducing,
  { plan, before, after }: ScheduleCut,
  due: bigint,
): Promise<void> {
  const { tenantId, userId } = who.scope;
  const kept = after.rows.filter((r) => before.some((b) => b.id === r.id && b.amount === r.amount));
  const stay = new Set(kept.map((r) => r.id));
  const gone = before.flatMap((r) => (stay.has(r.id) ? [] : [r.id]));
  if (gone.length > 0) {
    await tx
      .update(installment)
      .set({ retiredAt: at })
      .where(and(eq(installment.planId, plan.id), inArray(installment.id, gone)));
  }
  await insertRows(tx, { tenantId, at }, plan.id, after.rows, kept.length);
  const scheduled = after.rows.reduce((s, r) => s + r.amount, after.downPayment);
  const paidBefore = due - scheduled;
  await tx
    .update(installmentPlan)
    .set({
      ...{ version: plan.version + 1, downPaymentMinor: after.downPayment },
      // Paid before the plan was made and above what stays: it went back too.
      paidBeforeMinor: paidBefore < plan.paidBeforeMinor ? paidBefore : plan.paidBeforeMinor,
      ...{ updatedBy: userId, updatedAt: at },
    })
    .where(eq(installmentPlan.id, plan.id));
}

/** What a command took off invoices, and the receipts of what it gave back, the first first. */
export async function reductionsBy(
  tx: Tx,
  commandId: string,
): Promise<{ reductions: InvoiceReduction[]; receipts: Receipt[] }> {
  const { id, invoiceId, receiptId } = invoiceReduction;
  const rows = await tx
    .select({ id, invoiceId, receiptId })
    .from(invoiceReduction)
    .where(eq(invoiceReduction.commandId, commandId))
    .orderBy(id);
  const reductions: InvoiceReduction[] = [];
  const receipts: Receipt[] = [];
  for (const made of rows) {
    const row = await findInvoice(tx, made.invoiceId);
    const own = row && (await reductionsOf(tx, row)).find((r) => r.id === made.id);
    if (!own) throw new Error('a reduction written and not found');
    reductions.push(own);
    const given = made.receiptId === null ? null : await findReceipt(tx, made.receiptId);
    if (given) receipts.push(await receiptView(tx, given));
  }
  return { reductions, receipts };
}
