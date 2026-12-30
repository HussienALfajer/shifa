// What patients owe, part by part (spec A-12 criteria 11, 12; slice A-12-02): the one read behind
// «الذمم», «الأقساط» and a call about an installment. An invoice with a plan owes by its down
// payment and its installments (what was paid fills them in order), another by itself; a part's age
// starts at its own date in the branch's days, and its converted value is the invoice's stored
// base value at the rate of its issue.
import { installment, installmentPlan, invoice, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, eq, gte, inArray, isNotNull, isNull, lte, ne, type SQL } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { billingValues, dueOf, fill, type InstallmentRow, numberText } from '../billing/index.ts';
import { chartsTreatedBy } from '../patients/index.ts';
import { addDays, memberOfUser, todayIn } from '../scheduling/index.ts';
import { partWorth } from './convert.ts';
import { daysBetween } from './periods.ts';
import {
  type ClinicFacts,
  clinicBranches,
  type ReportScope,
  readable,
  reportScope,
  type Who,
} from './report-scope.ts';

export interface Part {
  invoiceId: string;
  /** Null: the invoice itself, or its down payment. */
  installmentId: string | null;
  number: string;
  branchId: string;
  patientId: string;
  currency: Currency;
  issuedAt: Date;
  /** The day it is owed from: its due date, or the invoice's issue. */
  since: string;
  /** Days gone by since then; negative before it. */
  days: number;
  amount: bigint;
  paid: bigint;
  left: bigint;
  /** In the reporting currency; null when there was no rate at the issue. */
  worth: { amount: bigint | null; paid: bigint | null; left: bigint | null };
}

type InvoiceRow = typeof invoice.$inferSelect;
type PlanRow = typeof installmentPlan.$inferSelect;

/** The invoices matching `where` that the reader may see in the scope's branches. */
async function invoicesOf(tx: Tx, s: ReportScope, where: SQL | undefined): Promise<InvoiceRow[]> {
  const rows = await tx
    .select()
    .from(invoice)
    .where(
      and(
        inArray(
          invoice.branchId,
          s.branches.map((b) => b.id),
        ),
        isNotNull(invoice.issuedAt),
        ne(invoice.state, 'voided'),
        where,
      ),
    )
    .orderBy(asc(invoice.issuedAt), asc(invoice.id));
  const own = new Map(s.branches.map((b) => [b.id, b.own]));
  const me = s.branches.find((b) => b.own !== null)?.own ?? null;
  const treated =
    me === null
      ? new Set<string>()
      : await chartsTreatedBy(
          tx,
          me,
          rows.map((r) => r.patientId),
        );
  return rows.filter((r) =>
    // A doctor's own debts are their patients', whoever wrote the invoice (as A-06 shows them).
    own.get(r.branchId) !== null
      ? treated.has(r.patientId)
      : s.memberIds.length === 0 || s.memberIds.includes(r.doctorMemberId),
  );
}

async function plansOf(tx: Tx, invoiceIds: readonly string[]) {
  const plans = new Map<string, { plan: PlanRow; rows: InstallmentRow[] }>();
  if (invoiceIds.length === 0) return plans;
  const found = await tx
    .select()
    .from(installmentPlan)
    .where(inArray(installmentPlan.invoiceId, [...invoiceIds]));
  const rows = await tx
    .select()
    .from(installment)
    .where(
      and(
        inArray(
          installment.planId,
          found.map((p) => p.id),
        ),
        isNull(installment.retiredAt),
      ),
    )
    .orderBy(asc(installment.position));
  const byPlan = Map.groupBy(rows, (r) => r.planId);
  for (const plan of found) {
    plans.set(plan.invoiceId, { plan, rows: byPlan.get(plan.id) ?? [] });
  }
  return plans;
}

