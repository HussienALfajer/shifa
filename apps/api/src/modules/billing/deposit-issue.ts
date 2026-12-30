// A draft's deposits at issue (spec A-06 criterion 18; OD-206; slice A-06-07). While a draft its
// lines could change, so its deposits were held whole and allocated to nothing; at issue they are
// allocated to the lines oldest receipt first, what was paid becomes at most the total, and what
// the deposits held above it becomes the patient's credit in the base currency at today's receive
// rate (`deposit_excess`, the invoice's own snapshot rate with no rate today, OD-202).
import { receipt, receiptInvoice, type Tx } from '@shifa/db';
import { type Currency, dec, type RateTable, toBase, toMinor } from '@shifa/money';
import { and, asc, eq } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { allocate } from './allocations.ts';
import { writeCredit } from './credit-store.ts';
import type { BranchMoney, InvoiceRow, LineRow } from './invoices-store.ts';
import { allocateToLines } from './payment-rules.ts';
import { planInvoice } from './payments-plan.ts';

/** Today's receive rates in the branch, with the invoice's snapshot for its own currency. */
export function receiveTable(m: BranchMoney, row: Pick<InvoiceRow, 'currency' | 'baseRate'>) {
  const rates: Partial<Record<Currency, { receive: string; give: string }>> = {};
  for (const [c, r] of Object.entries(m.rates) as [Currency, { receive: string }][]) {
    rates[c] = { receive: r.receive, give: r.receive };
  }
  if (row.currency !== m.base && !rates[row.currency] && row.baseRate !== null) {
    rates[row.currency] = { receive: row.baseRate, give: row.baseRate };
  }
  return { base: m.base, rates } satisfies RateTable;
}

/**
 * Allocates a draft's deposits and moves what they held above the total to credit; returns what
 * the invoice is paid at issue and its state, or null when it holds no deposit.
 */
export async function settleDeposits(
  tx: Tx,
  scope: RequestScope,
  row: InvoiceRow,
  lines: readonly LineRow[],
  m: BranchMoney,
  at: Date,
): Promise<{ paidMinor: bigint; state: 'issued' | 'partly_paid' | 'paid' } | null> {
  if (row.paidMinor === 0n) return null;
  const held = await tx
    .select({ receiptId: receiptInvoice.receiptId, applied: receiptInvoice.appliedMinor })
    .from(receiptInvoice)
    .innerJoin(receipt, eq(receipt.id, receiptInvoice.receiptId))
    .where(and(eq(receiptInvoice.invoiceId, row.id), eq(receipt.kind, 'deposit')))
    .orderBy(asc(receipt.createdAt), asc(receipt.id));
  const kept = row.paidMinor < row.totalMinor ? row.paidMinor : row.totalMinor;
  const linePaid = new Map<string, bigint>();
  let left = kept;
  for (const h of held) {
    if (left === 0n) break;
    const part = h.applied < left ? h.applied : left;
    const plan = planInvoice({ ...row, paidMinor: kept - left }, lines, linePaid);
    const parts = allocateToLines(plan, part);
    const into = { tenantId: scope.tenantId, receiptId: h.receiptId };
    await allocate(
      tx,
      into,
      parts.map((a) => ({ ...a, invoiceId: row.id })),
      at,
    );
    for (const a of parts) {
      linePaid.set(a.lineId, (linePaid.get(a.lineId) ?? 0n) + a.amount);
    }
    left -= part;
  }
  const excess = row.paidMinor - kept;
  const last = held.at(-1);
  if (excess > 0n && last) {
    const table = receiveTable(m, row);
    const base = toMinor(toBase(table, row.currency, dec(excess), 'receive'));
    if (base > 0n) {
      await writeCredit(tx, scope, {
        patientId: row.patientId,
        branchId: row.branchId,
        source: 'deposit_excess',
        amount: base,
        base: m.base,
        receiptId: last.receiptId,
        invoiceId: row.id,
        from: {
          currency: row.currency,
          minor: excess,
          rate: row.currency === m.base ? null : (table.rates[row.currency]?.receive ?? null),
        },
        at,
      });
    }
  }
  return { paidMinor: kept, state: kept === row.totalMinor ? 'paid' : 'partly_paid' };
}
