// The plan of one payment (spec A-06 criteria 16, 17, 30, 39; OD-201, OD-202; slice A-06-06),
// shared by the preview and the payment, inside the caller's clinic transaction:
// * the invoices: payable (issued or partly paid; 409 `invoice_not_payable`), one patient and one
//   branch (400), the member's reach (404) with `billing.charge` (403) and `billing.cash.session`
//   there (403), oldest first, locked in id order when the payment writes;
// * the cashier's own session in that branch: open on its branch day (409 `no_open_session`,
//   `session_awaiting_approval`, `session_past_day`, `session_not_open` while counting);
// * the rates: today's in the branch, a payment's own rate for a currency (`billing.rates.override`
//   there, within the clinic's bound), and with no rate today the invoice's snapshot rate for its
//   own currency only; any other currency then is 409 `no_rate_today` (OD-202);
// * BIL-19 through `computePayment`, worked in the oldest invoice's currency (OD-201), then the
//   amount applied spread oldest first and over each invoice's lines (or the cashier's allocation).
import type { PaymentRequest, PaymentTender, ReceiptLine } from '@shifa/contracts';

type AllocationInput = NonNullable<PaymentRequest['allocation']>[number];
type RateOverride = NonNullable<ReceiptLine['override']>;

import { NotFoundException } from '@nestjs/common';
import { cashSessionCurrency, paymentAllocation, type Tx } from '@shifa/db';
import {
  CURRENCIES,
  type Currency,
  computePayment,
  majorToMinor,
  type PaymentResult,
  type RateTable,
} from '@shifa/money';
import { eq, inArray, sql } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { creditBalance, lockCredit } from './credit-store.ts';
import { depositChart, depositInvoice } from './deposit-target.ts';
import { type Who, writeReach } from './invoice-access.ts';
import { reducedByLine } from './invoice-reductions.ts';
import {
  type BranchMoney,
  findInvoice,
  type InvoiceRow,
  type LineRow,
  linesOf,
  lockInvoice,
  moneyOf,
} from './invoices-store.ts';
import { invalid, isAgreed } from './invoices-writes.ts';
import { type Context, linesOfResult, tableFor } from './payment-table.ts';
import {
  cashierAllocation,
  keptResidue,
  type PlanAllocation,
  transferWithinDue,
} from './payments-checks.ts';

export type { PlanAllocation };

import {
  allocateToLines,
  balanceIn,
  type InvoicePart,
  type PlanInvoice,
  spreadOldestFirst,
} from './payment-rules.ts';
import { atRealDue, heldSession, type OfflinePlan, withRealCredit } from './payments-offline.ts';
import { assertCashier } from './session-access.ts';
import { lockSession, type SessionRow, sessionPastDay, unclosedSession } from './sessions-store.ts';
import { billingValues } from './settings-store.ts';

export interface PlanRequest {
  kind?: 'payment' | 'deposit' | 'refund' | undefined;
  invoiceIds: readonly string[];
  /** A deposit with no invoice (A-06-07). */
  patientId?: string | undefined;
  /** The patient's credit to spend, base minor units (A-06-07). */
  useCredit?: string | undefined;
  tenders: readonly PaymentTender[];
  changeCurrencies: readonly Currency[];
  residue?: 'rounding' | 'credit' | undefined;
  allocation?: readonly AllocationInput[] | undefined;
}

/** A line of the receipt as the plan worked it out. */
export interface PlanLine {
  direction: 'in' | 'out';
  currency: Currency;
  amount: bigint;
  rateId: string | null;
  override: RateOverride | null;
  rate: string;
  rateKind: 'receive' | 'give';
  invoiceEquivalent: bigint;
  baseEquivalent: bigint;
  how: 'whole_units' | 'nearest_unit' | null;
  nonCash: boolean;
  reference: string | null;
  /** The patient's credit spent (A-06-07): no cash, no movement. */
  credit: boolean;
}

