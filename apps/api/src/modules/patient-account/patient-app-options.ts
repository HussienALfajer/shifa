// What the platform says of the patient app (slice A-11b-04): read once at start-up from PATIENT_APP_*
// (config/patient-app.ts) and handed to who needs it.
import type { PatientAppConfig } from '../../config/patient-app.ts';

/** Injection token of the app's PatientAppConfig. */
export const PATIENT_APP_OPTIONS = Symbol('PATIENT_APP_OPTIONS');
export type { PatientAppConfig };
