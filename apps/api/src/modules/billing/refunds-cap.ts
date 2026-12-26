// What may still be given back (spec A-06 criterion 20; A-06-01 gap 22; slice A-06-07): what the
// patient paid net of change, in the base currency and per original currency, less what earlier
// refunds gave back. A receipt's net is its tenders less its change, rounding and credit (what it
// applied, in base); a receipt of several invoices counts for each in proportion to what it
// applied to it; a draft's deposit above its total went to credit at issue and is not counted
// (OD-206). The patient's credit alone (a refund with no invoice) is capped at its balance.
import { patientCreditEntry, receipt, receiptInvoice, receiptLine, type Tx } from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { and, eq, inArray } from 'drizzle-orm';

export interface Cap {
  base: bigint;
  /** In the order the currencies were first paid. */
  perCurrency: Map<Currency, bigint>;
  /**
   * `perCurrency` alone says what is left. Not so when credit was part of it, when change or an
   * earlier refund went out in a currency that was not paid, or when a refund that named no
   * receipt lowered `base`: the amounts are then more than what may go back.
   */
  exact: boolean;
  /** Credit paid a part, so more may go back in cash than `perCurrency` holds; else never more. */
  credit: boolean;
}

export const emptyCap = (): Cap => ({
  base: 0n,
  perCurrency: new Map(),
  exact: true,
  credit: false,
});

type ReceiptRow = typeof receipt.$inferSelect;

/** Each receipt's share of what it applied that went to `invoiceId` (1 for one invoice). */
async function sharesOf(tx: Tx, invoiceId: string, ids: readonly string[]) {
  const rows = await tx
    .select()
    .from(receiptInvoice)
    .where(inArray(receiptInvoice.receiptId, [...ids]));
  const out = new Map<string, { num: bigint; den: bigint }>();
  for (const id of ids) {
    const own = rows.filter((r) => r.receiptId === id);
    // Applied amounts in the receipt's currency, so invoices in two currencies weigh alike.
    const weight = (r: (typeof own)[number]) =>
      BigInt(
        dec(r.appliedMinor.toString())
          .times(r.rate ?? '1')
          .toFixed(0),
      );
    const den = own.reduce((s, r) => s + weight(r), 0n);
    const mine = own.filter((r) => r.invoiceId === invoiceId).reduce((s, r) => s + weight(r), 0n);
    out.set(id, den === 0n ? { num: 1n, den: 1n } : { num: mine, den });
  }
  return out;
}

const part = (amount: bigint, s: { num: bigint; den: bigint }) =>
  s.num === s.den ? amount : (amount * s.num) / s.den;

function add(map: Map<Currency, bigint>, c: Currency, amount: bigint): void {
  map.set(c, (map.get(c) ?? 0n) + amount);
}

/** The net paid of `receipts` (towards `invoiceId` when given), before refunds. */
async function paidNet(
  tx: Tx,
  receipts: readonly ReceiptRow[],
  invoiceId: string | null,
): Promise<Cap> {
  const ids = receipts.map((r) => r.id);
  const cap = emptyCap();
  if (ids.length === 0) return cap;
  const lines = await tx.select().from(receiptLine).where(inArray(receiptLine.receiptId, ids));
  cap.credit = lines.some((l) => l.credit);
  cap.exact = !cap.credit && !receipts.some((r) => (r.toCreditMinor ?? 0n) > 0n);
  const shares = invoiceId === null ? null : await sharesOf(tx, invoiceId, ids);
  for (const r of receipts) {
    const share = shares?.get(r.id) ?? { num: 1n, den: 1n };
    const own = lines.filter((l) => l.receiptId === r.id).sort((a, b) => a.position - b.position);
    let base = -(r.roundingBaseMinor ?? 0n) - (r.toCreditMinor ?? 0n);
    for (const l of own) {
      const sign = l.direction === 'in' ? 1n : -1n;
      base += sign * l.baseEquivalentMinor;
      if (!l.credit) add(cap.perCurrency, l.currency, part(sign * l.amountMinor, share));
    }
    cap.base += part(base, share);
  }
  return cap;
}

