// A plan after some of its treatments were done, or taken back (B-02-07): the day of each, its next
// version, and its draft without what is settled. Its answers stay as they are.
import type { Tx } from '@shifa/db';
import { reconciled } from './plan-lines.ts';
import { changeItems, changePlan, type KeptPlan } from './plans-store.ts';

/** `items`: the day each was done, or null; those of no plan here are nobody's. */
export async function writeDone(
  tx: Tx,
  plans: readonly KeptPlan[],
  items: ReadonlyMap<string, string | null>,
  at: Date,
): Promise<void> {
  for (const { row, items: before, draft } of plans) {
    const after = before.map((i) => ({
      ...i,
      doneOn: items.has(i.id) ? (items.get(i.id) ?? null) : i.doneOn,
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
    await changePlan(tx, row, at, draft ? { draft: reconciled(draft, before, after) } : {});
  }
}
