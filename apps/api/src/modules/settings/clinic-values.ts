// The clinic's own values of declared keys through the cascade, for another module's settings
// screen (slice A-06-02: billing): read at the organization, and written at the organization as
// the clinic's member the route allowed, refused under a lock (409 `setting_locked`, nothing
// written). In the clinic's own context (shifa_app, the caller's transaction). Production's
// definitions always.
import { settingValue, type Tx } from '@shifa/db';
import { sql } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { PRODUCTION_SETTINGS, type SettingDefinition } from './catalogue.ts';
import { resolveSetting, writeRefusal } from './resolve.ts';
import { platformRows, scopedValues, tenantRows } from './sources.ts';
import { clinicPlan, lockSettingWrites } from './store.ts';

function definitionOf(key: string): SettingDefinition {
  const definition = PRODUCTION_SETTINGS.find((d) => d.key === key);
  if (!definition) throw new Error(`setting ${key} is not declared`);
  return definition;
}

async function valuesOf(tx: Tx, tenantId: string, key: string) {
  const planType = await clinicPlan(tx, tenantId);
  if (!planType) throw new Error('clinic row not visible in its own scope');
  return scopedValues(key, await platformRows(tx, key), await tenantRows(tx, key), { planType });
}

/** The effective values of `keys` for the clinic (organization and above). */
export async function clinicValues(
  tx: Tx,
  tenantId: string,
  keys: readonly string[],
): Promise<Map<string, unknown>> {
  const values = new Map<string, unknown>();
  for (const key of keys) {
    values.set(key, resolveSetting(definitionOf(key), await valuesOf(tx, tenantId, key)).value);
  }
  return values;
}

/**
 * Writes the clinic's own value of `key` (409 `setting_locked` under a lock). Returns the value it
 * replaced, or null when the effective value was already `value` (nothing written).
 */
export async function writeClinicValue(
  tx: Tx,
  input: { tenantId: string; userId: string; key: string; value: string | number | boolean },
): Promise<{ before: unknown } | null> {
  await lockSettingWrites(tx, input.tenantId, input.key);
  const definition = definitionOf(input.key);
  const values = await valuesOf(tx, input.tenantId, input.key);
  const before = resolveSetting(definition, values).value;
  if (before === input.value) return null;
  const refusal = writeRefusal(definition, values, 'organization', input.value);
  if (refusal === 'locked') throw new ApiError(409, 'setting_locked');
  if (refusal !== null) throw new Error(`clinic setting write refused: ${refusal}`);
  await tx
    .insert(settingValue)
    .values({
      tenantId: input.tenantId,
      scope: 'organization',
      scopeId: null,
      key: input.key,
      value: input.value,
      setBy: input.userId,
    })
    .onConflictDoUpdate({
      target: [settingValue.tenantId, settingValue.scope, settingValue.scopeId, settingValue.key],
      set: { value: input.value, setBy: input.userId, setAt: sql`now()` },
    });
  return { before };
}
