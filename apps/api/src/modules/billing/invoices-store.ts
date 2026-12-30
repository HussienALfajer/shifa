// Reads of invoices (slice A-06-04b) in the caller's clinic transaction: rows and lines, the rates
// in force in a branch (receive sides, for conversions and equivalents), and the contract's
// `Invoice` built from them. Amounts leave as minor-unit strings, never numbers. Names (the chart,
// the doctor, who issued or voided) come only in response bodies the member may read.
import type { Equivalents, Invoice, InvoiceDiscount, InvoiceLine, Money } from '@shifa/contracts';
import { branch, invoice, invoiceLine, membership, type Tx } from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { and, asc, eq, inArray, isNotNull, ne } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { bookedCharts } from '../patients/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { creditBalance } from './credit-store.ts';
import { paymentsOf } from './invoice-payments.ts';
import { planNamesOf, reductionsOf, teethByLine } from './invoice-reductions.ts';
import { equivalentsOf, type Rates } from './invoice-rules.ts';
import { planView } from './plans-store.ts';
import { chooseRate } from './rate-rules.ts';
import { branchDay, rowsForBranch } from './rates-store.ts';
import { activeBranches, billingValues, enabledByBranch } from './settings-store.ts';

export type InvoiceRow = typeof invoice.$inferSelect;
export type LineRow = typeof invoiceLine.$inferSelect;

export const money = (currency: Currency, minor: bigint): Money => ({
  currency,
  minor: minor.toString(),
});

/** A NUMERIC as the wire carries it ("130.00" → "130"). */
export const decimalText = (value: string): string => dec(value).toString();

/** What a branch's invoices need of billing: the base, the enabled currencies, the rates. */
export interface BranchMoney {
  base: Currency;
  enabled: Currency[];
  rates: Rates;
  zone: string;
  /** The branch's day now, `YYYY-MM-DD`. */
  today: string;
  sypDisplay: boolean;
}

/** The receive rates in force in `branchId` now (`none_today` currencies left out). */
export async function moneyOf(
  tx: Tx,
  tenantId: string,
  branchId: string,
  clock: Clock,
): Promise<BranchMoney> {
  const values = await billingValues(tx, tenantId);
  const branch = (await activeBranches(tx)).find((b) => b.id === branchId);
  const zone = branch?.timeZone ?? 'Asia/Damascus';
  const enabled = (await enabledByBranch(tx, [branchId])).get(branchId) ?? [];
  const day = branchDay(zone, clock);
  const rows = await rowsForBranch(tx, values.base, branchId, day.start);
  const rates: Rates = {};
  for (const currency of ['SYP', 'TRY', 'USD'] as const) {
    if (currency === values.base) continue;
    const chosen = chooseRate(rows, {
      currency,
      branchId,
      now: clock.now(),
      dayStart: day.start,
      staleHours: values.staleHours,
    });
    const current = chosen.current;
    if (current?.receive) {
      rates[currency] = {
        id: current.id,
        receive: current.receive,
        give: current.give ?? current.receive,
        effectiveAt: current.effectiveAt,
      };
    }
  }
  return {
    base: values.base,
    enabled,
    rates,
    zone,
    today: todayIn(zone, clock),
    sypDisplay: values.sypDisplay,
  };
}

export async function findInvoice(tx: Tx, id: string): Promise<InvoiceRow | null> {
  const [row] = await tx.select().from(invoice).where(eq(invoice.id, id));
  return row ?? null;
}

/** The invoice locked until the transaction ends. */
export async function lockInvoice(tx: Tx, id: string): Promise<InvoiceRow | null> {
  const [row] = await tx.select().from(invoice).where(eq(invoice.id, id)).for('update');
  return row ?? null;
}

export async function linesOf(tx: Tx, invoiceIds: readonly string[]): Promise<LineRow[]> {
  if (invoiceIds.length === 0) return [];
  return tx
    .select()
    .from(invoiceLine)
    .where(inArray(invoiceLine.invoiceId, [...invoiceIds]))
    .orderBy(asc(invoiceLine.position), asc(invoiceLine.id));
}

