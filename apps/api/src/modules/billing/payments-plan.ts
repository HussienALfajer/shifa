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
import { paymentAllocation, type Tx } from '@shifa/db';
import {
  CURRENCIES,
  type Currency,
  computePayment,
  dec,
  majorToMinor,
  type PaymentResult,
  type RateTable,
} from '@shifa/money';
import { inArray, sql } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { type Who, writeReach } from './invoice-access.ts';
import {
  type BranchMoney,
  findInvoice,
  type InvoiceRow,
  type LineRow,
  linesOf,
  lockInvoice,
  moneyOf,
} from './invoices-store.ts';
import { invalid } from './invoices-writes.ts';
import {
  allocateToLines,
  balanceIn,
  type InvoicePart,
  type LinePart,
  netOfLines,
  type PlanInvoice,
  spreadOldestFirst,
} from './payment-rules.ts';
import type { BillingRatesService } from './rates.service.ts';
import { assertCashier } from './session-access.ts';
import { type SessionRow, sessionPastDay, unclosedSession } from './sessions-store.ts';
import { billingValues } from './settings-store.ts';

export interface PlanRequest {
  invoiceIds: readonly string[];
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
}

export interface PlanAllocation extends LinePart {
  invoiceId: string;
}

export interface Plan {
  rows: InvoiceRow[];
  session: SessionRow;
  money: BranchMoney;
  table: RateTable;
  currency: Currency;
  due: bigint;
  result: PaymentResult;
  lines: PlanLine[];
  parts: InvoicePart[];
  allocations: PlanAllocation[];
  /** The rate ids in force today in the branch (`ratesSeen`). */
  seen: string[];
  /** The overridden currencies with today's rate row they replaced. */
  overrides: {
    currency: Currency;
    reasonCode: RateOverride['reasonCode'];
    rateId: string | null;
  }[];
}

/** The invoices of a payment, oldest first, checked and (when `lock`) locked in id order. */
async function payable(tx: Tx, who: Who, ids: readonly string[], lock: boolean) {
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
    if (r.state !== 'issued' && r.state !== 'partly_paid') {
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
): Promise<SessionRow> {
  const me = await memberOfUser(tx, who.scope.userId);
  const row = me === null ? null : await unclosedSession(tx, me, branchId);
  if (!row) throw new ApiError(409, 'no_open_session');
  if (row.state === 'awaiting_approval') throw new ApiError(409, 'session_awaiting_approval');
  if (sessionPastDay(row, zone, clock)) throw new ApiError(409, 'session_past_day');
  if (row.state !== 'open') throw new ApiError(409, 'session_not_open');
  return row;
}

const noRate = (currency: Currency): ApiError => {
  const error = new ApiError(409, 'no_rate_today');
  error.figures = { currency };
  return error;
};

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
): PlanInvoice {
  return {
    id: row.id,
    currency: row.currency,
    total: row.totalMinor,
    paid: row.paidMinor,
    lines: lines
      .filter((l) => l.invoiceId === row.id)
      .map((l) => ({ id: l.id, total: l.totalMinor })),
    linePaid,
  };
}

interface Context {
  tx: Tx;
  who: Who;
  clock: Clock;
  rates: BillingRatesService;
}

/** Today's rates, the overrides and (OD-202) the snapshot rate of the receipt's currency. */
async function tableFor(ctx: Context, req: PlanRequest, rows: InvoiceRow[], m: BranchMoney) {
  const first = rows[0];
  if (!first) throw new NotFoundException();
  const cur = first.currency;
  const today = new Set<Currency>([m.base, ...(Object.keys(m.rates) as Currency[])]);
  const others = new Set<Currency>([
    ...req.tenders.map((t) => t.currency),
    ...req.changeCurrencies,
    ...rows.map((r) => r.currency),
  ]);
  others.delete(cur);
  for (const c of CURRENCIES) {
    if (!others.has(c)) continue;
    if (!today.has(c)) throw noRate(c);
    if (!today.has(cur)) throw noRate(cur);
  }
  const pairs: Partial<Record<Currency, { receive: string; give: string }>> = {};
  for (const [c, r] of Object.entries(m.rates) as [
    Currency,
    NonNullable<BranchMoney['rates'][Currency]>,
  ][]) {
    pairs[c] = { receive: r.receive, give: r.give ?? r.receive };
  }
  if (!today.has(cur)) {
    if (first.baseRate === null) throw noRate(cur);
    pairs[cur] = { receive: first.baseRate, give: first.baseRate };
  }
  const overrides: Plan['overrides'] = [];
  const chosen = new Map<Currency, RateOverride>();
  for (const t of req.tenders) {
    if (!t.override || chosen.has(t.currency)) continue;
    if (!ctx.who.permissions.holdsIn(ctx.who.principal, 'billing.rates.override', first.branchId)) {
      throw new ApiError(403, 'forbidden');
    }
    await ctx.rates.checkOverride(ctx.tx, {
      tenantId: ctx.who.scope.tenantId,
      branchId: first.branchId,
      currency: t.currency,
      rate: t.override.rate,
    });
    const rate = t.override.rate;
    const pair = pairs[t.currency];
    const give = pair && dec(pair.give).lessThan(dec(rate)) ? pair.give : rate;
    pairs[t.currency] = { receive: rate, give };
    chosen.set(t.currency, { rate: dec(rate).toString(), reasonCode: t.override.reasonCode });
    overrides.push({
      currency: t.currency,
      reasonCode: t.override.reasonCode,
      rateId: m.rates[t.currency]?.id ?? null,
    });
  }
  const table: RateTable = { base: m.base, rates: pairs };
  return { table, today, chosen, overrides };
}

