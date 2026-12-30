// What taking units of treatments off an issued invoice comes to (spec B-02b criteria 17–21; slice
// B-02-07), worked out for the preview and for the act alike: what each line loses, what the invoice
// owes then, what was paid above that, which line the money leaves and which it moves to, and the
// installments that stay. Nothing is written here.
import { invoice, invoiceReductionLine, type Tx } from '@shifa/db';
import {
  type Cut,
  type CutLine,
  type CutPart,
  type CutSchedule,
  costOf,
  cutLines,
  cutSchedule,
  type ScheduleRow,
  type Settled,
  settleLines,
} from '@shifa/dental-plans';
import { eq, inArray, sql } from 'drizzle-orm';
import { dueOf, type InvoiceRow, linesOf } from './invoices-store.ts';
import { netOfLines } from './payment-rules.ts';
import { lineMoneyOf } from './plan-accounts.ts';
import { activeRows, findPlan, type PlanRow } from './plans-store.ts';

export interface ScheduleCut {
  readonly plan: PlanRow;
  readonly before: readonly ScheduleRow[];
  readonly after: CutSchedule;
}
export interface ReductionPlan {
  readonly invoice: InvoiceRow;
  readonly parts: readonly CutPart[];
  /** Off the invoice in all. */
  readonly amount: bigint;
  /** Still asked for after it. */
  readonly due: bigint;
  /** Paid above that: it goes back to the patient. */
  readonly excess: bigint;
  readonly settled: Settled;
  readonly schedule: ScheduleCut | null;
}

/** The units reductions took off each line before. */
async function goneByLine(tx: Tx, invoiceId: string): Promise<Map<string, number>> {
  const rows = await tx
    .select({
      lineId: invoiceReductionLine.invoiceLineId,
      units: sql<number>`sum(${invoiceReductionLine.units})::int`,
    })
    .from(invoiceReductionLine)
    .where(eq(invoiceReductionLine.invoiceId, invoiceId))
    .groupBy(invoiceReductionLine.invoiceLineId);
  return new Map(rows.map((r) => [r.lineId, r.units]));
}

/** Its lines as they are, in order. */
async function linesNow(tx: Tx, row: InvoiceRow): Promise<CutLine[]> {
  const lines = await linesOf(tx, [row.id]);
  const nets = netOfLines({
    total: row.totalMinor,
    lines: lines.map((l) => ({ id: l.id, total: l.totalMinor, agreed: l.treatment === 'plan' })),
  });
  const gone = await goneByLine(tx, row.id);
  const money = await lineMoneyOf(tx, [row.id]);
  return lines.map(({ id, quantity: units }) => ({
    ...{ id, units, net: nets.get(id) ?? 0n, gone: gone.get(id) ?? 0 },
    held: money.get(id)?.held ?? 0n,
  }));
}

/** `cuts`: units of its treatments' lines, no more than are left of each. */
export async function planReduction(
  tx: Tx,
  row: InvoiceRow,
  cuts: readonly Cut[],
): Promise<ReductionPlan> {
  const before = await linesNow(tx, row);
  const parts = cutLines(before, cuts);
  const amount = parts.reduce((s, p) => s + p.amount, 0n);
  const due = dueOf(row) - amount;
  const excess = row.paidMinor > due ? row.paidMinor - due : 0n;
  const off = new Map(parts.map((p) => [p.id, p.units]));
  const after = before.map((l) => ({
    id: l.id,
    cost: costOf({ ...l, gone: l.gone + (off.get(l.id) ?? 0) }),
    held: l.held,
  }));
  return {
    ...{ invoice: row, parts, amount, due, excess },
    settled: settleLines(after, excess),
    schedule: await scheduleCut(tx, row, amount),
  };
}

async function scheduleCut(tx: Tx, row: InvoiceRow, amount: bigint): Promise<ScheduleCut | null> {
  const plan = await findPlan(tx, row.id);
  if (!plan) return null;
  const before = (await activeRows(tx, plan.id)).map(({ id, dueDate, amountMinor }) => ({
    ...{ id, dueDate, amount: amountMinor },
  }));
  return { plan, before, after: cutSchedule(plan.downPaymentMinor, before, amount) };
}

/** An invoice that treatments leave: a draft loses their lines, one that is issued is reduced. */
export interface CutInvoice {
  readonly invoice: InvoiceRow;
  readonly reduction: ReductionPlan | null;
}
/**
 * What taking these units off lines does, by invoice (invoice id → its cuts), in one order; `lock`:
 * they are held until the transaction ends.
 */
export async function cutInvoices(
  tx: Tx,
  cuts: ReadonlyMap<string, readonly Cut[]>,
  { lock }: { readonly lock: boolean },
): Promise<CutInvoice[]> {
  if (cuts.size === 0) return [];
  const found = tx
    .select()
    .from(invoice)
    .where(inArray(invoice.id, [...cuts.keys()]))
    .orderBy(invoice.id);
  const rows = lock ? await found.for('update') : await found;
  const all: CutInvoice[] = [];
  for (const row of rows) {
    if (row.state === 'voided') throw new Error('a voided invoice charges nothing');
    const own = cuts.get(row.id) ?? [];
    const reduction = row.state === 'draft' ? null : await planReduction(tx, row, own);
    all.push({ invoice: row, reduction });
  }
  return all;
}

/** What each cut would take off its line alone (line id → amount). `cuts`: by invoice. */
export async function cutAmounts(
  tx: Tx,
  cuts: ReadonlyMap<string, readonly Cut[]>,
): Promise<Map<string, bigint>> {
  if (cuts.size === 0) return new Map();
  const rows = await tx
    .select()
    .from(invoice)
    .where(inArray(invoice.id, [...cuts.keys()]));
  const all = new Map<string, bigint>();
  for (const row of rows) {
    const parts = cutLines(await linesNow(tx, row), cuts.get(row.id) ?? []);
    for (const { id, amount } of parts) all.set(id, amount);
  }
  return all;
}