/** Members' names by membership id. */
export async function memberNames(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** Members' names by user id. */
export async function userNames(
  tx: Tx,
  ids: readonly (string | null)[],
): Promise<Map<string, string>> {
  const users = [...new Set(ids.filter((i) => i !== null))];
  if (users.length === 0) return new Map();
  const rows = await tx
    .select({ userId: membership.userId, name: membership.displayName })
    .from(membership)
    .where(and(isNotNull(membership.userId), inArray(membership.userId, users)));
  return new Map(rows.flatMap((r) => (r.userId ? [[r.userId, r.name] as const] : [])));
}

/** What the invoice asks for: its total less what reductions took off it (B-02-07). */
export const dueOf = (row: Pick<InvoiceRow, 'totalMinor' | 'reducedMinor'>): bigint =>
  row.totalMinor - row.reducedMinor;

/** What is still owed: nothing on a draft's payments yet, nothing once voided. */
export function balanceOf(row: InvoiceRow): bigint {
  if (row.state === 'voided') return 0n;
  const left = dueOf(row) - row.paidMinor;
  return left > 0n ? left : 0n;
}

export function equivalentsWire(m: BranchMoney, currency: Currency, minor: bigint): Equivalents {
  const eq = equivalentsOf(m.base, m.rates, currency, minor, m.enabled);
  return {
    items: eq.items.map((i) => money(i.currency, i.minor)),
    ratesAt: eq.ratesAt?.toISOString() ?? null,
  };
}

function discountWire(
  kind: 'amount' | 'percent' | null,
  value: string | null,
  currency: Currency,
  amount: bigint,
): InvoiceDiscount | null {
  if (kind === null || value === null) return null;
  return { kind, value: decimalText(value), amount: money(currency, amount) };
}

export function lineWire(row: InvoiceRow, line: LineRow, teeth: readonly number[]): InvoiceLine {
  return {
    id: line.id,
    serviceId: line.serviceId,
    name: line.name,
    source: line.source,
    priceSource: line.priceSource,
    unitPrice: money(line.unitCurrency, line.unitPriceMinor),
    quantity: line.quantity,
    // Shown in the invoice's currency: what the discount takes off the converted line.
    discount: discountWire(
      line.discountKind,
      line.discountValue,
      row.currency,
      line.grossMinor - line.totalMinor,
    ),
    converted:
      line.rateId === null || line.rate === null
        ? null
        : {
            amount: money(row.currency, line.totalMinor),
            rateId: line.rateId,
            rate: decimalText(line.rate),
          },
    total: money(row.currency, line.totalMinor),
    labCost: line.labCostMinor === null ? null : money(row.currency, line.labCostMinor),
    doctorMemberId: line.doctorMemberId,
    addedByMemberId: line.addedByMemberId,
    treatment: line.treatment,
    teeth: [...teeth],
  };
}

/** The patient's other invoices still owed in any branch, oldest first, each with its branch (gap 11, OD-218). */
async function openElsewhere(tx: Tx, row: InvoiceRow): Promise<Invoice['openBalanceElsewhere']> {
  const rows = await tx
    .select({ invoice, branchName: branch.name })
    .from(invoice)
    .innerJoin(branch, eq(branch.id, invoice.branchId))
    .where(
      and(
        eq(invoice.patientId, row.patientId),
        ne(invoice.id, row.id),
        inArray(invoice.state, ['issued', 'partly_paid']),
      ),
    )
    .orderBy(asc(invoice.issuedAt), asc(invoice.id));
  return rows
    .filter((r) => balanceOf(r.invoice) > 0n)
    .map((r) => ({
      id: r.invoice.id,
      number: numberText(r.invoice),
      balance: money(r.invoice.currency, balanceOf(r.invoice)),
      branchId: r.invoice.branchId,
      branchName: r.branchName,
    }));
}

/** `2026-000184`, or null before issue. */
export function numberText(row: Pick<InvoiceRow, 'number' | 'numberYear'>): string | null {
  if (row.number === null || row.numberYear === null) return null;
  return `${String(row.numberYear)}-${String(row.number).padStart(6, '0')}`;
}

/** The contract's `Invoice` for `row`, with today's equivalents in its branch. */
export async function invoiceView(tx: Tx, row: InvoiceRow, m: BranchMoney): Promise<Invoice> {
  const lines = await linesOf(tx, [row.id]);
  const teeth = await teethByLine(tx, row.id);
  const chart = (await bookedCharts(tx, [row.patientId])).get(row.patientId);
  const doctors = await memberNames(tx, [row.doctorMemberId]);
  const users = await userNames(tx, [row.issuedBy, row.voidedBy]);
  const balance = balanceOf(row);
  const afterLines = lines.reduce((sum, l) => sum + l.totalMinor, 0n);
  return {
    id: row.id,
    number: numberText(row),
    provisionalNumber: row.provisionalNumber,
    state: row.state,
    patient: {
      id: row.patientId,
      displayName: chart?.displayName ?? '',
      fileNumber: chart?.fileNumber ?? 0,
    },
    branchId: row.branchId,
    doctor: { memberId: row.doctorMemberId, name: doctors.get(row.doctorMemberId) ?? null },
    appointmentId: row.appointmentId,
    currency: row.currency,
    currencyLocked: row.currencyLock !== null || row.paidMinor > 0n,
    lockReason: row.currencyLock ?? (row.paidMinor > 0n ? 'payment' : null),
    lines: lines.map((l) => lineWire(row, l, teeth.get(l.id) ?? [])),
    discount: discountWire(
      row.discountKind,
      row.discountValue,
      row.currency,
      afterLines - row.totalMinor,
    ),
    discountReasonCode: row.discountReasonCode,
    totals: {
      subtotal: money(row.currency, row.subtotalMinor),
      discount: money(row.currency, row.discountMinor),
      total: money(row.currency, row.totalMinor),
      paid: money(row.currency, row.paidMinor),
      balance: money(row.currency, balance),
      baseTotal: row.baseTotalMinor === null ? null : money(row.baseCurrency, row.baseTotalMinor),
    },
    equivalents: equivalentsWire(m, row.currency, balance),
    payments: (await paymentsOf(tx, [row.id])).get(row.id) ?? [],
    plan: await planView(tx, row, m.today),
    reductions: await reductionsOf(tx, row),
    due: money(row.currency, dueOf(row)),
    planName: (await planNamesOf(tx, [row.id])).get(row.id) ?? null,
    voided:
      row.voidedAt === null || row.voidReasonCode === null
        ? null
        : {
            at: row.voidedAt.toISOString(),
            byName: row.voidedBy ? (users.get(row.voidedBy) ?? null) : null,
            reasonCode: row.voidReasonCode,
            note: row.voidNote,
            replacedById: row.replacedById,
          },
    replacesId: row.replacesId,
    openBalanceElsewhere: await openElsewhere(tx, row),
    patientCredit: money(m.base, await creditBalance(tx, [row.patientId])),
    version: row.version,
    issuedAt: row.issuedAt?.toISOString() ?? null,
    issuedByName: row.issuedBy ? (users.get(row.issuedBy) ?? null) : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * As a reception device keeps it for an hour without a connection, unencrypted (OD-321): without the
 * teeth of its treatments, which are the patient's record, and without why a treatment was stopped,
 * which a dentist may have written of the patient (OD-346).
 */
export async function invoiceForDevice(tx: Tx, row: InvoiceRow, m: BranchMoney): Promise<Invoice> {
  const view = await invoiceView(tx, row, m);
  return {
    ...view,
    lines: view.lines.map((l) => ({ ...l, teeth: [] })),
    reductions: view.reductions.map((r) => ({ ...r, reason: '' })),
  };
}

/** These invoices as the drawer reads them, in this order. */
export async function invoiceViews(
  tx: Tx,
  ids: readonly string[],
  clock: Clock,
): Promise<Invoice[]> {
  const views: Invoice[] = [];
  for (const id of ids) {
    const row = await findInvoice(tx, id);
    if (!row) throw new Error('an invoice written and not found');
    views.push(await invoiceView(tx, row, await moneyOf(tx, row.tenantId, row.branchId, clock)));
  }
  return views;
}