/** The rate row behind a currency's line: today's, or the receipt currency's snapshot. */
function rowIdOf(m: BranchMoney, first: InvoiceRow, c: Currency): string | null {
  if (c === m.base) return null;
  return m.rates[c]?.id ?? (c === first.currency ? first.baseRateId : null);
}

export async function paymentPlan(
  ctx: Context,
  req: PlanRequest,
  options: { lock: boolean; pay: boolean },
): Promise<Plan> {
  const { tx, who, clock } = ctx;
  const rows = await payable(tx, who, req.invoiceIds, options.lock);
  const first = rows[0];
  if (!first) throw new NotFoundException();
  const m = await moneyOf(tx, who.scope.tenantId, first.branchId, clock);
  const session = await openSessionFor(tx, who, first.branchId, m.zone, clock);
  const cur = first.currency;
  const { table, today, chosen, overrides } = await tableFor(ctx, req, rows, m);
  const lines = await linesOf(
    tx,
    rows.map((r) => r.id),
  );
  const linePaid = await paidByLine(
    tx,
    rows.map((r) => r.id),
  );
  const plans = rows.map((r) => planInvoice(r, lines, linePaid));
  const due = plans.reduce((s, p) => s + balanceIn(p, cur, table), 0n);
  const values = await billingValues(tx, who.scope.tenantId);
  const result = computePayment({
    invoiceCurrency: cur,
    due,
    tenders: req.tenders.map((t) => ({ currency: t.currency, minor: BigInt(t.amount) })),
    rates: table,
    enabled: CURRENCIES.filter(
      (c) => m.enabled.includes(c) && (c === cur || (today.has(c) && today.has(cur))),
    ),
    cashUnits: {
      SYP: majorToMinor('SYP', values.cashUnits.SYP),
      TRY: majorToMinor('TRY', values.cashUnits.TRY),
      USD: majorToMinor('USD', values.cashUnits.USD),
    },
    change: req.changeCurrencies,
    residue: req.residue ?? 'rounding',
  });
  if (
    options.pay &&
    result.overpaid > 0n &&
    req.changeCurrencies.length === 0 &&
    req.residue !== 'credit'
  ) {
    throw new ApiError(409, 'overpaid_choose');
  }
  const planLines: PlanLine[] = [
    ...result.tenders.map((t, i): PlanLine => {
      const input = req.tenders[i];
      const override = chosen.get(t.currency) ?? null;
      return {
        direction: 'in',
        currency: t.currency,
        amount: t.minor,
        rateId: override ? null : rowIdOf(m, first, t.currency),
        override,
        rate: t.rate,
        rateKind: 'receive',
        invoiceEquivalent: t.invoiceEquivalent,
        baseEquivalent: t.baseEquivalent,
        how: null,
        nonCash: input?.nonCash === true,
        reference: input?.reference ?? null,
      };
    }),
    ...result.change.map(
      (c): PlanLine => ({
        direction: 'out',
        currency: c.currency,
        amount: c.minor,
        rateId: rowIdOf(m, first, c.currency),
        override: null,
        rate: c.rate,
        rateKind: 'give',
        invoiceEquivalent: c.invoiceEquivalent,
        baseEquivalent: c.baseEquivalent,
        how: c.how,
        nonCash: false,
        reference: null,
      }),
    ),
  ];
  const parts = spreadOldestFirst(plans, result.applied, cur, table);
  const allocations = req.allocation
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
    rows,
    session,
    money: m,
    table,
    currency: cur,
    due,
    result,
    lines: planLines,
    parts,
    allocations,
    seen,
    overrides,
  };
}

/** The cashier's allocation, checked against the lines and the amount applied to each invoice. */
function cashierAllocation(
  plans: readonly PlanInvoice[],
  parts: readonly InvoicePart[],
  given: readonly AllocationInput[],
): PlanAllocation[] {
  const sums = new Map<string, bigint>();
  const used = new Map<string, bigint>();
  const out = given.map((a, i): PlanAllocation => {
    const plan = plans.find((p) => p.id === a.invoiceId);
    const line = plan?.lines.find((l) => l.id === a.lineId);
    const path = `body.allocation.${String(i)}.lineId`;
    if (!plan || !line) throw invalid(path, 'allocation_line');
    const amount = BigInt(a.amount);
    const taken = (used.get(line.id) ?? 0n) + amount;
    const owed = (netOfLines(plan).get(line.id) ?? 0n) - (plan.linePaid.get(line.id) ?? 0n);
    if (taken > owed) throw invalid(path, 'allocation_line');
    used.set(line.id, taken);
    sums.set(plan.id, (sums.get(plan.id) ?? 0n) + amount);
    return { invoiceId: plan.id, lineId: line.id, amount };
  });
  for (const p of parts) {
    if ((sums.get(p.invoiceId) ?? 0n) !== p.applied)
      throw invalid('body.allocation', 'allocation_sum');
  }
  return out.filter((a) => a.amount > 0n);
}
