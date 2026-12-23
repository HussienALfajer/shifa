// Public surface of the clinical module: other code imports from here, never from its files.
export { ClinicalModule } from './clinical.module.ts';
export { appointmentVisits } from './queue-visits.ts';
export { openVisitForAppointment } from './visit-open.ts';
export type { VitalRangeVersions } from './vital-ranges.ts';
