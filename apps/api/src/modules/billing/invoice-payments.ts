// An invoice's `payments[]` (slices A-06-06, A-06-07; OD-217): the receipts that paid each
// invoice, oldest first. A receipt that spent the patient's credit lists that part as its own
// `credit_applied` entry and the rest as `payment`; the credit goes to the receipt's invoices oldest
// first, converted at the rate the receipt recorded between the two currencies. A deposit lists
// what it applied to the invoice once issued (its allocation); while the invoice is a draft it
// holds the whole amount, and what it held above the total became credit at issue (OD-206).
import type { Invoice } from '@shifa/contracts';
import {
  invoice,
  paymentAllocation,
  receipt,
  receiptInvoice,
  receiptLine,
  type Tx,
} from '@shifa/db';
import { type Currency, dec, toMinor } from '@shifa/money';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { receiptNumber } from './receipts-store.ts';

type InvoicePayment = Invoice['payments'][number];

const money = (currency: Currency, minor: bigint) => ({ currency, minor: minor.toString() });

interface Applied {
  invoiceId: string;
  applied: bigint;
  /** Units of the receipt's currency per unit of the invoice's; null when the same. */
  rate: string | null;
}

/** Each invoice's share of a receipt's credit, oldest invoice first, in the invoice's currency. */
export function creditShares(credit: bigint, rows: readonly Applied[]): Map<string, bigint> {
  const out = new Map<string, bigint>();
  let left = credit;
  for (const r of rows) {
    if (left <= 0n) break;
    if (r.applied <= 0n) continue;
    const inReceipt = r.rate === null ? r.applied : toMinor(dec(r.applied).mul(r.rate));
    if (left >= inReceipt) {
      out.set(r.invoiceId, r.applied);
      left -= inReceipt;
      continue;
    }
    const part = r.rate === null ? left : toMinor(dec(left).div(r.rate));
    out.set(r.invoiceId, part < r.applied ? part : r.applied);
    left = 0n;
  }
  return out;
}

async function creditByReceipt(tx: Tx, receiptIds: readonly string[]) {
  const out = new Map<string, bigint>();
  if (receiptIds.length === 0) return out;
  const rows = await tx
    .select({ receiptId: receiptLine.receiptId, amount: receiptLine.invoiceEquivalentMinor })
    .from(receiptLine)
    .where(and(inArray(receiptLine.receiptId, [...receiptIds]), eq(receiptLine.credit, true)));
  for (const r of rows) out.set(r.receiptId, (out.get(r.receiptId) ?? 0n) + r.amount);
  return out;
}

/** Every invoice each receipt paid, in the receipt's order (oldest first). */
async function appliedByReceipt(tx: Tx, receiptIds: readonly string[]) {
  const out = new Map<string, Applied[]>();
  if (receiptIds.length === 0) return out;
  const rows = await tx
    .select({
      receiptId: receiptInvoice.receiptId,
      invoiceId: receiptInvoice.invoiceId,
      applied: receiptInvoice.appliedMinor,
      rate: receiptInvoice.rate,
    })
    .from(receiptInvoice)
    .where(inArray(receiptInvoice.receiptId, [...receiptIds]))
    .orderBy(asc(receiptInvoice.position));
  for (const r of rows) {
    const list = out.get(r.receiptId) ?? [];
    list.push(r);
    out.set(r.receiptId, list);
  }
  return out;
}

/** What each deposit allocated to each invoice at its issue, keyed `receipt:invoice`. */
async function depositAllocations(tx: Tx, receiptIds: readonly string[]) {
  const out = new Map<string, bigint>();
  if (receiptIds.length === 0) return out;
  const rows = await tx
    .select({
      receiptId: paymentAllocation.receiptId,
      invoiceId: paymentAllocation.invoiceId,
      amount: paymentAllocation.amountMinor,
    })
    .from(paymentAllocation)
    .where(inArray(paymentAllocation.receiptId, [...receiptIds]));
  for (const r of rows) {
    const key = `${r.receiptId}:${r.invoiceId}`;
    out.set(key, (out.get(key) ?? 0n) + r.amount);
  }
  return out;
}

/** The receipts that paid each invoice, oldest first (`Invoice.payments[]`). */
export async function paymentsOf(
  tx: Tx,
  invoiceIds: readonly string[],
): Promise<Map<string, InvoicePayment[]>> {
  const out = new Map<string, InvoicePayment[]>();
  if (invoiceIds.length === 0) return out;
  const rows = await tx
    .select({
      invoiceId: receiptInvoice.invoiceId,
      applied: receiptInvoice.appliedMinor,
      currency: invoice.currency,
      state: invoice.state,
      receipt,
    })
    .from(receiptInvoice)
    .innerJoin(receipt, eq(receipt.id, receiptInvoice.receiptId))
    .innerJoin(invoice, eq(invoice.id, receiptInvoice.invoiceId))
    .where(inArray(receiptInvoice.invoiceId, [...invoiceIds]))
    .orderBy(asc(receipt.createdAt), asc(receipt.id));
  const ids = [...new Set(rows.map((r) => r.receipt.id))];
  const credit = await creditByReceipt(tx, ids);
  const spenders = ids.filter((id) => (credit.get(id) ?? 0n) > 0n);
  const applied = await appliedByReceipt(tx, spenders);
  const deposits = rows.filter((r) => r.receipt.kind === 'deposit').map((r) => r.receipt.id);
  const allocated = await depositAllocations(tx, deposits);
  for (const r of rows) {
    const list = out.get(r.invoiceId) ?? [];
    const entry = (amount: bigint, kind: InvoicePayment['kind']) => {
      if (amount <= 0n) return;
      list.push({
        receiptId: r.receipt.id,
        number: receiptNumber(r.receipt),
        at: r.receipt.createdAt.toISOString(),
        amount: money(r.currency, amount),
        kind,
      });
    };
    if (r.receipt.kind === 'deposit' && r.state !== 'draft') {
      entry(allocated.get(`${r.receipt.id}:${r.invoiceId}`) ?? 0n, 'deposit');
    } else if (r.receipt.kind === 'payment' && credit.has(r.receipt.id)) {
      const shares = creditShares(credit.get(r.receipt.id) ?? 0n, applied.get(r.receipt.id) ?? []);
      const fromCredit = shares.get(r.invoiceId) ?? 0n;
      entry(fromCredit, 'credit_applied');
      entry(r.applied - fromCredit, 'payment');
    } else {
      entry(r.applied, r.receipt.kind);
    }
    if (list.length > 0) out.set(r.invoiceId, list);
  }
  return out;
}
