// Public surface of the settings module: other code imports from here, never from its files.

export { branchValues, writeBranchValue } from './branch-values.ts';
export {
  assertSettingKeysKnown,
  BILLING_KEYS,
  IDLE_MINUTES_KEY,
  InvalidSettingError,
  MY_PATIENTS_ONLY_KEY,
  PRODUCTION_SETTINGS,
  QUEUE_TICKET_LABEL_KEY,
  QUEUE_TICKET_WIDTH_KEY,
  SETTING_CATALOGUE,
  SETTING_SCOPES,
  SettingCatalogue,
  type SettingDefinition,
  type SettingScope,
  UNSIGNED_AFTER_HOURS_KEY,
} from './catalogue.ts';
export { clinicValues, writeClinicValue } from './clinic-values.ts';
export { idleMinutesInClinic, idleMinutesOfOwnClinics, idleSettingInClinic } from './idle.ts';
export { myPatientsOnlyInClinic } from './my-patients.ts';
export {
  heldLock,
  type Resolution,
  resolveSetting,
  resolveWithLocks,
  type ScopedValue,
  type WriteRefusal,
  writeRefusal,
} from './resolve.ts';
export { SettingsModule } from './settings.module.ts';
