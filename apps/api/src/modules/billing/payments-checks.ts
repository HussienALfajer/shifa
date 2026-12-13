// Checks of a payment plan (slice A-06-06), pure: what is left of a credit too small for the base,
// a transfer never above what is due (it pays out no cash change), and the cashier's allocation.
import type { PaymentRequest, PaymentTender } from '@shifa/contracts';
import type { PaymentResult } from '@shifa/money';
import { invalid } from './invoices-writes.ts';
import { type InvoicePart, netOfLines, type PlanInvoice } from './payment-rules.ts';

type AllocationInput = NonNullable<PaymentRequest['allocation']>[number];

export interface PlanAllocation {
  invoiceId: string;
  lineId: string;
  amount: bigint;
}

/**
 * A transfer is unverified (criterion 21, gap 18): its part may not exceed what is due, so change,
 * rounding and credit only ever come from cash (criterion 40). 400 `transfer_over_due`.
 */
export function transferWithinDue(
  tenders: readonly PaymentTender[],
  result: PaymentResult,
  due: bigint,
): void {
  const transfers = result.tenders.reduce(
    (s, t, i) => (tenders[i]?.nonCash === true ? s + t.invoiceEquivalent : s),
    0n,
  );
  if (transfers > due) {
    throw invalid('body.tenders', 'transfer_over_due');
  }
}

/**
 * A credit too small to show in the base currency (0 minor units) stays on the receipt as its
 * rounding line, so tenders − change − rounding still equal what was applied.
 */
export function keptResidue(r: PaymentResult): PaymentResult {
  if (r.toCredit?.minor !== 0n) return r;
  const left = r.overpaid - r.change.reduce((s, c) => s + c.invoiceEquivalent, 0n);
  return {
    ...r,
    toCredit: null,
    rounding: left === 0n ? null : { minor: left, baseEquivalent: 0n },
  };
}

/** The cashier's allocation, checked against the lines and the amount applied to each invoice. */
export function cashierAllocation(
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
