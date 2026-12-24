// One feature of a clinic read inside the caller's own transaction (A-09-02: a paper's opt-in QR, a
// WhatsApp event without a person), for code that holds a `tx` and no EntitlementsPort. The same
// resolution as the port, from the rows as they are now.
import { type Tx, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { EntitlementCatalogue } from './catalogue.ts';
import { resolveKey } from './resolve.ts';
import { loadSources } from './sources.ts';

export async function featureOn(
  tx: Tx,
  tenantId: string,
  key: string,
  now: Date,
): Promise<boolean> {
  const [own] = await tx.select({ type: tenant.type }).from(tenant).where(eq(tenant.id, tenantId));
  if (!own) return false;
  const all = await loadSources(tx, own.type);
  const plan = all.planValues[key];
  return (
    resolveKey(
      new EntitlementCatalogue([{ key, kind: 'feature', description: key }]),
      key,
      {
        planValues: plan === undefined ? {} : { [key]: plan },
        addons: all.addons.filter((a) => a.key === key),
        overrides: all.overrides.filter((o) => o.key === key),
      },
      now,
    ) === true
  );
}
