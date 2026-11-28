// The clinic's own settings through the cascade (A-01a criterion 9, A-02 criterion 10; A-03-07):
// the owner reads the idle sign-out and "my patients only" with their source and lock, and changes
// either at the organization. Under a lock (the super admin's, or the platform's) the change
// answers 409 `setting_locked` and nothing is written (a request changing both writes neither).
// One audit row `clinic.settings_changed` per changed key, with key, scope, before and after.
import { Inject, Injectable } from '@nestjs/common';
import type { ClinicSettings, IdleMinutes, UpdateClinicSettingsRequest } from '@shifa/contracts';
import { auditEvent, type StoredSettingValue, settingValue, type Tx } from '@shifa/db';
import { sql } from 'drizzle-orm';
import type { z } from 'zod';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  IDLE_MINUTES_KEY,
  MY_PATIENTS_ONLY_KEY,
  SETTING_CATALOGUE,
  type SettingCatalogue,
} from './catalogue.ts';
import { type Resolution, resolveSetting, resolveWithLocks, writeRefusal } from './resolve.ts';
import { platformRows, scopedValues, tenantRows } from './sources.ts';
import { clinicPlan, lockSettingWrites } from './store.ts';

type Idle = z.infer<typeof IdleMinutes>;
interface Change {
  key: string;
  value: Idle | boolean;
}

@Injectable()
export class ClinicSettingsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(SETTING_CATALOGUE) private readonly catalogue: SettingCatalogue,
  ) {}

  read(scope: RequestScope): Promise<ClinicSettings> {
    return this.tenants.run(scope, (tx) => this.#view(tx, scope.tenantId));
  }

  update(
    scope: RequestScope,
    body: UpdateClinicSettingsRequest,
    requestId: string,
  ): Promise<ClinicSettings> {
    const changes: Change[] = [
      ...(body.idleMinutes === undefined
        ? []
        : [{ key: IDLE_MINUTES_KEY, value: body.idleMinutes }]),
      ...(body.myPatientsOnly === undefined
        ? []
        : [{ key: MY_PATIENTS_ONLY_KEY, value: body.myPatientsOnly }]),
    ];
    return this.tenants.run(scope, async (tx) => {
      const befores: unknown[] = [];
      for (const { key, value } of changes) {
        await lockSettingWrites(tx, scope.tenantId, key);
        const definition = this.catalogue.get(key);
        const values = await this.#values(tx, scope.tenantId, key);
        const refusal = writeRefusal(definition, values, 'organization', value);
        if (refusal === 'locked') throw new ApiError(409, 'setting_locked');
        // The contract allows only valid values, and both keys are the organization's.
        if (refusal !== null) throw new Error(`clinic setting write refused: ${refusal}`);
        befores.push(resolveSetting(definition, values).value);
      }
      for (const [i, { key, value }] of changes.entries()) {
        await this.#write(tx, scope, key, value);
        await tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId: scope.tenantId,
          event: 'clinic.settings_changed',
          requestId,
          data: {
            ...(key === IDLE_MINUTES_KEY ? { idleMinutes: value } : {}),
            key,
            scope: 'organization',
            before: befores[i] as StoredSettingValue,
            after: value,
          },
        });
      }
      return this.#view(tx, scope.tenantId);
    });
  }

  async #write(tx: Tx, scope: RequestScope, key: string, value: Idle | boolean): Promise<void> {
    await tx
      .insert(settingValue)
      .values({
        tenantId: scope.tenantId,
        scope: 'organization',
        scopeId: null,
        key,
        value,
        setBy: scope.userId,
      })
      .onConflictDoUpdate({
        target: [settingValue.tenantId, settingValue.scope, settingValue.scopeId, settingValue.key],
        set: { value, setBy: scope.userId, setAt: sql`now()` },
      });
  }

  async #view(tx: Tx, tenantId: string): Promise<ClinicSettings> {
    const resolved = async (key: string): Promise<Resolution> =>
      resolveWithLocks(this.catalogue.get(key), await this.#values(tx, tenantId, key));
    const idle = await resolved(IDLE_MINUTES_KEY);
    const mine = await resolved(MY_PATIENTS_ONLY_KEY);
    return {
      idleMinutes: idle.value as Idle,
      source: idle.source,
      locked: idle.locked,
      myPatientsOnly: { value: mine.value === true, source: mine.source, locked: mine.locked },
    };
  }

  async #values(tx: Tx, tenantId: string, key: string) {
    const planType = await clinicPlan(tx, tenantId);
    if (!planType) throw new Error('clinic row not visible in its own scope');
    return scopedValues(key, await platformRows(tx, key), await tenantRows(tx, key), {
      planType,
    });
  }
}
