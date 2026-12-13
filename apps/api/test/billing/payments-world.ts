// Reads and writes of the A-06-06 payment tests that go around the API, as the superuser: the
// collections per doctor and service from the allocation (what A-12's statement will read), the
// non-cash total of a session, and today's rates of a currency moved to yesterday (no rate today,
// OD-202; the append-only trigger is bypassed for this test-only rewrite).
import { cashMovement, exchangeRate, invoice, invoiceLine, paymentAllocation } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq, sql } from 'drizzle-orm';
import type { InvoiceWorld } from './invoices-support.ts';

/** Σ allocated per `doctor|service|invoice currency`, in minor units of that currency. */
export async function collectionsByDoctor(
  database: string,
  tenantId: string,
): Promise<Map<string, bigint>> {
  const rows = await superuserDb(database)
    .select({
      doctor: invoiceLine.doctorMemberId,
      service: invoiceLine.serviceId,
      currency: invoice.currency,
      total: sql<string>`sum(${paymentAllocation.amountMinor})`,
    })
    .from(paymentAllocation)
    .innerJoin(
      invoiceLine,
      and(
        eq(invoiceLine.tenantId, paymentAllocation.tenantId),
        eq(invoiceLine.id, paymentAllocation.invoiceLineId),
      ),
    )
    .innerJoin(
      invoice,
      and(
        eq(invoice.tenantId, paymentAllocation.tenantId),
        eq(invoice.id, paymentAllocation.invoiceId),
      ),
    )
    .where(eq(paymentAllocation.tenantId, tenantId))
    .groupBy(invoiceLine.doctorMemberId, invoiceLine.serviceId, invoice.currency);
  return new Map(rows.map((r) => [`${r.doctor}|${r.service}|${r.currency}`, BigInt(r.total)]));
}

/** Σ of a session's non-cash movements (SYP minor units). */
export async function sessionNonCash(w: InvoiceWorld, sessionId: string): Promise<bigint> {
  const rows = await superuserDb(workerDatabaseName())
    .select({ amount: cashMovement.amountMinor })
    .from(cashMovement)
    .where(
      and(
        eq(cashMovement.tenantId, w.day.clinic.clinicId),
        eq(cashMovement.sessionId, sessionId),
        eq(cashMovement.nonCash, true),
      ),
    );
  return rows.reduce((sum, r) => sum + r.amount, 0n);
}

/** Moves every rate of `currency` in the clinic one day back: none is in force today. */
export async function moveRateToYesterday(
  database: string,
  tenantId: string,
  currency: 'SYP' | 'TRY',
): Promise<void> {
  await superuserDb(database).transaction(async (tx) => {
    await tx.execute(sql`select set_config('session_replication_role', 'replica', true)`);
    await tx
      .update(exchangeRate)
      .set({ effectiveAt: sql`${exchangeRate.effectiveAt} - interval '1 day'` })
      .where(and(eq(exchangeRate.tenantId, tenantId), eq(exchangeRate.currency, currency)));
  });
}
