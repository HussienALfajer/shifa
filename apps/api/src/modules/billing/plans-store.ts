// Installment plans as they read (spec A-06 criteria 19, 43; A-06-01 gap 21; slice A-06-07). What
// each part was paid is not stored: what the invoice was paid since the plan was made (less what
// it was paid before) fills the down payment first, then the installments in order. An
// installment is `paid` once filled, else `overdue` past its date in the branch's day (with
// `overdueDays`), `due` on it, `upcoming` before it. Rows an edit replaced are retired, never read.
import type {
  Installment,
  MessageState,
  Money,
  NextInstallment,
  OverdueAmount,
  Plan,
} from '@shifa/contracts';
import { installment, installmentPlan, receipt, receiptInvoice, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, eq, gte, isNull } from 'drizzle-orm';
import { eventsOn, type InstallmentTold, installmentsTold } from '../messaging/index.ts';
import type { InvoiceRow } from './invoices-store.ts';

const money = (currency: Currency, minor: bigint): Money => ({ currency, minor: minor.toString() });

export type PlanRow = typeof installmentPlan.$inferSelect;
export type InstallmentRow = typeof installment.$inferSelect;

export async function findPlan(tx: Tx, invoiceId: string): Promise<PlanRow | null> {
  const [row] = await tx
    .select()
    .from(installmentPlan)
    .where(eq(installmentPlan.invoiceId, invoiceId));
  return row ?? null;
}

/** The plan's rows in force, in order. */
export function activeRows(tx: Tx, planId: string): Promise<InstallmentRow[]> {
  return tx
    .select()
    .from(installment)
    .where(and(eq(installment.planId, planId), isNull(installment.retiredAt)))
    .orderBy(asc(installment.position));
}

const DAY_MS = 86_400_000;
const daysFrom = (from: string, to: string): number =>
  // Both are UTC midnights: the difference is a whole number of days.
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;

export interface Filled {
  downPaid: bigint;
  /** By installment id. */
  paid: Map<string, bigint>;
}

/** The down payment and the installments filled by `paidSince`, in order. */
export function fill(down: bigint, rows: readonly InstallmentRow[], paidSince: bigint): Filled {
  let left = paidSince > 0n ? paidSince : 0n;
  const downPaid = left < down ? left : down;
  left -= downPaid;
  const paid = new Map<string, bigint>();
  for (const r of rows) {
    const take = left < r.amountMinor ? left : r.amountMinor;
    paid.set(r.id, take);
    left -= take;
  }
  return { downPaid, paid };
}

function stateOf(r: InstallmentRow, paid: bigint, today: string) {
  if (paid >= r.amountMinor) return { state: 'paid' as const, overdueDays: 0 };
  const late = daysFrom(r.dueDate, today);
  if (late > 0) return { state: 'overdue' as const, overdueDays: late };
  return { state: late === 0 ? ('due' as const) : ('upcoming' as const), overdueDays: 0 };
}

/** The receipt that completed the down payment, or null. */
async function downPaidBy(tx: Tx, inv: InvoiceRow, plan: PlanRow): Promise<string | null> {
  if (plan.downPaymentMinor === 0n) return null;
  const rows = await tx
    .select({ id: receipt.id, kind: receipt.kind, applied: receiptInvoice.appliedMinor })
    .from(receiptInvoice)
    .innerJoin(receipt, eq(receipt.id, receiptInvoice.receiptId))
    .where(and(eq(receiptInvoice.invoiceId, inv.id), gte(receipt.createdAt, plan.createdAt)))
    .orderBy(asc(receipt.createdAt), asc(receipt.id));
  let total = 0n;
  let by: string | null = null;
  for (const r of rows) {
    total += r.kind === 'refund' ? -r.applied : r.applied;
    if (total >= plan.downPaymentMinor) by ??= r.id;
    else by = null;
  }
  return by;
}

/** A plan as it reads without its reminders. */
export type PlanFacts = Omit<Plan, 'installments' | 'reminders'> & {
  installments: Omit<Installment, 'reminder'>[];
};