export interface Plan {
  kind: 'payment' | 'deposit';
  /** No invoices for a deposit to credit. */
  rows: InvoiceRow[];
  patientId: string;
  branchId: string;
  /** A deposit on a draft: everything is held, nothing allocated (A-06-07). */
  draft: boolean;
  /** The credit spent, base minor units, and the chart's credit before this receipt. */
  credit: bigint;
  /** Offline: the credit the device counted on that is no longer there (0 online). */
  creditGone: bigint;
  creditBefore: bigint;
  session: SessionRow;
  money: BranchMoney;
  table: RateTable;
  currency: Currency;
  due: bigint;
  result: PaymentResult;
  /** Offline: what the device applied above what is due now, moved to credit (0 online). */
  excess: bigint;
  lines: PlanLine[];
  parts: InvoicePart[];
  allocations: PlanAllocation[];
  /** The cashier chose the lines (audited: it steers whose collections they are). */
  chosenByCashier: boolean;
  /** The rate ids in force today in the branch (`ratesSeen`). */
  seen: string[];
  /** The overridden currencies with today's rate row they replaced. */
  overrides: {
    currency: Currency;
    reasonCode: RateOverride['reasonCode'];
    rateId: string | null;
  }[];
}

/**
 * The invoices of a payment, oldest first, checked and (when `lock`) locked in id order. Offline
 * (`settled`), a paid or voided invoice is taken too: what the device paid on it becomes credit.
 */
async function payable(tx: Tx, who: Who, ids: readonly string[], lock: boolean, settled: boolean) {
  const rows: InvoiceRow[] = [];
  for (const id of [...ids].sort()) {
    const row = lock ? await lockInvoice(tx, id) : await findInvoice(tx, id);
    if (!row) throw new NotFoundException();
    await writeReach(tx, who, row);
    rows.push(row);
  }
  const first = rows[0];
  if (!first) throw new NotFoundException();
  if (rows.some((r) => r.patientId !== first.patientId)) {
    throw invalid('body.invoiceIds', 'invoice_patient');
  }
  if (rows.some((r) => r.branchId !== first.branchId)) {
    throw invalid('body.invoiceIds', 'invoice_branch');
  }
  assertCashier(who, first.branchId);
  for (const r of rows) {
    const open = r.state === 'issued' || r.state === 'partly_paid';
    if (!open && !(settled && (r.state === 'paid' || r.state === 'voided'))) {
      const error = new ApiError(409, 'invoice_not_payable');
      error.figures = { invoiceId: r.id, state: r.state };
      throw error;
    }
  }
  return rows.sort(
    (a, b) =>
      (a.issuedAt?.getTime() ?? 0) - (b.issuedAt?.getTime() ?? 0) ||
      (a.numberYear ?? 0) - (b.numberYear ?? 0) ||
      (a.number ?? 0) - (b.number ?? 0) ||
      (a.id < b.id ? -1 : 1),
  );
}

/** The member's own session in the branch, open on its branch day. */
export async function openSessionFor(
  tx: Tx,
  who: Who,
  branchId: string,
  zone: string,
  clock: Clock,
  lock: boolean,
): Promise<SessionRow> {
  const me = await memberOfUser(tx, who.scope.userId);
  const found = me === null ? null : await unclosedSession(tx, me, branchId);
  // A payment holds the session (after its invoices) so a count waits for it, or it sees the count.
  const row = found && lock ? await lockSession(tx, found.id) : found;
  if (!row) throw new ApiError(409, 'no_open_session');
  if (row.state === 'awaiting_approval') throw new ApiError(409, 'session_awaiting_approval');
  if (sessionPastDay(row, zone, clock)) throw new ApiError(409, 'session_past_day');
  if (row.state !== 'open') throw new ApiError(409, 'session_not_open');
  return row;
}

/** 400 `currency_off` for a tender or change currency the branch or the session does not hold. */
async function currenciesOn(
  tx: Tx,
  req: PlanRequest,
  m: BranchMoney,
  sessionId: string,
): Promise<void> {
  const rows = await tx
    .select({ currency: cashSessionCurrency.currency })
    .from(cashSessionCurrency)
    .where(eq(cashSessionCurrency.sessionId, sessionId));
  const held = new Set(rows.map((r) => r.currency).filter((c) => m.enabled.includes(c)));
  for (const [i, t] of req.tenders.entries()) {
    if (!held.has(t.currency)) throw invalid(`body.tenders.${String(i)}.currency`, 'currency_off');
  }
  for (const [i, c] of req.changeCurrencies.entries()) {
    if (!held.has(c)) throw invalid(`body.changeCurrencies.${String(i)}`, 'currency_off');
  }
}

