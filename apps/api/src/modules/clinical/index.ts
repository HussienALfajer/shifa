// Public surface of the clinical module: other code imports from here, never from its files.
export { shownPapersOf } from './app-paper-counts.ts';
export { type AppPaper, AppPapers } from './app-papers.ts';
export {
  auditedRead,
  documentOpenedRow,
  keptRecord,
  plansViewRow,
  visibleRecord,
  writableRecord,
} from './chart-access.ts';
export { ClinicalModule } from './clinical.module.ts';
export { paperFrame, writeDocument } from './document-issue.ts';
export { DocumentPictures, picturesNow } from './document-paper.ts';
export { DocumentPdfs } from './document-pdfs.ts';
export { findDocument, numberOf } from './documents-store.ts';
export { seenAmong, visitWritten } from './left-visits.ts';
export { OFFERS_PORT, type OffersPort } from './offers-port.ts';
export { appDay } from './patient-app.ts';
export { appointmentVisits } from './queue-visits.ts';
export { DENTAL_PACK, isDentist } from './teeth-access.ts';
export { ageOn, mouthOfChart } from './teeth-mouth.ts';
export {
  endSharing,
  type HealthAnswers as ToldAnswers,
  type SharingRow,
  sharingsOf,
  ToldByPatient,
} from './told-by-patient.ts';
export { unbookedFollowUps } from './unbooked-follow-ups.ts';
export { lateVisits, ownWaiting, unsignedCounts } from './unsigned.ts';
export { type ClinicalWho, mayRead, mayWrite, rolesIn } from './visit-access.ts';
export { signalInvoiceVisit } from './visit-invoices.ts';
export { openVisitForAppointment } from './visit-open.ts';
export { auditVisit, heldCommand, keepCommand } from './visit-store.ts';
export { writeView } from './visit-view.ts';
