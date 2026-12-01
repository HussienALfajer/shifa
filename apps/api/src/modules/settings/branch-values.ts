// A branch's own values of declared keys through the cascade (spec A-05 criterion 29; slice
// A-05-03: the queue's ticket width and label): read with the time of the branch's last save of
// any of them, and written at branch scope as the clinic's owner, refused under a lock (409
// `setting_locked`, nothing written). In the clinic's own context (shifa_app, the caller's
// transaction). Production's definitions always.
import { settingValue, type Tx } from '@shifa/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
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

async function valuesOf(tx: Tx, tenantId: string, branchId: string, key: string) {
  const planType = await clinicPlan(tx, tenantId);
  if (!planType) throw new Error('clinic row not visible in its own scope');
  return scopedValues(key, await platformRows(tx, key), await tenantRows(tx, key), {
    planType,
    branchId,
  });
}

/** The effective values of `keys` in the branch, and when the branch last saved any of them. */
export async function branchValues(
  tx: Tx,
  tenantId: string,
  branchId: string,
  keys: readonly string[],
): Promise<{ values: Map<string, unknown>; savedAt: Date | null }> {
  const values = new Map<string, unknown>();
  for (const key of keys) {
    values.set(
      key,
      resolveSetting(definitionOf(key), await valuesOf(tx, tenantId, branchId, key)).value,
    );
  }
  const [last] = await tx
    .select({ at: sql<Date | null>`max(${settingValue.setAt})` })
    .from(settingValue)
    .where(
      and(
        eq(settingValue.scope, 'branch'),
        eq(settingValue.scopeId, branchId),
        inArray(settingValue.key, [...keys]),
      ),
    );
  return { values, savedAt: last?.at ? new Date(last.at) : null };
}

/** Writes the branch's own value of `key` at `at` (409 `setting_locked` under a lock). */
export async function writeBranchValue(
  tx: Tx,
  input: {
    tenantId: string;
    userId: string;
    branchId: string;
    key: string;
    value: string;
    at: Date;
  },
): Promise<void> {
  await lockSettingWrites(tx, input.tenantId, input.key);
  const definition = definitionOf(input.key);
  const values = await valuesOf(tx, input.tenantId, input.branchId, input.key);
  const refusal = writeRefusal(definition, values, 'branch', input.value);
  if (refusal === 'locked') throw new ApiError(409, 'setting_locked');
  if (refusal !== null) throw new Error(`branch setting write refused: ${refusal}`);
  await tx
    .insert(settingValue)
    .values({
      tenantId: input.tenantId,
      scope: 'branch',
      scopeId: input.branchId,
      key: input.key,
      value: input.value,
      setBy: input.userId,
      setAt: input.at,
    })
    .onConflictDoUpdate({
      target: [settingValue.tenantId, settingValue.scope, settingValue.scopeId, settingValue.key],
      set: { value: input.value, setBy: input.userId, setAt: input.at },
    });
}
