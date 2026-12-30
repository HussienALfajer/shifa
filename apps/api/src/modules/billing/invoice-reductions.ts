// What reductions took off issued invoices (spec B-02b criterion 17; slice B-02-07), as it reads: a
// reduced invoice keeps its number, its lines, its total and its payments, and owes less. Written by
// invoice-reduce.ts alone.
import type { InvoiceReduction } from '@shifa/contracts';
import {
  dentalCharge,
  dentalPlan,
  dentalPlanItem,
  invoiceReduction,
  invoiceReductionLine,
  type Tx,
} from '@shifa/db';
import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { type InvoiceRow, money, userNames } from './invoices-store.ts';

/** What the reductions took off each line (line id → amount). */
export async function reducedByLine(
  tx: Tx,
  invoiceIds: readonly string[],
): Promise<Map<string, bigint>> {
  if (invoiceIds.length === 0) return new Map();
  const rows = await tx
    .select({
      lineId: invoiceReductionLine.invoiceLineId,
      total: sql<string>`sum(${invoiceReductionLine.amountMinor})`,
    })
    .from(invoiceReductionLine)
    .where(inArray(invoiceReductionLine.invoiceId, [...invoiceIds]))
    .groupBy(invoiceReductionLine.invoiceLineId);
  return new Map(rows.map((r) => [r.lineId, BigInt(r.total)]));
}

/** The invoice's reductions, the first first. */
export async function reductionsOf(
  tx: Tx,
  { id: invoiceId, currency, reducedMinor }: InvoiceRow,
): Promise<InvoiceReduction[]> {
  if (reducedMinor === 0n) return [];
  const rows = await tx
    .select()
    .from(invoiceReduction)
    .where(eq(invoiceReduction.invoiceId, invoiceId))
    .orderBy(asc(invoiceReduction.number));
  const lines = await tx
    .select()
    .from(invoiceReductionLine)
    .where(eq(invoiceReductionLine.invoiceId, invoiceId))
    .orderBy(asc(invoiceReductionLine.id));
  const names = await userNames(
    tx,
    rows.map((r) => r.createdBy),
  );
  return rows.map((r) => ({
    ...{ id: r.id, invoiceId, number: r.number, reason: r.reason },
    at: r.createdAt.toISOString(),
    byName: names.get(r.createdBy) ?? null,
    lines: lines
      .filter((l) => l.reductionId === r.id)
      .map((l) => ({
        lineId: l.invoiceLineId,
        units: l.units,
        amount: money(currency, l.amountMinor),
      })),
    total: money(currency, r.amountMinor),
    excess:
      r.excessAs === null || r.excessMinor === null || r.receiptId === null
        ? null
        : {
            as: r.excessAs,
            amount: money(currency, r.excessMinor),
            receiptId: r.receiptId,
          },
  }));
}

/**
 * The dental plan each invoice's treatments are of; none for an invoice of several plans. The one
 * read billing makes of the plans: they write what they charge, and an invoice only names them.
 */
export async function planNamesOf(
  tx: Tx,
  invoiceIds: readonly string[],
): Promise<Map<string, string>> {
  if (invoiceIds.length === 0) return new Map();
  const rows = await tx
    .selectDistinct({
      invoiceId: dentalCharge.invoiceId,
      planId: dentalPlan.id,
      name: dentalPlan.name,
    })
    .from(dentalCharge)
    .innerJoin(dentalPlanItem, eq(dentalPlanItem.id, dentalCharge.planItemId))
    .innerJoin(dentalPlan, eq(dentalPlan.id, dentalPlanItem.planId))
    .where(and(inArray(dentalCharge.invoiceId, [...invoiceIds]), isNotNull(dentalCharge.lineId)));
  const plans = Map.groupBy(rows, (r) => r.invoiceId);
  return new Map(
    [...plans].flatMap(([id, of]) => (of.length === 1 && of[0] ? [[id, of[0].name]] : [])),
  );
}
