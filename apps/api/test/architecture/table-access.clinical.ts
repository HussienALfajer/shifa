// The clinical module's tables and reads for table-access.test.ts (spec A-07; slice A-07-02
// first), kept beside it as table-access.billing.ts is.

/** The tables the clinical module owns. */
export const CLINICAL_OWNED: readonly string[] = [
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
  'auditEvent',
];

/** Tables the clinical module reads outside what it owns, each with its reason. */
export const CLINICAL_EXCEPTIONS: Readonly<Record<string, string>> = {
  membership: 'read: a visit names its doctor and whether they still work here (A-07 criterion 1)',
};
