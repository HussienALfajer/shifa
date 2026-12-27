// Public surface of the clinical module: other code imports from here, never from its files.
export { shownPapersOf } from './app-paper-counts.ts';
export { type AppPaper, AppPapers } from './app-papers.ts';
export { ClinicalModule } from './clinical.module.ts';
export { seenAmong, visitWritten } from './left-visits.ts';
export { appDay } from './patient-app.ts';
export { appointmentVisits } from './queue-visits.ts';
export {
  endSharing,
  type HealthAnswers as ToldAnswers,
  type SharingRow,
  sharingsOf,
  ToldByPatient,
} from './told-by-patient.ts';
export { unbookedFollowUps } from './unbooked-follow-ups.ts';
export { lateVisits, ownWaiting, unsignedCounts } from './unsigned.ts';
export { signalInvoiceVisit } from './visit-invoices.ts';
export { openVisitForAppointment } from './visit-open.ts';
