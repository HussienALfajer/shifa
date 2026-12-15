// The installment plan's rows (slice A-06-11b; drawing `A06Plan`; criterion 19, gap 21, improvement
// 11), in minor units of the invoice's currency, never floats. A new plan starts with a down payment
// today and three monthly installments splitting what is left (the remainder on the down payment);
// an edit keeps what was paid locked. The rows must add up to the plan's total: what was left when
// the plan was first made, as the server checks it (`plan_sum_mismatch`).
import type { Invoice } from '../invoice-data.ts';
import { wireMinor } from '../pay/amounts.ts';

export interface PlanRow {
  key: string;
  kind: 'down' | 'installment';
  /** `YYYY-MM-DD` in the branch's zone. */
  dueDate: string;
  /** Null: the field is empty or zero. */
  minor: bigint | null;
  /** Reached by a payment, even in part: sent back unchanged, never edited (as the server keeps it). */
  locked: boolean;
}

/** `2026-12-11` plus `n` months, the day kept or the month's last day. */
export function addMonths(day: string, n: number): string {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

let seq = 0;
const key = () => `row-${String((seq += 1))}`;

/** What the rows must add up to. */
export function planTarget(inv: Invoice): bigint {
  const plan = inv.plan;
  if (plan === null) return wireMinor(inv.totals.balance.minor);
  return plan.installments.reduce(
    (sum, i) => sum + wireMinor(i.amount.minor),
    wireMinor(plan.downPayment.amount.minor),
  );
}

/** The rows a new plan starts with, or the plan's own rows to edit. */
export function startRows(inv: Invoice, today: string): PlanRow[] {
  const plan = inv.plan;
  if (plan !== null) {
    // Payments since the plan was made fill the down payment first: what was paid before it is
    // the invoice's total less the plan's.
    const paidSince =
      wireMinor(inv.totals.paid.minor) - (wireMinor(inv.totals.total.minor) - planTarget(inv));
    return [
      {
        key: key(),
        kind: 'down',
        dueDate: today,
        minor: wireMinor(plan.downPayment.amount.minor),
        locked: plan.downPayment.paidReceiptId !== null || paidSince > 0n,
      },
      ...plan.installments.map((i) => ({
        key: key(),
        kind: 'installment' as const,
        dueDate: i.dueDate,
        minor: wireMinor(i.amount.minor),
        locked: i.state === 'paid' || wireMinor(i.paid.minor) > 0n,
      })),
    ];
  }
  const target = planTarget(inv);
  const share = target / 4n;
  return [0, 1, 2, 3].map((n) => ({
    key: key(),
    kind: n === 0 ? ('down' as const) : ('installment' as const),
    dueDate: addMonths(today, n),
    minor: n === 0 ? target - share * 3n : share,
    locked: false,
  }));
}

/** A new installment a month after the last row. */
export function addRow(rows: readonly PlanRow[], today: string): PlanRow[] {
  const last = rows.at(-1)?.dueDate ?? today;
  return [
    ...rows,
    { key: key(), kind: 'installment', dueDate: addMonths(last, 1), minor: null, locked: false },
  ];
}

/**
 * «توزيع الباقي بالتساوي شهريًا» (improvement 11): what the down payment and the paid rows leave,
 * spread over the open installments a month apart, the remainder on the first.
 */
export function spread(rows: readonly PlanRow[], target: bigint, today: string): PlanRow[] {
  const open = rows.filter((r) => r.kind === 'installment' && !r.locked);
  if (open.length === 0) return [...rows];
  const fixed = rows
    .filter((r) => r.kind === 'down' || r.locked)
    .reduce((sum, r) => sum + (r.minor ?? 0n), 0n);
  const left = target - fixed;
  if (left <= 0n) return [...rows];
  const share = left / BigInt(open.length);
  const extra = left - share * BigInt(open.length);
  const anchor = rows.filter((r) => r.locked || r.kind === 'down').at(-1)?.dueDate ?? today;
  const start = anchor < today ? today : anchor;
  let n = 0;
  return rows.map((r) => {
    if (r.kind !== 'installment' || r.locked) return r;
    n += 1;
    return { ...r, minor: n === 1 ? share + extra : share, dueDate: addMonths(start, n) };
  });
}

export type PlanCheck =
  | { state: 'ok'; sum: bigint }
  | { state: 'short' | 'over'; sum: bigint; by: bigint }
  | { state: 'empty'; sum: bigint };

/** Do the rows add up? An installment with no amount never does. */
export function checkRows(rows: readonly PlanRow[], target: bigint): PlanCheck {
  const sum = rows.reduce((s, r) => s + (r.minor ?? 0n), 0n);
  if (rows.some((r) => r.kind === 'installment' && r.minor === null)) {
    return { state: 'empty', sum };
  }
  if (sum === target) return { state: 'ok', sum };
  return sum < target
    ? { state: 'short', sum, by: target - sum }
    : { state: 'over', sum, by: sum - target };
}

/** The body of `PUT /billing/invoices/:id/plan`, without `expectVersion`. */
export function planBody(rows: readonly PlanRow[]) {
  const down = rows.find((r) => r.kind === 'down');
  return {
    downPayment: (down?.minor ?? 0n).toString(),
    installments: rows
      .filter((r) => r.kind === 'installment')
      .map((r) => ({ dueDate: r.dueDate, amount: (r.minor ?? 0n).toString() })),
  };
}
