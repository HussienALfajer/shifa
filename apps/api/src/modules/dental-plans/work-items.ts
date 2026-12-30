// A plan after some of its treatments were done, or taken back (B-02-07): the day of each, its next
// version, and its draft without what is settled. Its answers stay as they are.
import type { Tx } from '@shifa/db';
import { reconciled } from './plan-lines.ts';
import { changeItems, changePlan, type KeptPlan, plansById, plansOfItems } from './plans-store.ts';

/** `items`: the day each was done, or null; those of no plan here are nobody's. */
export async function writeDone(
  tx: Tx,
  plans: readonly KeptPlan[],
  items: ReadonlyMap<string, string | null>,
  at: Date,
): Promise<void> {
  for (const { row, items: before, draft } of plans) {
    // What a plan dropped stays as it was, whatever work still names it.
    const isWritten = (id: string) =>
      items.has(id) && before.some((i) => i.id === id && i.droppedAt === null);
    const after = before.map((i) => ({
      ...i,
      doneOn: isWritten(i.id) ? (items.get(i.id) ?? null) : i.doneOn,
    }));
    const changed = after.filter((i, n) => i.doneOn !== before[n]?.doneOn);
    if (changed.length === 0) continue;
    for (const [doneOn, of] of Map.groupBy(changed, (i) => i.doneOn)) {
      await changeItems(
        tx,
        row.id,
        of.map((i) => i.id),
        { doneOn },
      );
    }
    if (!draft) {
      await changePlan(tx, row, at, {});
      continue;
    }
    // Read again: what its invoices have of it was written before this.
    const [now] = await plansById(tx, row.id);
    if (!now) throw new Error('a plan held and not found');
    await changePlan(tx, row, at, { draft: reconciled(draft, before, now.items) });
  }
}

/**
 * No invoice has these treatments any more: one the patient never said yes to waits again, so it comes
 * back to a draft that was made while it was settled. Left out of it, the next offer would drop it.
 */
export async function waitAgain(tx: Tx, itemIds: readonly string[], at: Date): Promise<void> {
  const found = await plansOfItems(tx, itemIds);
  const plans = new Map([...found.values()].map(({ plan }) => [plan.row.id, plan]));
  for (const { row, items, draft } of plans.values()) {
    if (!draft || row.stoppedAt !== null) continue;
    const before = items.map((i) =>
      itemIds.includes(i.id) && i.charged === null
        ? { ...i, charged: { invoiceId: '', by: 'visit' as const } }
        : i,
    );
    const next = reconciled(draft, before, items);
    if (next && next.items.length > draft.items.length)
      await changePlan(tx, row, at, { draft: next });
  }
}
