// The clinical module's tables and reads for table-access.test.ts (spec A-07; slice A-07-02
// first), kept beside it as table-access.billing.ts is.

/** The tables the clinical module owns. */
const CLINICAL_OWNED: readonly string[] = [
  // A-07-02: visits, their note by section, the texts a save replaced, kept command ids
  'visit',
  'visitSection',
  'visitSectionRevision',
  'clinicalCommand',
  // A-07-03: vitals, the values a correction replaced, the clinic's ranges and settings version
  'vitalSet',
  'vitalSetRevision',
  'vitalRange',
  'clinicalSetup',
  // A-07-04: diagnoses, what a change or a removal replaced, the problem list, favourites
  'visitDiagnosis',
  'visitDiagnosisRevision',
  'chartProblem',
  'doctorDiagnosisFavourite',
  // A-07-05: the chart's history, what a change replaced, its reviews
  'historyItem',
  'historyItemRevision',
  'historyReview',
  // A-07-06: follow-ups booked from a visit; a doctor's own phrases and the platform's they hid
  'visitFollowUp',
  'doctorPhrase',
  'doctorHiddenPhrase',
  // A-07-07: what a visit was signed with, its addenda and their notice to its doctor
  'visitService',
  'visitObservation',
  'visitCondition',
  'visitAddendum',
  'visitAddendumNotice',
  // A-07-09: the files attached to a chart (the files themselves are the files module's)
  'attachment',
  // A-08-02: the clinic's own drugs, a doctor's favourite ones
  'clinicDrug',
  'doctorDrugFavourite',
  // A-08-03: prescriptions, what was issued and its numbers, a doctor's own templates
  'prescription',
  'prescriptionLine',
  'prescriptionTemplate',
  'clinicalDocument',
  'documentCounter',
  // A-08-04: a document's prints and the PDF kept with it
  'documentPrint',
  'documentPdf',
  // A-08-05: report drafts, a doctor's plan bundles and their uses on a visit
  'reportDraft',
  'planBundle',
  'planBundleApplication',
  // A-09-03: when the patient should come again, booked or not
  'visitFollowUpPlan',
  // A-11b-03: what the patient sees of a document, a file or a summary, and the owner's settings
  'patientRelease',
  'patientReleaseVersion',
  'patientAppSetup',
  // B-01-02: the dental chart's events, a member's favourites bar on it
  'toothEvent',
  'dentalFavourite',
  // B-01-03: which chart a visit's teeth came from
  'toothMerge',
  'auditEvent',
];

/** The tables the dental plans own (B-02-02): plans, what was offered, what the patient said. */
const OWNED_BY_PLANS: readonly string[] = [
  'dentalPlan',
  'dentalPlanItem',
  'dentalOffer',
  'dentalOfferItem',
  'dentalAnswer',
  'dentalAnswerItem',
  // B-02-04: what came from the app, and which appointment was booked for which treatment
  'dentalAppAnswer',
  'dentalItemBooking',
  // B-02-07: what was done, its records, what charges it, what waits to be reviewed
  'dentalDone',
  'dentalDoneRecord',
  'dentalCharge',
  'dentalReview',
  // B-02-09: the clinic's texts, consents and what they name, and works done without one
  'consentText',
  'dentalConsent',
  'dentalConsentItem',
  'dentalDoneConsent',
  'auditEvent',
];

export const DENTAL_PLANS_EXCEPTIONS: Readonly<Record<string, string>> = {
  membership: 'read: a plan, an answer and who followed it up are named (B-02a criteria 4, 12, 20)',
  tenant: 'read: the plan in the patient’s app names its clinic (B-02a criterion 17)',
  branch: 'read: an offer ends with its last day in the zone of its branch (B-02a criterion 9)',
  invoice:
    'read: which plans wait for an invoice to be paid, so that its currency stays on (B-02b criterion 13)',
  clinicalDocument: 'read: a consent says the number of its paper (B-02c criterion 8)',
  attachment:
    'read: a consent signed on paper holds while its photo is not hidden (B-02c criterion 9)',
  visit:
    'read: which work of a chart is done, for what a consent still covers (B-02c criterion 11)',
};
/** The two modules of the clinical side, by what they own. */
export const CLINICAL_SIDE_OWNED = { clinical: CLINICAL_OWNED, 'dental-plans': OWNED_BY_PLANS };

/** The clinical tables a chart merge of the patients module moves, each with its reason. */
export const MERGED_CLINICAL: Readonly<Record<string, string>> = {
  visit: 'a merge moves the other chart’s visits to the kept chart (A-03 criterion 8, A-07-02)',
  chartProblem:
    'a merge moves the other chart’s problem list to the kept chart (A-07-04) and combines those alike (A-07-05)',
  historyItem:
    'a merge moves the other chart’s history to the kept chart and combines items alike (A-07-05)',
  historyItemRevision: 'a merge that adds «تنبيه» to a kept item keeps what it was (A-07-05)',
  attachment: 'a merge moves the other chart’s attachments to the kept chart (A-07-09)',
  patientRelease:
    'a merge moves the mouth the other chart’s patient has, or takes it back where the kept chart has one (B-01-06)',
  patientReleaseVersion: 'the version that takes it back (B-01-06)',
  clinicalDocument: 'a merge moves the other chart’s issued documents, as printed (A-08-03)',
  toothEvent: 'read: whether both charts have something on the teeth (B-01-03)',
  toothMerge: 'a merge keeps which visit’s teeth were whose (B-01-03)',
  dentalPlan: 'a merge moves the other chart’s dental plans to the kept chart (B-02-02)',
  dentalConsent: 'a merge moves the other chart’s consents, as signed (B-02-09)',
  reportDraft: 'a merge moves the other chart’s open reports to the kept chart (A-08-05)',
};

/** Tables the clinical module reads outside what it owns, each with its reason. */
export const CLINICAL_EXCEPTIONS: Readonly<Record<string, string>> = {
  membership: 'read: a visit names its doctor and whether they still work here (A-07 criterion 1)',
  appointment:
    'read: a follow-up a doctor set counts as booked once the patient has a later appointment with them (A-12 criterion 25); a tooth record says its visit was cancelled (B-01-02)',
  doctorProfile:
    'read: the dental chart is written in visits of a verified dentist (B-01a criterion 7)',
  tenant:
    'read: the patient app begins for a clinic no earlier than its first day (A-11b criterion 24)',
  branch: 'read: the app’s settings name the branches without a waiting-room screen (A-11b-03)',
  queueScreen: 'read: a branch has a screen when one is paired there (A-11b-03)',
};

/** What the print module reads outside its own tables (A-08-02). */
export const PRINT_EXCEPTIONS: Readonly<Record<string, string>> = {
  tenant: 'read: before the first save a clinic prints with its own name (A-08 criterion 51)',
  branch: 'read: each active branch has its own words on paper (A-08 criterion 28)',
  membership:
    'read: a doctor’s print profile is found by the member behind the user, named as in the team record (A-08 criterion 30)',
};
