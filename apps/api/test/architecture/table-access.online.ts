// What the patients module reaches of files, messages and booking online (A-07-08, A-09-03, A-11a-04), for
// table-access.test.ts: merging two charts, and joining the chart an online booking made.

export const MERGED_LATER: Readonly<Record<string, string>> = {
  uploadSession: 'a merge moves the other chart’s uploads to the kept chart (A-07-08)',
  message: 'a merge moves the other chart’s messages to the kept chart (A-09-03)',
  chartLink: 'joining and merging charts moves an account’s link to the kept chart (A-11a 40)',
  onlineChart: 'a chart made by an online booking, until it is joined or kept (A-11a 40)',
  receipt: 'read: a chart with a receipt is not joined away without a merge (A-11a 40)',
};

/** What a merge of two charts writes in the tables of other modules. */
export const MERGED_WRITES: Readonly<Record<string, string>> = {
  appointment:
    'the merge step of `appointment_patient_fk` sets the kept chart on the other chart’s appointments (A-03 criterion 8)',
  appointmentEvent: 'the merge step writes a `moved_chart` line per moved appointment (A-04-05)',
  invoice: 'the merge step of `invoice_patient_fk` moves them to the kept chart (A-03-08)',
  patientCreditEntry:
    'the merge step of `patient_credit_entry_patient_fk` writes the `merged_out` and `merged_in` rows (A-06-07)',
  visit: 'the merge step of `visit_patient_fk` moves them to the kept chart (A-07-02)',
  chartProblem: 'the merge step of `chart_problem_patient_fk` moves them (A-07-04)',
  historyItem: 'the merge step of `history_item_patient_fk` moves and combines them (A-07-05)',
  uploadSession: 'the merge step of `upload_session_patient_fk` moves them (A-07-08)',
  attachment: 'the merge step of `attachment_patient_fk` moves them (A-07-09)',
  clinicalDocument: 'the merge step of `clinical_document_patient_fk` moves them (A-08-03)',
  dentalPlan: 'the merge step of `dental_plan_patient_fk` moves them (B-02-02)',
  dentalConsent: 'the merge step of `dental_consent_patient_fk` moves them (B-02-09)',
  reportDraft: 'the merge step of `report_draft_patient_fk` moves them (A-08-05)',
  historyItemRevision: 'the same step keeps what an item was before «تنبيه» joined it (A-07-05)',
  toothMerge: 'after the visits have moved, it keeps which one’s teeth were whose (B-01-03)',
  patientRelease: 'after the visits, the mouth a patient has goes with its chart (B-01-06)',
  patientReleaseVersion: 'the same step takes the other of two back (B-01-06)',
  message: 'the merge step of `message_patient_fk` moves them (A-09-03)',
  chartLink:
    'the merge step of `chart_link_patient_fk`, joining a chart, and a phone that changed (A-11a-04)',
  onlineChart: 'the merge step of `online_chart_patient_fk`, and joining a chart (A-11a-04)',
};
