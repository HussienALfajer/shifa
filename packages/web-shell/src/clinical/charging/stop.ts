// What a stop with reductions shows while it is chosen (slice B-02-08; spec B-02b criteria 17–21): which
// treatments can leave, and which rows of the schedule are paid. The amounts are the server's.
import type { Schemas } from '@shifa/api-client-ts';
import type { AnyItem } from '../plans/draft.ts';
import type { PlanAccount } from './plan-account.ts';

export type StopPreview = Schemas['StopPreview'];

/** What waits: also what the patient refused after it was charged. */
export const mayLeave = ({ state, charged }: AnyItem): boolean =>
  state !== 'done' && state !== 'cancelled' && (state !== 'declined' || Boolean(charged));

export interface CutRow {
  readonly key: string;
  /** Null: the down payment. */
  readonly dueDate: string | null;
  /** Its place among the installments of its invoice, the first 1. */
  readonly n: number;
  readonly before: Schemas['Money'];
  readonly after: Schemas['Money'];
  readonly isPaid: boolean;
}
/** The schedule of each invoice, its first money on its first row. */
export function cutRows(
  { schedule }: StopPreview,
  account: PlanAccount | undefined,
): (readonly [invoiceId: string, rows: readonly CutRow[]])[] {
  return [...Map.groupBy(schedule, (r) => r.invoiceId)].map(([invoiceId, rows]) => {
    let left = BigInt(account?.invoices.find((i) => i.id === invoiceId)?.paid.minor ?? 0);
    let n = 0;
    const own = rows.map(({ dueDate, before, after }, at): CutRow => {
      if (dueDate !== null) n += 1;
      const amount = BigInt(after.minor);
      const isPaid = amount > 0n && left >= amount;
      left = left > amount ? left - amount : 0n;
      return { key: `${invoiceId}-${String(at)}`, dueDate, n, before, after, isPaid };
    });
    return [invoiceId, own];
  });
}

/** Whether a payment came between two previews of the same treatments. */
export const wasPaid = (before: StopPreview, now: StopPreview): boolean =>
  now.parts.some(
    (p) => p.paid.minor !== before.parts.find((b) => b.currency === p.currency)?.paid.minor,
  );
