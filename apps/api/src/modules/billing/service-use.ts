// The counts that read invoice lines (OD-194; slice A-06-04b): how often a service was charged,
// the open drafts that carry it, and a doctor's most charged services of the last 30 days in a
// branch («الأكثر استخداماً», at most four). Every line counts, a voided invoice's too (the spec
// counts the lines naming the service); the open drafts are those still drafts, of any day.
import { INVOICE_RULES } from '@shifa/contracts';
import { invoice, invoiceLine, type Tx } from '@shifa/db';
import { and, count, desc, eq, gte, inArray } from 'drizzle-orm';

/** Invoice lines per service among `ids`. */
export async function usedCounts(tx: Tx, ids: readonly string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ serviceId: invoiceLine.serviceId, n: count() })
    .from(invoiceLine)
    .where(inArray(invoiceLine.serviceId, [...ids]))
    .groupBy(invoiceLine.serviceId);
  return new Map(rows.map((r) => [r.serviceId, r.n]));
}

/** The open drafts with a line of `serviceId` (they keep the price they were drawn up at). */
export async function draftsWith(tx: Tx, serviceId: string): Promise<number> {
  const [row] = await tx
    .select({ n: count(invoice.id) })
    .from(invoice)
    .where(
      and(
        eq(invoice.state, 'draft'),
        inArray(
          invoice.id,
          tx
            .select({ id: invoiceLine.invoiceId })
            .from(invoiceLine)
            .where(eq(invoiceLine.serviceId, serviceId)),
        ),
      ),
    );
  return row?.n ?? 0;
}

/** The doctor's most charged services in the branch since `since`, most lines first. */
export async function frequentIds(
  tx: Tx,
  doctorMemberId: string,
  branchId: string,
  since: Date,
): Promise<string[]> {
  const lines = count(invoiceLine.id);
  const rows = await tx
    .select({ serviceId: invoiceLine.serviceId, n: lines })
    .from(invoiceLine)
    .innerJoin(invoice, eq(invoice.id, invoiceLine.invoiceId))
    .where(
      and(
        eq(invoice.doctorMemberId, doctorMemberId),
        eq(invoice.branchId, branchId),
        gte(invoice.createdAt, since),
      ),
    )
    .groupBy(invoiceLine.serviceId)
    .orderBy(desc(lines), invoiceLine.serviceId);
  return rows.map((r) => r.serviceId);
}

export const FREQUENT_DAYS_MS = INVOICE_RULES.frequentDays * 24 * 60 * 60 * 1000;
