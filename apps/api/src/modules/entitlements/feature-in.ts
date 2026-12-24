// Whether a clinic holds one feature, asked inside a transaction that is already the clinic's
// (A-10-03): work that has no session behind it (a paired screen's read) or that is in the middle
// of a write cannot take the cached port, which opens a transaction of its own. The same
// resolution, over the one key's rows. The key must be a feature of the production catalogue.
import {
  addon,
  branch,
  planFeature,
  type Tx,
  tenant,
  tenantAddon,
  tenantOverride,
} from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { EntitlementCatalogue, PRODUCTION_ENTITLEMENTS } from './catalogue.ts';
import { resolveKey } from './resolve.ts';

type FeatureKey = Extract<(typeof PRODUCTION_ENTITLEMENTS)[number], { kind: 'feature' }>['key'];

const CATALOGUE = new EntitlementCatalogue(PRODUCTION_ENTITLEMENTS);

/** `branchId`: any branch of the clinic; false for one the clinic does not hold. */
export async function featureIn(
  tx: Tx,
  branchId: string,
  key: FeatureKey,
  now: Date,
): Promise<boolean> {
  const plan = await tx
    .select({ value: planFeature.value })
    .from(branch)
    .innerJoin(tenant, eq(tenant.id, branch.tenantId))
    .leftJoin(planFeature, and(eq(planFeature.planType, tenant.type), eq(planFeature.key, key)))
    .where(eq(branch.id, branchId));
  if (plan.length === 0) return false;
  const addons = await tx
    .select({ key: addon.key, mode: addon.mode, value: addon.value })
    .from(tenantAddon)
    .innerJoin(addon, eq(addon.id, tenantAddon.addonId))
    .where(eq(addon.key, key));
  const overrides = await tx
    .select({
      key: tenantOverride.key,
      value: tenantOverride.value,
      expiresAt: tenantOverride.expiresAt,
    })
    .from(tenantOverride)
    .where(eq(tenantOverride.key, key));
  const value = plan[0]?.value ?? null;
  const planValues = value === null ? {} : { [key]: value };
  return resolveKey(CATALOGUE, key, { planValues, addons, overrides }, now) === true;
}
