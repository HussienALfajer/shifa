// Pure rules of a payment's allocation (spec A-06 criteria 16, 30; OD-201; slice A-06-06), exact in
// bigint minor units, no I/O:
// * a line's net due is its total less its share of the invoice's own discount (Σ line totals −
//   invoice total), shared in proportion by largest remainder (a tie to the first position);
// * an amount fills an invoice's lines in position order, each up to its net less what earlier
//   receipts gave it;
// * several invoices are worked out in the oldest one's currency: each balance converted at receive
//   rates (half-even to whole minor units); the amount applied settles them oldest first, and a
//   part goes back into its invoice's currency, never above its balance.
import { type Currency, convert, dec, type RateTable, toMinor } from '@shifa/money';

export interface PlanInvoice {
  id: string;
  currency: Currency;
  total: bigint;
  paid: bigint;
  /** In position order. */
  lines: readonly { id: string; total: bigint }[];
  /** What earlier receipts gave each line (line id → amount). */
  linePaid: ReadonlyMap<string, bigint>;
}

export interface LinePart {
  lineId: string;
  amount: bigint;
}

export interface InvoicePart {
  invoiceId: string;
  /** In the receipt's currency. */
  appliedIn: bigint;
  /** In the invoice's currency. */
  applied: bigint;
}

const RECEIVE = { from: 'receive', to: 'receive' } as const;

/** Each line's net due (line id → amount), adding up to the invoice total exactly. */
export function netOfLines(inv: PlanInvoice): Map<string, bigint> {
  const sum = inv.lines.reduce((s, l) => s + l.total, 0n);
  const discount = sum - inv.total;
  const nets = new Map<string, bigint>();
  if (discount <= 0n || sum === 0n) {
    for (const l of inv.lines) nets.set(l.id, l.total);
    return nets;
  }
  const shares = inv.lines.map((l, i) => {
    const raw = discount * l.total;
    return { i, floor: raw / sum, rest: raw % sum };
  });
  let left = discount - shares.reduce((s, x) => s + x.floor, 0n);
  const order = [...shares].sort((a, b) =>
    a.rest === b.rest ? a.i - b.i : a.rest > b.rest ? -1 : 1,
  );
  for (const s of order) {
    if (left === 0n) break;
    s.floor += 1n;
    left -= 1n;
  }
  for (const s of shares) {
    const line = inv.lines[s.i];
    if (line) nets.set(line.id, line.total - s.floor);
  }
  return nets;
}

/** `amount` of the invoice's currency spread over its lines in position order. */
export function allocateToLines(inv: PlanInvoice, amount: bigint): LinePart[] {
  const nets = netOfLines(inv);
  const parts: LinePart[] = [];
  let left = amount;
  for (const l of inv.lines) {
    if (left === 0n) break;
    const owed = (nets.get(l.id) ?? 0n) - (inv.linePaid.get(l.id) ?? 0n);
    if (owed <= 0n) continue;
    const take = left < owed ? left : owed;
    parts.push({ lineId: l.id, amount: take });
    left -= take;
  }
  if (left > 0n) throw new RangeError('amount above what the invoice owes');
  return parts;
}

/** The invoice's balance in `to` at receive rates, half-even to whole minor units. */
export function balanceIn(inv: PlanInvoice, to: Currency, table: RateTable): bigint {
  const balance = inv.total - inv.paid;
  if (inv.currency === to) return balance;
  return toMinor(convert(table, inv.currency, to, dec(balance), RECEIVE));
}

/** `applied` (in `to`) settling the invoices oldest first; each part also in its own currency. */
export function spreadOldestFirst(
  invoices: readonly PlanInvoice[],
  applied: bigint,
  to: Currency,
  table: RateTable,
): InvoicePart[] {
  let left = applied;
  return invoices.map((inv) => {
    const balance = inv.total - inv.paid;
    const owed = balanceIn(inv, to, table);
    const take = left < owed ? left : owed;
    left -= take;
    if (take === owed) return { invoiceId: inv.id, appliedIn: take, applied: balance };
    const back =
      inv.currency === to ? take : toMinor(convert(table, to, inv.currency, dec(take), RECEIVE));
    return { invoiceId: inv.id, appliedIn: take, applied: back < balance ? back : balance };
  });
}
