// «سعر جديد أثناء الانقطاع» judged once (spec A-06 criterion 48; screen contract "One notice per
// result"): the first pull that answers after a sync says which rates the branch holds, and each
// billing result keeps whether its command saw an older one. A rate entered later that day, with
// the connection back, says nothing about the outage.
import { BILLING_COMMANDS } from './after-sync-billing.ts';
import { readBilling } from './billing-store.ts';
import type { OfflineDb } from './store.ts';

/** Judges the results not judged yet against the rates just pulled; whether there was any. */
export async function judgeRates(db: OfflineDb): Promise<boolean> {
  const held = await readBilling(db);
  if (held === null) return false;
  const current = new Set(held.rates.rates.flatMap((t) => (t.current ? [t.current.id] : [])));
  const tx = db.transaction('results', 'readwrite');
  let judged = false;
  for (const row of await tx.store.getAll()) {
    if (row.newerRate !== undefined || !BILLING_COMMANDS.has(row.command.type)) continue;
    const seen = row.command.payload.ratesSeen ?? [];
    await tx.store.put({ ...row, newerRate: seen.some((r) => !current.has(r.rateId)) });
    judged = true;
  }
  await tx.done;
  return judged;
}
