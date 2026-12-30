// What invoices say of the treatments of a dental plan (spec B-02b criteria 13, 16; slice B-02-07), read
// for its account and for the patient's header: what a line costs now and holds, how an invoice
// stands, and the installments past their day. Nothing here is converted.
import type { OverdueAmount, PlanInvoice } from '@shifa/contracts';
import { installmentPlan, invoice, paymentAllocation, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { chartGroup } from '../patients/index.ts';
import { appointmentBranch, DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { reachIn, visibleCharts, type Who } from './invoice-access.ts';
import { reducedByLine } from './invoice-reductions.ts';
import {
  balanceOf,
  dueOf,
  type InvoiceRow,
  type LineRow,
  linesOf,
  money,
  numberText,
} from './invoices-store.ts';
import { netsLeft } from './payment-rules.ts';
import { nextOf, overdueOf, planFacts } from './plans-store.ts';

export interface LineMoney {
  readonly currency: Currency;
  /** What it costs now, after every discount and reduction. */
  readonly cost: bigint;
  /** Collected on it, refunds off. */
  readonly held: bigint;
}
/** By line, of these invoices. */
export async function lineMoneyOf(
  tx: Tx,
  invoiceIds: readonly string[],
): Promise<Map<string, LineMoney>> {
  const ids = [...new Set(invoiceIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx.select().from(invoice).where(inArray(invoice.id, ids));
  const lines = Map.groupBy(await linesOf(tx, ids), (l) => l.invoiceId);
  const reduced = await reducedByLine(tx, ids);
  const { invoiceLineId, amountMinor } = paymentAllocation;
  const held = new Map(
    (
      await tx
        .select({ id: invoiceLineId, total: sql<string>`sum(${amountMinor})` })
        .from(paymentAllocation)
        .where(inArray(paymentAllocation.invoiceId, ids))
        .groupBy(invoiceLineId)
    ).map((r) => [r.id, BigInt(r.total)]),
  );
  return new Map(
    rows.flatMap((row) => {
      const own = lines.get(row.id) ?? [];
      const costs = costsOf(row, own, reduced);
      return own.map(({ id }) => {
        const money = { currency: row.currency, cost: costs.get(id) ?? 0n };
        return [id, { ...money, held: held.get(id) ?? 0n }] as const;
      });
    }),
  );
}

/** What each line of an invoice costs now (line id → amount). */
export function costsOf(
  { totalMinor: total }: Pick<InvoiceRow, 'totalMinor'>,
  lines: readonly LineRow[],
  reduced: ReadonlyMap<string, bigint>,
): Map<string, bigint> {
  const ids = new Set(lines.map((l) => l.id));
  return netsLeft({
    total,
    lines: lines.map((l) => ({ id: l.id, total: l.totalMinor, agreed: l.treatment === 'plan' })),
    reduced: new Map([...reduced].filter(([id]) => ids.has(id))),
  });
}

/** Today in each of these branches. */
async function daysIn(tx: Tx, ids: readonly string[], clock: Clock): Promise<Map<string, string>> {
  const days = new Map<string, string>();
  for (const id of new Set(ids)) {
    const zone = (await appointmentBranch(tx, id))?.timeZone ?? DEFAULT_TIME_ZONE;
    days.set(id, todayIn(zone, clock));
  }
  return days;
}

export interface InvoiceHead
  extends Pick<InvoiceRow, 'id' | 'patientId' | 'branchId' | 'state' | 'currency'> {
  readonly number: string | null;
}
/** Whose they are and how they stand, for what charges on them. */
export async function invoiceHeads(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, InvoiceHead>> {
  if (ids.length === 0) return new Map();
  const { id, patientId, branchId, state, currency, number, numberYear } = invoice;
  const rows = await tx
    .select({ id, patientId, branchId, state, currency, number, numberYear })
    .from(invoice)
    .where(inArray(id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, { ...r, number: numberText(r) }]));
}

export interface InvoiceBrief extends Omit<PlanInvoice, 'kind'> {
  readonly branchId: string;
  readonly currency: Currency;
  readonly overdue: OverdueAmount | null;
}
/** Those of `invoiceIds` that stand: the oldest issue first, the drafts last. */
export async function invoiceBriefs(
  tx: Tx,
  invoiceIds: readonly string[],
  clock: Clock,
): Promise<InvoiceBrief[]> {
  if (invoiceIds.length === 0) return [];
  const rows = (
    await tx
      .select()
      .from(invoice)
      .where(inArray(invoice.id, [...new Set(invoiceIds)]))
      .orderBy(asc(invoice.issuedAt), asc(invoice.createdAt), asc(invoice.id))
  ).filter((r) => r.state !== 'voided');
  const days = await daysIn(
    tx,
    rows.map((r) => r.branchId),
    clock,
  );
  const briefs: InvoiceBrief[] = [];
  for (const row of rows) {
    const { id, state, currency } = row;
    const plan = await planFacts(tx, row, days.get(row.branchId) ?? '');
    briefs.push({
      ...{ id, branchId: row.branchId, number: numberText(row), state, currency },
      issuedAt: row.issuedAt?.toISOString() ?? null,
      total: money(currency, row.totalMinor),
      due: money(currency, dueOf(row)),
      paid: money(currency, row.paidMinor),
      balance: money(currency, balanceOf(row)),
      nextInstallment: nextOf(row, plan),
      overdue: plan && overdueOf(row, plan),
    });
  }
  return briefs;
}

/** Of several, by currency: all that is late, since the first day of any. */
export function overdueTogether(all: readonly OverdueAmount[]): OverdueAmount[] {
  return [...Map.groupBy(all, (o) => o.amount.currency)].map(([currency, of]) => ({
    amount: money(
      currency,
      of.reduce((sum, o) => sum + BigInt(o.amount.minor), 0n),
    ),
    since: of.map((o) => o.since).toSorted()[0] ?? '',
  }));
}

/**
 * The patient's installments past their day, in the branches whose billing the member reads; undefined
 * for who reads none.
 */
export async function patientOverdue(
  tx: Tx,
  who: Who,
  patientId: string,
  clock: Clock,
): Promise<OverdueAmount[] | undefined> {
  if (!who.permissions.holdsSomewhere(who.principal, 'billing.view')) return undefined;
  const ids = (await chartGroup(tx, patientId))?.ids ?? [patientId];
  const rows = await tx
    .select({ invoice })
    .from(invoice)
    .innerJoin(installmentPlan, eq(installmentPlan.invoiceId, invoice.id))
    .where(and(inArray(invoice.patientId, ids), inArray(invoice.state, ['issued', 'partly_paid'])));
  const read = new Set<string>();
  for (const branchId of new Set(rows.map((r) => r.invoice.branchId))) {
    const reach = await reachIn(tx, who, branchId);
    if (reach && (await visibleCharts(tx, reach, [patientId])).has(patientId)) read.add(branchId);
  }
  const mine = rows.filter((r) => read.has(r.invoice.branchId));
  const briefs = await invoiceBriefs(
    tx,
    mine.map((r) => r.invoice.id),
    clock,
  );
  return overdueTogether(briefs.flatMap((b) => b.overdue ?? []));
}
