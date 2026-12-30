// The checks an invoice write runs inside its transaction (spec A-06 criteria 12, 53, gap 61;
// slice A-06-04b, review findings B1–B3):
// * the lab cost: a doctor never sets, clears or drops the lab cost of a line of their own
//   (403 `own_line`), and every change, on a draft too, is an audit row (codes only);
// * the discount against the clinic's limit: within it, nothing; above it, the member holds
//   `billing.discount.above_limit` in the branch (403 `discount_above_limit` with `limitPct`) and
//   gives a reason code (400 `reason_required`); one audit row per approval of a new share.
import type { DiscountReasonCode } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type Currency, Decimal, dec } from '@shifa/money';
import { ApiError } from '../../platform/errors.ts';
import type { Reach, Who } from './invoice-access.ts';
import type { Discount } from './invoice-rules.ts';
import type { InvoiceRow, LineRow } from './invoices-store.ts';
import { auditInvoice, invalid, type PricedLine } from './invoices-writes.ts';
import { billingValues } from './settings-store.ts';

/** The invoice's own stored discount. */
export function storedDiscount(row: InvoiceRow): Discount | null {
  return row.discountKind === null || row.discountValue === null
    ? null
    : { kind: row.discountKind, value: dec(row.discountValue).toString() };
}

/** The lines whose lab cost changes: set, changed, cleared, or dropped with the line. */
function labChanges(lines: readonly PricedLine[], existing: readonly LineRow[]) {
  const changes: { doctorMemberId: string; cleared: boolean }[] = [];
  const kept = new Set<string>();
  for (const l of lines) {
    const old = l.id === undefined ? undefined : existing.find((e) => e.id === l.id);
    if (old) kept.add(old.id);
    const before = old?.labCostMinor ?? null;
    if (l.labCostMinor !== before) {
      changes.push({ doctorMemberId: l.doctorMemberId, cleared: l.labCostMinor === null });
    }
  }
  for (const e of existing) {
    if (!kept.has(e.id) && e.labCostMinor !== null) {
      changes.push({ doctorMemberId: e.doctorMemberId, cleared: true });
    }
  }
  return changes;
}

/** 403 `own_line` for a doctor's own line; then one `billing.lab_cost_set` row per change. */
export async function checkLabCosts(
  tx: Tx,
  who: Who,
  reach: Reach,
  input: {
    row: InvoiceRow;
    lines: readonly PricedLine[];
    existing: readonly LineRow[];
    currency: Currency;
    requestId: string;
  },
): Promise<void> {
  const changes = labChanges(input.lines, input.existing);
  if (reach.me !== null && changes.some((c) => c.doctorMemberId === reach.me)) {
    throw new ApiError(403, 'own_line');
  }
  for (const c of changes) {
    await auditInvoice(tx, who.scope, {
      requestId: input.requestId,
      targetId: input.row.id,
      event: 'billing.lab_cost_set',
      data: { currency: input.currency, cleared: c.cleared },
    });
  }
}

export function mayDiscount(who: Who, branchId: string): boolean {
  return who.permissions.holdsIn(who.principal, 'billing.discount.above_limit', branchId);
}

export function aboveLimit(limitPct: string): ApiError {
  const error = new ApiError(403, 'discount_above_limit');
  error.figures = { limitPct };
  return error;
}

/** 403 for a treatment charged below its price by more than the clinic's limit, unless they may. */
export async function assertPriced(
  tx: Tx,
  who: Who,
  branchId: string,
  { asked, price }: { readonly asked: bigint; readonly price: bigint },
): Promise<void> {
  if (asked >= price) return;
  const { discountLimitPct } = await billingValues(tx, who.scope.tenantId);
  const share = dec(price - asked)
    .times(100)
    .dividedBy(dec(price));
  if (share.greaterThan(dec(discountLimitPct)) && !mayDiscount(who, branchId)) {
    throw aboveLimit(discountLimitPct);
  }
}

type Approval = Pick<InvoiceRow, 'discountReasonCode' | 'discountApprovedBy' | 'discountPct'>;

/**
 * The approval columns for a discount of `share`: none within the limit; above it, the
 * permission and a reason code. The audit row is written for a share or a reason the invoice did
 * not already hold approved (a save that keeps an approved discount adds none).
 */
export async function discountApproval(
  tx: Tx,
  who: Who,
  input: {
    row: InvoiceRow;
    share: Decimal;
    reasonCode: DiscountReasonCode | null;
    currency: Currency;
    requestId: string;
  },
): Promise<Approval> {
  const { row, share } = input;
  const values = await billingValues(tx, who.scope.tenantId);
  const discountPct = share.toString();
  if (!share.greaterThan(dec(values.discountLimitPct))) {
    return { discountReasonCode: null, discountApprovedBy: null, discountPct };
  }
  if (!mayDiscount(who, row.branchId)) throw aboveLimit(values.discountLimitPct);
  const reasonCode = input.reasonCode;
  if (reasonCode === null) throw invalid('body.discountReasonCode', 'reason_required');
  const held =
    row.discountApprovedBy !== null &&
    row.discountReasonCode === reasonCode &&
    new Decimal(row.discountPct).equals(share);
  if (held) {
    return {
      discountReasonCode: reasonCode,
      discountApprovedBy: row.discountApprovedBy,
      discountPct,
    };
  }
  await auditInvoice(tx, who.scope, {
    requestId: input.requestId,
    targetId: row.id,
    event: 'billing.discount_above_limit',
    data: { reasonCode, currency: input.currency },
  });
  return { discountReasonCode: reasonCode, discountApprovedBy: who.scope.userId, discountPct };
}

/**
 * At issue and on a currency change: a share above today's limit stands only when the discount
 * was approved with a reason (the clinic may have lowered its limit since the save); else 403,
 * and the draft is saved again with a reason by a member who may.
 */
export async function assertApproved(
  tx: Tx,
  who: Who,
  row: InvoiceRow,
  share: Decimal,
): Promise<void> {
  const values = await billingValues(tx, who.scope.tenantId);
  if (!share.greaterThan(dec(values.discountLimitPct))) return;
  // A currency change moves the share by a rounding at most; the approval of the discount stands.
  if (row.discountApprovedBy === null) throw aboveLimit(values.discountLimitPct);
}
