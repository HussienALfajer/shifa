// Reads of receipts (slice A-06-06) in the caller's clinic transaction: the rows, the contract's
// `Receipt` built from them (lines, the invoices oldest first, the allocation, whether it was
// printed). Each invoice's `payments[]` is invoice-payments.ts's. Amounts leave as minor-unit
// strings; the cashier's name only in bodies the member may read.
import type { Receipt, ReceiptLine } from '@shifa/contracts';
import {
  invoice,
  membership,
  paymentAllocation,
  receipt,
  receiptInvoice,
  receiptLine,
  receiptPrint,
  type Tx,
} from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';

const money = (currency: Currency, minor: bigint) => ({ currency, minor: minor.toString() });
const decimalText = (value: string): string => dec(value).toString();

async function cashierName(tx: Tx, memberId: string): Promise<string | null> {
  const [row] = await tx
    .select({ name: membership.displayName })
    .from(membership)
    .where(eq(membership.id, memberId));
  return row?.name ?? null;
}

export type ReceiptRow = typeof receipt.$inferSelect;
export type ReceiptLineRow = typeof receiptLine.$inferSelect;
export type ReceiptInvoiceRow = typeof receiptInvoice.$inferSelect;

export async function findReceipt(tx: Tx, id: string): Promise<ReceiptRow | null> {
  const [row] = await tx.select().from(receipt).where(eq(receipt.id, id));
  return row ?? null;
}

/** `2026-000012`, or null for an offline receipt before sync. */
export function receiptNumber(row: Pick<ReceiptRow, 'number' | 'numberYear'>): string | null {
  if (row.number === null || row.numberYear === null) return null;
  return `${String(row.numberYear)}-${String(row.number).padStart(6, '0')}`;
}

export async function receiptLinesOf(tx: Tx, receiptId: string): Promise<ReceiptLineRow[]> {
  return tx
    .select()
    .from(receiptLine)
    .where(eq(receiptLine.receiptId, receiptId))
    .orderBy(asc(receiptLine.position));
}

/** The invoices a receipt paid, oldest first. */
export async function receiptInvoicesOf(tx: Tx, receiptId: string): Promise<ReceiptInvoiceRow[]> {
  return tx
    .select()
    .from(receiptInvoice)
    .where(eq(receiptInvoice.receiptId, receiptId))
    .orderBy(asc(receiptInvoice.position));
}

export function lineWire(row: ReceiptRow, l: ReceiptLineRow): ReceiptLine {
  return {
    direction: l.direction,
    currency: l.currency,
    amount: money(l.currency, l.amountMinor),
    rateId: l.rateId,
    override:
      l.overrideRate === null || l.overrideReasonCode === null
        ? null
        : { rate: decimalText(l.overrideRate), reasonCode: l.overrideReasonCode },
    rate: decimalText(l.rate),
    rateKind: l.rateKind,
    invoiceEquivalent: money(row.currency, l.invoiceEquivalentMinor),
    baseEquivalent: money(row.baseCurrency, l.baseEquivalentMinor),
    how: l.how,
    nonCash: l.nonCash,
    reference: l.reference,
    credit: l.credit,
  };
}

/** Printed at least once. */
export async function printedBefore(tx: Tx, receiptId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: receiptPrint.id })
    .from(receiptPrint)
    .where(eq(receiptPrint.receiptId, receiptId))
    .limit(1);
  return row !== undefined;
}

export async function receiptView(tx: Tx, row: ReceiptRow): Promise<Receipt> {
  const lines = await receiptLinesOf(tx, row.id);
  const paid = await receiptInvoicesOf(tx, row.id);
  const allocations = await tx
    .select({
      invoiceId: paymentAllocation.invoiceId,
      lineId: paymentAllocation.invoiceLineId,
      amount: sql<string>`sum(${paymentAllocation.amountMinor})`,
      currency: invoice.currency,
    })
    .from(paymentAllocation)
    .innerJoin(invoice, eq(invoice.id, paymentAllocation.invoiceId))
    // One for each line, whoever it counts for; what a reduction moved between lines later is not what the receipt was printed with.
    .where(and(eq(paymentAllocation.receiptId, row.id), isNull(paymentAllocation.reductionId)))
    .groupBy(paymentAllocation.invoiceId, paymentAllocation.invoiceLineId, invoice.currency)
    .orderBy(sql`min(${paymentAllocation.id}::text)`);
  return {
    id: row.id,
    number: receiptNumber(row),
    provisionalNumber: row.provisionalNumber,
    kind: row.kind,
    invoiceIds: paid.map((p) => p.invoiceId),
    patientId: row.patientId,
    branchId: row.branchId,
    sessionId: row.sessionId,
    cashierName: await cashierName(tx, row.cashierMemberId),
    at: row.createdAt.toISOString(),
    currency: row.currency,
    lines: lines.map((l) => lineWire(row, l)),
    rounding: row.roundingMinor === null ? null : money(row.currency, row.roundingMinor),
    toCredit: row.toCreditMinor === null ? null : money(row.baseCurrency, row.toCreditMinor),
    allocations: allocations.map((a) => ({
      invoiceId: a.invoiceId,
      lineId: a.lineId,
      amount: money(a.currency, BigInt(a.amount)),
    })),
    offline: row.offline,
    copy: await printedBefore(tx, row.id),
    reasonCode: row.reasonCode,
    refundsReceiptId: row.refundsReceiptId,
  };
}
