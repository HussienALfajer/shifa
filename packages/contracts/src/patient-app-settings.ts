// «تطبيق المريض» in the clinic's settings (spec A-11b criteria 21, 24, 56; slice A-11b-03; the screen
// contract's `A11bAppSettings` row). `clinic.settings.manage`: the owner; a support session reads.
// A kind holds for papers issued from now on. `nearDefault` and `selfCheckIn` are kept here and take
// effect with A-11b-04.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { CalendarDate } from './patient-input.ts';

export const PATIENT_APP_DEFAULTS = {
  kinds: { prescription: true, sickLeave: true, medicalReport: true, referral: true },
  nearDefault: 3,
  selfCheckIn: false,
} as const;

/** The distances offered. */
export const NEAR_TURNS = [2, 3, 5, 10] as const;

/** Whether a paper of each kind appears to the patient by itself when it is issued. */
export const PatientAppKinds = z
  .object({
    prescription: z.boolean(),
    sickLeave: z.boolean(),
    medicalReport: z.boolean(),
    referral: z.boolean(),
  })
  .meta({ id: 'PatientAppKinds' });
export type PatientAppKinds = z.infer<typeof PatientAppKinds>;

const fields = {
  kinds: PatientAppKinds,
  /** «اقترب دورك»: how many turns ahead, until the patient chooses their own. */
  nearDefault: z
    .int()
    .min(2)
    .max(10)
    .refine((turns) => NEAR_TURNS.some((n) => n === turns)),
  /** «سجّل وصولك من هاتفك», by the code on the branch's waiting-room screen. */
  selfCheckIn: z.boolean(),
};

export const PatientAppBranch = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'PatientAppBranch' });

export const PatientAppSettings = z
  .object({
    ...fields,
    /** Papers issued before this day start hidden; null: the app has not begun, so all do. */
    appSince: CalendarDate.nullable(),
    /** Active branches without a waiting-room screen: nobody arrives by phone there. */
    branches: z.array(PatientAppBranch),
    /** 0 before the first save: the values are the defaults. */
    version: z.int().min(0),
  })
  .meta({ id: 'PatientAppSettings' });
export type PatientAppSettings = z.infer<typeof PatientAppSettings>;

export const SavePatientAppRequest = z
  .strictObject({ commandId: z.uuid(), ...fields, expectVersion: z.int().min(0) })
  .meta({ id: 'SavePatientAppRequest' });
export type SavePatientAppRequest = z.infer<typeof SavePatientAppRequest>;

export const patientAppSettingsGet = defineContract({
  operationId: 'patientAppSettingsGet',
  method: 'GET',
  path: '/settings/patient-app',
  summary: 'What the clinic’s patients see by themselves in the app',
  responses: { 200: PatientAppSettings },
});

export const patientAppSettingsSave = defineContract({
  operationId: 'patientAppSettingsSave',
  method: 'PUT',
  path: '/settings/patient-app',
  summary: 'Save the patient app’s settings over the version they were read at',
  // 409 `stale` (who changed them and when).
  request: { body: SavePatientAppRequest },
  responses: { 200: PatientAppSettings, 409: ErrorEnvelope },
});
