// "My patients only" through the cascade (spec A-03 criterion 11, OD-140; slice A-03-07): what
// the patients module reads, per request and with no cache, so the owner's change applies to the
// next request. In the clinic's own context (shifa_app, the caller's transaction). Production's
// definition always: tests add keys, never change this one.
import type { Tx } from '@shifa/db';
import { MY_PATIENTS_ONLY_KEY, PRODUCTION_SETTINGS, type SettingDefinition } from './catalogue.ts';
import { resolveSetting } from './resolve.ts';
import { platformRows, scopedValues, tenantRows } from './sources.ts';
import { clinicPlan } from './store.ts';

const MY_PATIENTS: SettingDefinition = (() => {
  const definition = PRODUCTION_SETTINGS.find((d) => d.key === MY_PATIENTS_ONLY_KEY);
  if (!definition) throw new Error('"my patients only" is not declared');
  return definition;
})();

/** True when "my patients only" is on in the clinic `tx` is inside. */
export async function myPatientsOnlyInClinic(tx: Tx, tenantId: string): Promise<boolean> {
  const planType = await clinicPlan(tx, tenantId);
  if (!planType) throw new Error('clinic row not visible in its own scope');
  const values = scopedValues(
    MY_PATIENTS_ONLY_KEY,
    await platformRows(tx, MY_PATIENTS_ONLY_KEY),
    await tenantRows(tx, MY_PATIENTS_ONLY_KEY),
    { planType },
  );
  return resolveSetting(MY_PATIENTS, values).value === true;
}