/** What earlier receipts gave each line of the invoices. */
async function paidByLine(tx: Tx, invoiceIds: readonly string[]): Promise<Map<string, bigint>> {
  const rows = await tx
    .select({
      lineId: paymentAllocation.invoiceLineId,
      total: sql<string>`sum(${paymentAllocation.amountMinor})`,
    })
    .from(paymentAllocation)
    .where(inArray(paymentAllocation.invoiceId, [...invoiceIds]))
    .groupBy(paymentAllocation.invoiceLineId);
  return new Map(rows.map((r) => [r.lineId, BigInt(r.total)]));
}

export function planInvoice(
  row: InvoiceRow,
  lines: readonly LineRow[],
  linePaid: ReadonlyMap<string, bigint>,
  reduced: ReadonlyMap<string, bigint> = new Map(),
): PlanInvoice {
  const mine = lines.filter((l) => l.invoiceId === row.id);
  return {
    id: row.id,
    currency: row.currency,
    total: row.totalMinor,
    paid: row.paidMinor,
    lines: mine.map((l) => ({ id: l.id, total: l.totalMinor, agreed: isAgreed(l) })),
    linePaid,
    reduced: new Map(
      mine.flatMap((l) => (reduced.has(l.id) ? [[l.id, reduced.get(l.id) ?? 0n]] : [])),
    ),
  };
}

