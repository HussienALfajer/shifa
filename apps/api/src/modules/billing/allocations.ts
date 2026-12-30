// Who what is collected on a line counts for (spec B-02b criterion 14; slice B-02-07). A line keeps
// the doctor it was issued for; when another one did its treatment, what is collected from that
// moment on counts for them (`invoice_line_doctor`), and an allocation names them. One that names
// nobody is of the line's own doctor. What is given back leaves the doctor it was collected for: what
// the receipt it names brought, then the latest first.
import { invoiceLine, invoiceLineDoctor, paymentAllocation, receipt, type Tx } from '@shifa/db';
import { and, desc, eq, inArray, lte } from 'drizzle-orm';

/** Whose these lines are at `at`, where that is not the doctor they were issued for. */
export async function lineDoctorsAt(
  tx: Tx,
  lineIds: readonly string[],
  at: Date,
): Promise<Map<string, string>> {
  if (lineIds.length === 0) return new Map();
  const rows = await tx
    .selectDistinctOn([invoiceLineDoctor.invoiceLineId], {
      lineId: invoiceLineDoctor.invoiceLineId,
      doctor: invoiceLineDoctor.doctorMemberId,
      own: invoiceLine.doctorMemberId,
    })
    .from(invoiceLineDoctor)
    .innerJoin(invoiceLine, eq(invoiceLine.id, invoiceLineDoctor.invoiceLineId))
    .where(
      and(
        inArray(invoiceLineDoctor.invoiceLineId, [...new Set(lineIds)]),
        lte(invoiceLineDoctor.since, at),
      ),
    )
    .orderBy(
      invoiceLineDoctor.invoiceLineId,
      desc(invoiceLineDoctor.since),
      desc(invoiceLineDoctor.id),
    );
  return new Map(rows.filter((r) => r.doctor !== r.own).map((r) => [r.lineId, r.doctor]));
}

export interface Allocated {
  readonly invoiceId: string;
  readonly lineId: string;
  readonly amount: bigint;
  /** Null: the line's own. */
  readonly doctor: string | null;
}
export async function writeAllocations(
  tx: Tx,
  { tenantId, receiptId }: { readonly tenantId: string; readonly receiptId: string },
  rows: readonly Allocated[],
  reductionId: string | null = null,
): Promise<void> {
  if (rows.length === 0) return;
  await tx.insert(paymentAllocation).values(
    rows.map((a) => ({
      ...{ tenantId, receiptId, invoiceId: a.invoiceId, invoiceLineId: a.lineId },
      ...{ amountMinor: a.amount, doctorMemberId: a.doctor, reductionId },
    })),
  );
}

/** What is collected at `at` on these lines. */
export async function allocate(
  tx: Tx,
  receipt: { readonly tenantId: string; readonly receiptId: string },
  parts: readonly Omit<Allocated, 'doctor'>[],
  at: Date,
): Promise<void> {
  const doctors = await lineDoctorsAt(
    tx,
    parts.map((p) => p.lineId),
    at,
  );
  await writeAllocations(
    tx,
    receipt,
    parts.map((p) => ({ ...p, doctor: doctors.get(p.lineId) ?? null })),
  );
}

/** What a line holds of one receipt, for one doctor. */
export interface HeldOf {
  readonly doctor: string | null;
  readonly amount: bigint;
  readonly receiptId: string;
}
/**
 * What each line of the invoice holds by the receipt it came with, the latest first. A refund took what
 * its doctor holds, of the receipt it names and then the latest; a reduction, what it names.
 */
export async function heldByReceipt(tx: Tx, invoiceId: string): Promise<Map<string, HeldOf[]>> {
  const rows = await tx
    .select({ row: paymentAllocation, refunds: receipt.refundsReceiptId })
    .from(paymentAllocation)
    .innerJoin(receipt, eq(receipt.id, paymentAllocation.receiptId))
    .where(eq(paymentAllocation.invoiceId, invoiceId))
    .orderBy(paymentAllocation.id);
  const held = new Map<string, HeldOf[]>();
  for (const { row, refunds } of rows) {
    const { invoiceLineId: lineId, doctorMemberId: doctor, receiptId, reductionId } = row;
    const parts = held.get(lineId) ?? [];
    if (row.amountMinor > 0n) {
      held.set(lineId, [{ receiptId, doctor, amount: row.amountMinor }, ...parts]);
      continue;
    }
    const own = parts.filter((p) => p.doctor === doctor);
    const of = reductionId
      ? own.filter((p) => p.receiptId === receiptId)
      : namedFirst(own, refunds);
    const taken = new Map(takeFrom(of, -row.amountMinor).map((t) => [t.part, t.amount]));
    held.set(
      lineId,
      parts.flatMap((part) => {
        const amount = part.amount - (taken.get(part) ?? 0n);
        return amount > 0n ? [{ ...part, amount }] : [];
      }),
    );
  }
  return held;
}

/** What the receipt `named` brought before the rest. */
const namedFirst = (parts: readonly HeldOf[], named: string | null): HeldOf[] => [
  ...parts.filter((p) => p.receiptId === named),
  ...parts.filter((p) => p.receiptId !== named),
];

/** `amount` out of these parts, the first first; what they do not hold is left out. */
export function takeFrom(
  parts: readonly HeldOf[],
  amount: bigint,
): { readonly part: HeldOf; readonly amount: bigint }[] {
  const taken: { part: HeldOf; amount: bigint }[] = [];
  let left = amount;
  for (const part of parts) {
    if (left <= 0n) break;
    const take = part.amount < left ? part.amount : left;
    taken.push({ part, amount: take });
    left -= take;
  }
  return taken;
}