/** What earlier refunds used: out lines, credit, the unit's remainder and the rates' move. */
async function refundedBy(tx: Tx, refunds: readonly ReceiptRow[]): Promise<Cap> {
  const cap = emptyCap();
  const ids = refunds.map((r) => r.id);
  if (ids.length === 0) return cap;
  cap.exact = !refunds.some((r) => (r.toCreditMinor ?? 0n) > 0n);
  const lines = await tx.select().from(receiptLine).where(inArray(receiptLine.receiptId, ids));
  for (const r of refunds) {
    cap.base += (r.toCreditMinor ?? 0n) + (r.roundingBaseMinor ?? 0n) + (r.exchangeBaseMinor ?? 0n);
  }
  for (const l of lines) {
    cap.base += l.baseEquivalentMinor;
    add(cap.perCurrency, l.currency, l.amountMinor);
  }
  return cap;
}

function less(paid: Cap, given: Cap, also = 0n): Cap {
  const perCurrency = new Map<Currency, bigint>();
  let exact = paid.exact && given.exact && also === 0n;
  for (const [c, v] of paid.perCurrency) {
    const left = v - (given.perCurrency.get(c) ?? 0n);
    if (left > 0n) perCurrency.set(c, left);
    if (left < 0n) exact = false;
  }
  if ([...given.perCurrency.keys()].some((c) => !paid.perCurrency.has(c))) exact = false;
  const base = paid.base - given.base - also;
  return { base: base > 0n ? base : 0n, perCurrency, exact, credit: paid.credit };
}

/** Receipts that paid `invoiceId` (payments and deposits) and the refunds made from it. */
export async function receiptsOfInvoice(tx: Tx, invoiceId: string) {
  const rows = await tx
    .select({ receipt })
    .from(receiptInvoice)
    .innerJoin(receipt, eq(receipt.id, receiptInvoice.receiptId))
    .where(eq(receiptInvoice.invoiceId, invoiceId));
  const all = rows.map((r) => r.receipt);
  return {
    paid: all.filter((r) => r.kind !== 'refund'),
    refunds: all.filter((r) => r.kind === 'refund'),
  };
}

/** The cap of a refund from `invoiceId`, from all its receipts. */
export async function invoiceCap(tx: Tx, invoiceId: string): Promise<Cap> {
  const { paid, refunds } = await receiptsOfInvoice(tx, invoiceId);
  const excess = await tx
    .select({ amount: patientCreditEntry.amountMinor })
    .from(patientCreditEntry)
    .where(
      and(
        eq(patientCreditEntry.invoiceId, invoiceId),
        eq(patientCreditEntry.source, 'deposit_excess'),
      ),
    );
  return less(
    await paidNet(tx, paid, invoiceId),
    await refundedBy(tx, refunds),
    excess.reduce((s, e) => s + e.amount, 0n),
  );
}

/**
 * What is left of what one receipt paid of the invoice, in its currency: what it applied less what
 * its own refunds took off, never above what the invoice still has. All of that when it is the only
 * receipt (`receiptCap`).
 */
export async function receiptOwn(
  tx: Tx,
  receiptId: string,
  invoice: { id: string; paidMinor: bigint },
): Promise<bigint> {
  const { paid, refunds } = await receiptsOfInvoice(tx, invoice.id);
  if (paid.length === 1) return invoice.paidMinor;
  const named = refunds.filter((r) => r.refundsReceiptId === receiptId).map((r) => r.id);
  const rows = await tx
    .select({ id: receiptInvoice.receiptId, applied: receiptInvoice.appliedMinor })
    .from(receiptInvoice)
    .where(eq(receiptInvoice.invoiceId, invoice.id));
  let own = 0n;
  for (const { id, applied } of rows) {
    if (id === receiptId) own += applied;
    else if (named.includes(id)) own -= applied;
  }
  if (own < 0n) return 0n;
  return own < invoice.paidMinor ? own : invoice.paidMinor;
}

/**
 * The cap of a refund from one receipt (towards its invoice, or all of it when it has none). The
 * only receipt that paid the invoice has the invoice's cap: a refund that named the invoice alone
 * was from it too. With several, which one such a refund was from is not known.
 */
export async function receiptCap(tx: Tx, row: ReceiptRow, invoiceId: string | null): Promise<Cap> {
  const refunds = await tx.select().from(receipt).where(eq(receipt.refundsReceiptId, row.id));
  const cap = less(await paidNet(tx, [row], invoiceId), await refundedBy(tx, refunds));
  if (invoiceId === null) return cap;
  const whole = await invoiceCap(tx, invoiceId);
  const all = await receiptsOfInvoice(tx, invoiceId);
  if (all.paid.length === 1) return whole;
  const unnamed = all.refunds.some((r) => r.refundsReceiptId === null);
  const base = cap.base > whole.base ? whole.base : cap.base;
  return { ...cap, base, exact: cap.exact && !unnamed && base === cap.base };
}