export async function paymentPlan(
  ctx: Context,
  req: PlanRequest,
  options: { lock: boolean; pay: boolean; offline?: OfflinePlan | undefined },
): Promise<Plan> {
  const { tx, who, clock } = ctx;
  const { offline } = options;
  const kind = req.kind === 'deposit' ? 'deposit' : 'payment';
  const target = await targetOf(tx, who, req, kind, options.lock, offline);
  const { rows, patientId, branchId } = target;
  const first = rows[0] ?? null;
  const draft = first?.state === 'draft';
  const today = await moneyOf(tx, who.scope.tenantId, branchId, clock);
  const m = offline ? await offline.money(today, branchId) : today;
  const session = offline
    ? await heldSession(tx, who, branchId, offline, { rates: m.rates, invoices: rows })
    : await openSessionFor(tx, who, branchId, m.zone, clock, options.lock);
  const cur = first?.currency ?? m.base;
  await currenciesOn(tx, req, m, session.id);
  const { table, held, chosen, lowered, overrides } = await tableFor(ctx, req, rows, m, branchId);
  const asked = req.useCredit === undefined ? 0n : BigInt(req.useCredit);
  if (options.lock && asked > 0n) await lockCredit(tx, who.scope.tenantId, patientId);
  const creditBefore = await creditBalance(tx, [patientId]);
  // Offline, credit spent meanwhile is not refused: the cash is kept, the credit there is used and
  // the invoice still owes the rest (A-06-08; `withRealCredit`).
  if (asked > creditBefore && !offline) throw new ApiError(409, 'no_credit');
  const lines = await linesOf(
    tx,
    rows.map((r) => r.id),
  );
  const linePaid = await paidByLine(
    tx,
    rows.map((r) => r.id),
  );
  const reduced = await reducedByLine(
    tx,
    rows.filter((r) => r.reducedMinor > 0n).map((r) => r.id),
  );
  // A voided invoice owes nothing (offline only: a payment online refuses it).
  const plans = rows.map((r) => {
    const plan = planInvoice(r, lines, linePaid, reduced);
    return r.state === 'voided' ? { ...plan, paid: plan.total } : plan;
  });
  const values = await billingValues(tx, who.scope.tenantId);
  const tenders = [
    ...req.tenders.map((t) => ({ currency: t.currency, minor: BigInt(t.amount) })),
    ...(asked > 0n ? [{ currency: m.base, minor: asked }] : []),
  ];
  const compute = (due: bigint, change: readonly Currency[], residue: 'rounding' | 'credit') =>
    computePayment({
      invoiceCurrency: cur,
      due,
      tenders,
      rates: table,
      enabled: CURRENCIES.filter(
        (c) => m.enabled.includes(c) && (c === cur || (held.has(c) && held.has(cur))),
      ),
      cashUnits: {
        SYP: majorToMinor('SYP', values.cashUnits.SYP),
        TRY: majorToMinor('TRY', values.cashUnits.TRY),
        USD: majorToMinor('USD', values.cashUnits.USD),
      },
      change,
      residue,
    });
  // A deposit on a draft holds all it is given; a deposit with no invoice is all credit.
  const due =
    first === null
      ? 0n
      : draft
        ? compute(0n, [], 'credit').paid
        : plans.reduce((sum, p) => sum + balanceIn(p, cur, table), 0n);
  const toCreditOnly = first === null;
  // Offline, worked out against what the device saw due; the excess over `due` is credit.
  const worked = offline?.dueSeen !== undefined && !toCreditOnly && !draft ? offline.dueSeen : due;
  const asGiven =
    toCreditOnly || draft
      ? compute(due, [], 'credit')
      : compute(worked, req.changeCurrencies, req.residue ?? 'rounding');
  // Credit too small to reach a minor unit of the invoice's currency would be spent for nothing:
  // refused online, not spent offline. Offline the due is the one the device saw (audit BIL-4).
  const worth = asked > 0n ? asGiven.tenders.at(-1)?.invoiceEquivalent : undefined;
  if (worth !== undefined && (worth > worked || (worth <= 0n && !offline))) {
    throw invalid('body.useCredit', 'credit_over_due');
  }
  const real = withRealCredit(asGiven, asked, creditBefore, table, cur);
  const { credit, result: computed } = real;
  const result = keptResidue(offline ? atRealDue(computed, due, table, cur) : computed);
  transferWithinDue(req.tenders, result, due);
  if (
    options.pay &&
    !offline &&
    !toCreditOnly &&
    result.overpaid > 0n &&
    req.changeCurrencies.length === 0 &&
    req.residue !== 'credit'
  ) {
    throw new ApiError(409, 'overpaid_choose');
  }
  const planLines = linesOfResult(result, req, m, first, chosen, lowered, credit > 0n);
  const parts = draft
    ? [{ invoiceId: first.id, appliedIn: result.applied, applied: result.applied }]
    : spreadOldestFirst(plans, result.applied, cur, table);
  const allocations = draft
    ? []
    : req.allocation
      ? cashierAllocation(plans, parts, req.allocation)
      : parts.flatMap((p, i) => {
          const plan = plans[i];
          if (!plan) return [];
          return allocateToLines(plan, p.applied).map((a) => ({ invoiceId: p.invoiceId, ...a }));
        });
  const seen = CURRENCIES.flatMap((c) => {
    const r = m.rates[c];
    return r && m.enabled.includes(c) ? [r.id] : [];
  });
  return {
    kind,
    rows,
    patientId,
    branchId,
    draft,
    credit,
    creditGone: asked - credit,
    creditBefore,
    session,
    money: m,
    table,
    currency: cur,
    due,
    result,
    excess: computed.applied - result.applied,
    lines: planLines,
    parts,
    allocations,
    chosenByCashier: !draft && req.allocation !== undefined,
    seen,
    overrides,
  };
}

/** The invoices, chart and branch of a payment or a deposit. */
async function targetOf(
  tx: Tx,
  who: Who,
  req: PlanRequest,
  kind: 'payment' | 'deposit',
  lock: boolean,
  offline: OfflinePlan | undefined,
): Promise<{ rows: InvoiceRow[]; patientId: string; branchId: string }> {
  const settled = offline !== undefined;
  if (kind === 'deposit') {
    const id = req.invoiceIds[0];
    if (id === undefined) {
      const patientId = req.patientId ?? '';
      const branchId = await depositChart(tx, who, patientId, offline?.sessionId);
      return { rows: [], patientId, branchId };
    }
    const row = await depositInvoice(tx, who, id, lock, settled);
    return { rows: [row], patientId: row.patientId, branchId: row.branchId };
  }
  const rows = await payable(tx, who, req.invoiceIds, lock, settled);
  const first = rows[0];
  if (!first) throw new NotFoundException();
  return { rows, patientId: first.patientId, branchId: first.branchId };
}
