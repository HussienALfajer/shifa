// Who what is collected on a line counts for (spec B-02b criterion 14; slice B-02-07). A line keeps
// the doctor it was issued for; when another one did its treatment, what is collected from that
// moment on counts for them (`invoice_line_doctor`), and an allocation names them. One that names
// nobody is of the line's own doctor. What is given back leaves the doctor it was collected for, the
// latest first.
import { invoiceLine, invoiceLineDoctor, paymentAllocation, type Tx } from '@shifa/db';
import { and, desc, eq, inArray, lte, sql } from 'drizzle-orm';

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

export interface HeldPart {
  readonly doctor: string | null;
  readonly amount: bigint;
}
/** What each line of the invoice holds and for whom, the doctor it was last collected for first. */
export async function heldOnLines(tx: Tx, invoiceId: string): Promise<Map<string, HeldPart[]>> {
  const { invoiceLineId, doctorMemberId, amountMinor, id } = paymentAllocation;
  const rows = await tx
    .select({
      lineId: invoiceLineId,
      doctor: doctorMemberId,
      amount: sql<string>`sum(${amountMinor})`,
    })
    .from(paymentAllocation)
    .where(eq(paymentAllocation.invoiceId, invoiceId))
    .groupBy(invoiceLineId, doctorMemberId)
    .orderBy(desc(sql`max(${id}::text)`));
  const held = new Map<string, HeldPart[]>();
  for (const { lineId, doctor, amount } of rows) {
    if (BigInt(amount) <= 0n) continue;
    held.set(lineId, [...(held.get(lineId) ?? []), { doctor, amount: BigInt(amount) }]);
  }
  return held;
}

/** `amount` out of what a line holds, the latest first; what it does not hold is left out. */
export function takeFrom(parts: readonly HeldPart[], amount: bigint): HeldPart[] {
  const taken: HeldPart[] = [];
  let left = amount;
  for (const part of parts) {
    if (left <= 0n) break;
    const take = part.amount < left ? part.amount : left;
    taken.push({ doctor: part.doctor, amount: take });
    left -= take;
  }
  return taken;
}

/** What a line holds of one receipt, for one doctor. */
export interface HeldOf extends HeldPart {
  readonly receiptId: string;
}
/**
 * What each line of the invoice holds by the receipt it came with, the latest first: a refund took the
 * latest of its doctor's, and a reduction what it names.
 */
export async function heldByReceipt(tx: Tx, invoiceId: string): Promise<Map<string, HeldOf[]>> {
  const rows = await tx
    .select()
    .from(paymentAllocation)
    .where(eq(paymentAllocation.invoiceId, invoiceId))
    .orderBy(paymentAllocation.id);
  const held = new Map<string, HeldOf[]>();
  for (const row of rows) {
    const { invoiceLineId: lineId, doctorMemberId: doctor, receiptId, reductionId } = row;
    const parts = held.get(lineId) ?? [];
    if (row.amountMinor > 0n) {
      held.set(lineId, [{ receiptId, doctor, amount: row.amountMinor }, ...parts]);
      continue;
    }
    let left = -row.amountMinor;
    const after = parts.map((part) => {
      const isOf = part.doctor === doctor && (!reductionId || part.receiptId === receiptId);
      const take = !isOf ? 0n : part.amount < left ? part.amount : left;
      left -= take;
      return { ...part, amount: part.amount - take };
    });
    held.set(
      lineId,
      after.filter((p) => p.amount > 0n),
    );
  }
  return held;
}