/** The parts of each invoice, the installments in their order, then what no installment holds. */
async function partsOf(tx: Tx, s: ReportScope, invoices: readonly InvoiceRow[]): Promise<Part[]> {
  const plans = await plansOf(
    tx,
    invoices.map((i) => i.id),
  );
  const zones = new Map(s.branches.map((b) => [b.id, b.timeZone]));
  return invoices.flatMap((inv): Part[] => {
    const { issuedAt } = inv;
    if (!issuedAt) return [];
    const zone = zones.get(inv.branchId) ?? s.timeZone;
    const today = todayIn(zone, { now: () => s.now });
    const part = (id: string | null, since: string, amount: bigint, paid: bigint): Part => {
      const worth = (own: bigint) => partWorth(s, { ...inv, issuedAt }, own);
      const [whole, left] = [worth(amount), worth(amount - paid)];
      return {
        invoiceId: inv.id,
        installmentId: id,
        number: numberText(inv) ?? '',
        branchId: inv.branchId,
        patientId: inv.patientId,
        currency: inv.currency,
        issuedAt,
        since,
        days: daysBetween(since, today),
        amount,
        paid,
        left: amount - paid,
        // Paid is the rest, so the three always agree.
        worth: { amount: whole, left, paid: whole === null || left === null ? null : whole - left },
      };
    };
    const issued = todayIn(zone, { now: () => issuedAt });
    const planned = plans.get(inv.id);
    const rows = planned?.rows ?? [];
    const filled = planned
      ? fill(planned.plan.downPaymentMinor, rows, inv.paidMinor - planned.plan.paidBeforeMinor)
      : null;
    const parts = rows.map((r) =>
      part(r.id, r.dueDate, r.amountMinor, filled?.paid.get(r.id) ?? 0n),
    );
    const inPlan = parts.reduce((n, p) => n + p.amount, 0n);
    const paidInPlan = parts.reduce((n, p) => n + p.paid, 0n);
    const rest = part(null, issued, dueOf(inv) - inPlan, inv.paidMinor - paidInPlan);
    return [...parts, rest];
  });
}

/** Every part still owed now, of the invoices matching `where`. */
export async function openParts(tx: Tx, s: ReportScope, where?: SQL): Promise<Part[]> {
  const owed = inArray(invoice.state, ['issued', 'partly_paid']);
  const open = await invoicesOf(tx, s, and(owed, where));
  return (await partsOf(tx, s, open)).filter((p) => p.left > 0n);
}

/** The installments due from `from` to `to`, paid or not. */
export async function dueParts(tx: Tx, s: ReportScope, from: string, to: string): Promise<Part[]> {
  const due = await tx
    .selectDistinct({ invoiceId: installmentPlan.invoiceId })
    .from(installment)
    .innerJoin(installmentPlan, eq(installmentPlan.id, installment.planId))
    .where(
      and(
        isNull(installment.retiredAt),
        gte(installment.dueDate, from),
        lte(installment.dueDate, to),
      ),
    );
  if (due.length === 0) return [];
  const invoices = await invoicesOf(
    tx,
    s,
    inArray(
      invoice.id,
      due.map((d) => d.invoiceId),
    ),
  );
  return (await partsOf(tx, s, invoices)).filter(
    (p) => p.installmentId !== null && p.since >= from && p.since <= to,
  );
}

/** The installments past their date and not paid. */
export async function overdueParts(tx: Tx, s: ReportScope): Promise<Part[]> {
  // Only invoices with an installment due by the latest of the branches' todays (a day's margin).
  const due = tx
    .select({ invoiceId: installmentPlan.invoiceId })
    .from(installment)
    .innerJoin(installmentPlan, eq(installmentPlan.id, installment.planId))
    .where(and(isNull(installment.retiredAt), lte(installment.dueDate, addDays(s.today, 1))));
  const parts = await openParts(tx, s, inArray(invoice.id, due));
  return parts.filter((p) => p.installmentId !== null && p.days > 0);
}

/**
 * The same with no amount in it (A-13-02: the home page): the branch and the due day of each, the
 * oldest first. Of all the reader sees when no branch is named; none when they see none.
 */
export async function overdueInstallments(
  tx: Tx,
  who: Who,
  branchIds: readonly string[],
  clock: Clock,
): Promise<{ branchId: string; dueOn: string }[]> {
  const { base } = await billingValues(tx, who.scope.tenantId);
  const facts: ClinicFacts = {
    branches: await clinicBranches(tx),
    base,
    currency: base,
    rates: new Map(),
    me: await memberOfUser(tx, who.scope.userId),
  };
  if (readable(who, facts, 'installments', branchIds).length === 0) return [];
  const query = { basis: 'overdue' as const, branchIds: branchIds.join(',') || undefined };
  const parts = await overdueParts(tx, reportScope(who, facts, 'installments', query, clock));
  return parts
    .map((p) => ({ branchId: p.branchId, dueOn: p.since }))
    .sort((a, b) => (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0));
}