/** The contract's `Plan` of invoice `inv`, or null without one. */
export async function planView(tx: Tx, inv: InvoiceRow, today: string): Promise<Plan | null> {
  const plan = await findPlan(tx, inv.id);
  if (!plan) return null;
  const facts = await factsOf(tx, inv, plan, today);
  const reminders = { on: plan.remindersOn, clinicOn: (await eventsOn(tx)).has('installment') };
  const told = await installmentsTold(
    tx,
    inv.patientId,
    facts.installments.map((i) => i.dueDate),
  );
  const willGo =
    reminders.on && reminders.clinicOn && (inv.state === 'issued' || inv.state === 'partly_paid');
  return {
    ...facts,
    reminders,
    installments: facts.installments.map((i) => ({
      ...i,
      reminder: reminderOf(i, told.get(i.dueDate), willGo, today),
    })),
  };
}

/** What went, or what will go the day before; null when neither. */
function reminderOf(
  of: Omit<Installment, 'reminder'>,
  told: InstallmentTold | undefined,
  willGo: boolean,
  today: string,
): Installment['reminder'] {
  const dueOn = new Date(Date.parse(`${of.dueDate}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
  const waits = told?.state === 'waiting' || told?.state === 'sending';
  if (told !== undefined && !waits && told.state !== 'dropped') {
    return { dueOn, state: told.state as MessageState, at: told.at.toISOString() };
  }
  if (!willGo || of.state === 'paid' || (!waits && today >= dueOn)) return null;
  return { dueOn, state: 'waiting', at: null };
}

/** The plan for a list, a receipt or a balance: nothing of its reminders is read. */
export async function planFacts(tx: Tx, inv: InvoiceRow, today: string): Promise<PlanFacts | null> {
  const plan = await findPlan(tx, inv.id);
  return plan ? factsOf(tx, inv, plan, today) : null;
}

async function factsOf(tx: Tx, inv: InvoiceRow, plan: PlanRow, today: string): Promise<PlanFacts> {
  const rows = await activeRows(tx, plan.id);
  const filled = fill(plan.downPaymentMinor, rows, inv.paidMinor - plan.paidBeforeMinor);
  const cur = inv.currency;
  const downDone = filled.downPaid >= plan.downPaymentMinor && plan.downPaymentMinor > 0n;
  return {
    id: plan.id,
    currency: cur,
    downPayment: {
      amount: money(cur, plan.downPaymentMinor),
      paidReceiptId: downDone ? await downPaidBy(tx, inv, plan) : null,
    },
    installments: rows.map((r) => {
      const paid = filled.paid.get(r.id) ?? 0n;
      return {
        id: r.id,
        dueDate: r.dueDate,
        amount: money(cur, r.amountMinor),
        paid: money(cur, paid),
        ...stateOf(r, paid, today),
      };
    }),
    version: plan.version,
  };
}

/** What is still owed on its installments past their day; null: none is. */
export function overdueOf(inv: InvoiceRow, plan: PlanFacts): OverdueAmount | null {
  if (inv.state === 'voided') return null;
  const late = plan.installments.filter((i) => i.state === 'overdue');
  const since = late.map((i) => i.dueDate).toSorted()[0];
  if (since === undefined) return null;
  const left = late.reduce((s, i) => s + BigInt(i.amount.minor) - BigInt(i.paid.minor), 0n);
  return { amount: money(plan.currency, left), since };
}

/** The installment still owed that comes first by date (an overdue one before any other). */
export function nextOf(inv: InvoiceRow, plan: PlanFacts | null): NextInstallment | null {
  if (!plan || inv.state === 'voided') return null;
  const open = plan.installments
    .filter((i) => i.state !== 'paid')
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0));
  const first = open[0];
  if (!first) return null;
  return {
    invoiceId: inv.id,
    dueDate: first.dueDate,
    amount: money(plan.currency, BigInt(first.amount.minor) - BigInt(first.paid.minor)),
    state: first.state,
    overdueDays: first.overdueDays,
  };
}
