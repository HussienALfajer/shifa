// The rates and lines of a payment plan (spec A-06 criteria 16, 39; OD-202; slices A-06-06,
// A-06-07), split from payments-plan.ts: today's rates in the branch with the payment's own rate
// for a currency (`billing.rates.override`, within the clinic's bound) and, with no rate today,
// the invoice's snapshot rate for its own currency (OD-202); then the receipt's lines from the
// computed payment, the credit spent last (no cash, no rate row).
import type { ReceiptLine } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { CURRENCIES, type Currency, dec, type PaymentResult, type RateTable } from '@shifa/money';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import type { Who } from './invoice-access.ts';
import type { BranchMoney, InvoiceRow } from './invoices-store.ts';
import { invalid } from './invoices-writes.ts';
import type { Plan, PlanLine, PlanRequest } from './payments-plan.ts';
import type { BillingRatesService } from './rates.service.ts';

type RateOverride = NonNullable<ReceiptLine['override']>;

const noRate = (currency: Currency): ApiError => {
  const error = new ApiError(409, 'no_rate_today');
  error.figures = { currency };
  return error;
};

export interface Context {
  tx: Tx;
  who: Who;
  clock: Clock;
  /** Absent offline, where a payment's own rate is never taken. */
  rates?: BillingRatesService | undefined;
}

/** Today's rates, the overrides and (OD-202) the snapshot rate of the receipt's currency. */
export async function tableFor(
  ctx: Context,
  req: PlanRequest,
  rows: InvoiceRow[],
  m: BranchMoney,
  branchId: string,
) {
  const first = rows[0] ?? null;
  const cur = first?.currency ?? m.base;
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
    if (!first?.baseRate) throw noRate(cur);
    pairs[cur] = { receive: first.baseRate, give: first.baseRate };
  }
  const overrides: Plan['overrides'] = [];
  const chosen = new Map<Currency, RateOverride>();
  const lowered = new Set<Currency>();
  for (const [i, t] of req.tenders.entries()) {
    if (!t.override) continue;
    // A transfer is taken at the rate in force: never with the payment's own rate.
    if (req.tenders.some((o) => o.currency === t.currency && o.nonCash === true)) {
      throw invalid(`body.tenders.${String(i)}.override`, 'override_non_cash');
    }
    if (chosen.has(t.currency)) continue;
    if (
      !ctx.rates ||
      !ctx.who.permissions.holdsIn(ctx.who.principal, 'billing.rates.override', branchId)
    ) {
      throw new ApiError(403, 'forbidden');
    }
    await ctx.rates.checkOverride(ctx.tx, {
      tenantId: ctx.who.scope.tenantId,
      branchId,
      currency: t.currency,
      rate: t.override.rate,
    });
    const rate = t.override.rate;
    const pair = pairs[t.currency];
    const give = pair && dec(pair.give).lessThan(dec(rate)) ? pair.give : rate;
    if (give === rate) lowered.add(t.currency);
    pairs[t.currency] = { receive: rate, give };
    chosen.set(t.currency, { rate: dec(rate).toString(), reasonCode: t.override.reasonCode });
    overrides.push({
      currency: t.currency,
      reasonCode: t.override.reasonCode,
      rateId: m.rates[t.currency]?.id ?? (t.currency === cur ? (first?.baseRateId ?? null) : null),
    });
  }
  const table: RateTable = { base: m.base, rates: pairs };
  return { table, held: today, chosen, lowered, overrides };
}

/** The rate row behind a currency's line: today's, or the receipt currency's snapshot. */
function rowIdOf(m: BranchMoney, first: InvoiceRow | null, c: Currency): string | null {
  if (c === m.base) return null;
  return m.rates[c]?.id ?? (c === first?.currency ? first.baseRateId : null);
}

/** The receipt's lines: tenders (the credit spent last), then change. */
export function linesOfResult(
  result: PaymentResult,
  req: PlanRequest,
  m: BranchMoney,
  first: InvoiceRow | null,
  chosen: ReadonlyMap<Currency, RateOverride>,
  lowered: ReadonlySet<Currency>,
  withCredit: boolean,
): PlanLine[] {
  const last = result.tenders.length - 1;
  return [
    ...result.tenders.map((t, i): PlanLine => {
      const isCredit = withCredit && i === last;
      const input = isCredit ? undefined : req.tenders[i];
      const override = isCredit ? null : (chosen.get(t.currency) ?? null);
      return {
        direction: 'in',
        currency: t.currency,
        amount: t.minor,
        rateId: override || isCredit ? null : rowIdOf(m, first, t.currency),
        override,
        rate: t.rate,
        rateKind: 'receive',
        invoiceEquivalent: t.invoiceEquivalent,
        baseEquivalent: t.baseEquivalent,
        how: null,
        nonCash: isCredit || input?.nonCash === true,
        reference: input?.reference ?? null,
        credit: isCredit,
      };
    }),
    ...result.change.map(
      (c): PlanLine => ({
        direction: 'out',
        currency: c.currency,
        amount: c.minor,
        // Change given at the payment's own rate when it was below the give side.
        rateId: lowered.has(c.currency) ? null : rowIdOf(m, first, c.currency),
        override: lowered.has(c.currency) ? (chosen.get(c.currency) ?? null) : null,
        rate: c.rate,
        rateKind: 'give',
        invoiceEquivalent: c.invoiceEquivalent,
        baseEquivalent: c.baseEquivalent,
        how: c.how,
        nonCash: false,
        reference: null,
        credit: false,
      }),
    ),
  ];
}
