// What the patients module reaches of files, messages and booking online (A-07-08, A-09-03, A-11a-04), for
// table-access.test.ts: merging two charts, and joining the chart an online booking made.

export const MERGED_LATER: Readonly<Record<string, string>> = {
  uploadSession: 'a merge moves the other chart’s uploads to the kept chart (A-07-08)',
  message: 'a merge moves the other chart’s messages to the kept chart (A-09-03)',
  chartLink: 'joining and merging charts moves an account’s link to the kept chart (A-11a 40)',
  onlineChart: 'a chart made by an online booking, until it is joined or kept (A-11a 40)',
  receipt: 'read: a chart with a receipt is not joined away without a merge (A-11a 40)',
};

export const MERGED_LATER_WRITES: Readonly<Record<string, string>> = {
  message: 'the merge step of `message_patient_fk` moves them (A-09-03)',
  chartLink:
    'the merge step of `chart_link_patient_fk`, joining a chart, and a phone that changed (A-11a-04)',
  onlineChart: 'the merge step of `online_chart_patient_fk`, and joining a chart (A-11a-04)',
};
