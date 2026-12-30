// Fixtures of «السجل السريري» and «التاريخ المرضي» (slice A-07-13; drawings `A07Chart` and
// `A07History`, approved 2026-12-16): the chart of a03-support's Reem with visits, a file, a
// problem, medications, a trend and a history of every type. Typed from the generated client and
// parsed with the contracts by a07-chart.contract.test.ts. Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { type Chart, chart, DOCTOR, EDITOR, ID, OLD_DOCTOR, patientsApi } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { openPage } from './a05d-support.ts';
import { GASTRITIS, ofList, PROBLEM } from './a07-diagnosis-support.ts';
import { a07Session } from './a07-visit-support.ts';
import { type FakeApi, json } from './support.ts';

export type Alert = Schemas['AlertChip'];
export type Summary = Schemas['ChartSummary'];
export type Timeline = Schemas['ChartTimeline'];
export type Item = Schemas['HistoryItem'];
export type History = Schemas['PatientHistory'];
type ChartVisit = Schemas['ChartVisit'];

export const PATIENT = ID(43);
export const CHART_PAGE = `/patients/${PATIENT}`;
const API = `/api/clinical/patients/${PATIENT}`;
export const ALERTS_API = `${API}/alerts`;
export const SUMMARY_API = `${API}/summary`;
export const TIMELINE_API = `${API}/timeline`;
export const HISTORY_API = `${API}/history`;
export const HISTORY = `/clinical/patients/${PATIENT}/history`;
export const itemPath = (item: Item, end = '') => `/clinical/history/${item.id}${end}`;
export const ALLERGENS_API = '/api/clinical/lists/allergens';

const ME = { memberId: ID(51), name: `د. ${DOCTOR.display}` };
const OTHER = { memberId: ID(52), name: `د. ${OLD_DOCTOR.display}` };
export const AIDE = EDITOR.display;
export const DOCTORS_HERE = [ME, OTHER];

export function chartVisit(n: number, extra: Partial<ChartVisit> = {}): ChartVisit {
  return {
    visitId: AID(800 + n),
    at: `2026-12-${String(20 - n).padStart(2, '0')}T07:40:00.000Z`,
    visitType: 'كشفية',
    doctorMemberId: ME.memberId,
    doctorName: ME.name,
    state: 'signed',
    hasAddenda: false,
    diagnosisLabel: 'التهاب البلعوم الحاد',
    diagnosisCount: 1,
    fromFileNumber: null,
    ...extra,
  };
}
export const visitItem = (visit: ChartVisit): Timeline['items'][number] => ({
  kind: 'visit',
  at: visit.at,
  visit,
  attachment: null,
  document: null,
  consent: null,
  drugs: [],
});

export const DRAFT = chartVisit(1, { state: 'draft', diagnosisLabel: null, diagnosisCount: 0 });
export const SIGNED = chartVisit(4, { hasAddenda: true, diagnosisCount: 3 });
export const OLD_VISIT = chartVisit(2, {
  at: '2026-09-02T08:15:00.000Z',
  doctorMemberId: OTHER.memberId,
  doctorName: OTHER.name,
  visitType: 'مراجعة',
});

export const PAPER: Schemas['AttachmentSummary'] = {
  id: AID(820),
  type: 'lab_result',
  paperDate: '2026-11-28',
  visitId: null,
  fileName: 'cbc.pdf',
  mime: 'application/pdf',
  size: 120_000,
  pages: 2,
  width: null,
  height: null,
  teeth: [],
  uploadedBy: { memberId: AID(821), name: AIDE },
  uploadedAt: '2026-12-02T09:05:00.000Z',
  afterSigning: true,
  fromFileNumber: null,
  hidden: null,
  allowed: [],
  version: 1,
};

export const paperItem = (extra: Partial<typeof PAPER> = {}): Timeline['items'][number] => ({
  kind: 'attachment',
  at: PAPER.uploadedAt,
  visit: null,
  attachment: { ...PAPER, ...extra },
  document: null,
  consent: null,
  drugs: [],
});

export const timeline = (extra: Partial<Timeline> = {}): Timeline => ({
  items: [visitItem(DRAFT), visitItem(SIGNED), paperItem(), visitItem(OLD_VISIT)],
  doctors: DOCTORS_HERE,
  next: null,
  ...extra,
});

export const trend = (
  vital: Schemas['VitalTrend']['vital'],
  values: readonly string[],
  extra: Partial<Schemas['VitalTrend']> = {},
): Schemas['VitalTrend'] => {
  const high = extra.high === undefined ? null : Number(extra.high);
  return {
    vital,
    points: values.map((value, i) => ({
      takenAt: `2026-${String(9 + i).padStart(2, '0')}-05T08:00:00.000Z`,
      value,
      mark: high !== null && Number(value) > high ? 'high' : high === null ? null : 'normal',
    })),
    low: null,
    high: null,
    ...extra,
  };
};
export const TRENDS = [
  trend('systolic', ['126', '142', '131'], { low: '90', high: '129' }),
  trend('diastolic', ['80', '91', '84'], { low: '60', high: '84' }),
  trend('weight', ['64.0']),
];

export const summary = (extra: Partial<Summary> = {}): Summary => ({
  problems: [PROBLEM],
  medications: [
    {
      historyItemId: AID(843),
      name: 'وارفارين',
      dose: 'حبة مساءً',
      anticoagulant: true,
      source: 'clinic',
      documentId: null,
    },
    {
      historyItemId: AID(844),
      name: 'فيتامين د',
      dose: null,
      anticoagulant: false,
      source: 'self_reported',
      documentId: null,
    },
  ],
  lastVisits: [DRAFT, SIGNED, OLD_VISIT],
  vitalsTrend: TRENDS,
  reviewedHistory: { on: '2026-12-05', byName: ME.name },
  allowed: ['resolve_problem', 'edit_history'],
  teeth: null,
  ...extra,
});

const BLANK: Omit<Item, 'id' | 'type'> = {
  agent: null,
  reaction: null,
  severity: null,
  disease: null,
  sinceYear: null,
  name: null,
  dose: null,
  anticoagulant: null,
  year: null,
  text: null,
  expectedDate: null,
  flagged: false,
  source: 'clinic',
  recordedByName: ME.name,
  recordedAt: '2026-10-05T09:00:00.000Z',
  confirmed: null,
  ended: null,
  alsoFrom: [],
  revisions: 0,
  allowed: ['edit_history', 'end_history'],
  version: 1,
};
export const historyItem = (n: number, type: Item['type'], extra: Partial<Item>): Item => ({
  ...BLANK,
  id: AID(840 + n),
  type,
  ...extra,
});

export const PENICILLIN = historyItem(1, 'allergy', {
  agent: 'بنسلين',
  reaction: 'طفح',
  severity: 'severe',
});
export const CHRONIC = historyItem(2, 'chronic', {
  disease: ofList(GASTRITIS),
  sinceYear: 2019,
  alsoFrom: [
    {
      source: 'clinic',
      recordedByName: OTHER.name,
      recordedAt: '2025-03-01T08:00:00.000Z',
      fileNumber: 1043,
    },
  ],
});
export const WARFARIN = historyItem(3, 'medication', {
  name: 'وارفارين',
  dose: 'حبة مساءً',
  anticoagulant: true,
  revisions: 1,
  version: 2,
});
export const VITAMIN = historyItem(4, 'medication', {
  name: 'فيتامين د',
  anticoagulant: false,
  source: 'self_reported',
  recordedByName: null,
  allowed: ['edit_history', 'end_history', 'confirm_self_reported'],
});
export const APPENDIX = historyItem(5, 'surgery', { name: 'استئصال زائدة', year: 2008 });
export const FATHER_HEART = historyItem(6, 'family', { text: 'الأب: جلطة قلبية بعمر مبكر' });
export const PREGNANCY = historyItem(7, 'pregnancy', { expectedDate: '2027-04-02' });
export const OLD_PILL = historyItem(8, 'medication', {
  name: 'أوميبرازول',
  anticoagulant: false,
  allowed: [],
  ended: { on: '2026-06-01', reason: 'انتهى العلاج', byName: ME.name },
});

export const history = (extra: Partial<History> = {}): History => ({
  patientId: PATIENT,
  noKnownAllergy: null,
  items: [PENICILLIN, CHRONIC, WARFARIN, VITAMIN, APPENDIX, FATHER_HEART, PREGNANCY, OLD_PILL],
  reviewed: { on: '2026-12-05', byName: ME.name },
  patientSays: null,
  allowed: ['edit_history', 'mark_reviewed'],
  ...extra,
});

export const NONE_KNOWN: Schemas['NoKnownAllergyResult'] = {
  noKnownAllergy: { since: '2026-12-23', byName: ME.name },
};
export const REVIEWED: Schemas['HistoryReviewResult'] = {
  reviewed: { on: '2026-12-23', byName: ME.name },
};
const { agent, reaction, severity, disease, sinceYear, name, year } = WARFARIN;
const said = { agent, reaction, severity, disease, sinceYear, name, year, anticoagulant: true };
const same = { ...said, text: null, expectedDate: null, flagged: false };
/** What `WARFARIN` was, newest first. */
export const REVISIONS: Schemas['HistoryRevisions'] = {
  revisions: [
    { ...same, dose: 'حبة مساءً', at: '2026-11-01T09:00:00.000Z', byName: null },
    { ...same, dose: 'نصف حبة', at: '2026-10-05T09:00:00.000Z', byName: AIDE },
  ],
};
export const BRIEF: Schemas['VisitBrief'] = {
  visitId: SIGNED.visitId,
  chiefComplaint: 'ألم في الحلق',
  diagnoses: ['التهاب البلعوم الحاد', 'حمّى'],
  vitals: null,
};
export const NOTHING = history({ items: [], reviewed: null });

export const CHIP: Alert = {
  kind: 'allergy',
  severity: 'critical',
  label: 'بنسلين',
  detail: 'طفح',
  source: 'clinic',
  historyItemId: PENICILLIN.id,
};
export const NOT_RECORDED: Alert = {
  kind: 'allergy_not_recorded',
  severity: 'none',
  label: null,
  detail: null,
  source: null,
  historyItemId: null,
};

export const alerts = (list: Alert[] = [CHIP]): Schemas['PatientAlerts'] => {
  const shown = chart();
  return {
    patient: {
      id: shown.id,
      displayName: shown.displayName,
      fileNumber: shown.fileNumber,
      sex: 'female',
      age: { years: 34, months: null, estimated: false },
      ageBand: 'adult',
      mergedInto: null,
    },
    alerts: list,
  };
};

export type ChartRole = 'doctor' | 'assistant' | 'support' | 'owner' | 'receptionist';

function sessionOf(role: ChartRole): SessionView | null {
  if (role === 'owner' || role === 'receptionist') return patientsApi(role).session;
  const session = a07Session(role);
  // Its appointments tab is A-04's, with its own tests.
  const permissions = session.permissions.filter((key) => key !== 'appointments.view');
  return { ...session, permissions: [...new Set([...permissions, 'patients.view'])] };
}

/** The clinical reads of the chart answered. */
export function answerRecord(api: FakeApi): FakeApi {
  api.answers[ALERTS_API] = () => json(200, alerts());
  api.answers[SUMMARY_API] = () => json(200, summary());
  api.answers[TIMELINE_API] = () => json(200, timeline());
  api.answers[HISTORY_API] = () => json(200, history());
  return api;
}

export function recordApi(role: ChartRole = 'doctor', shown: Partial<Chart> = {}): FakeApi {
  const api = answerRecord(patientsApi(role === 'support' ? 'owner' : role));
  api.session = sessionOf(role);
  api.answers[`/api/patients/${PATIENT}`] = () => json(200, chart(shown));
  api.answers[ALLERGENS_API] = () =>
    json(200, {
      state: 'live',
      items: [
        { id: 'penicillin', nameAr: 'بنسلين', nameEn: 'Penicillin' },
        { id: 'aspirin', nameAr: 'أسبرين', nameEn: 'Aspirin' },
      ],
    });
  return api;
}

/** «التاريخ المرضي» of the chart, holding `shown`. */
export async function openHistory(shown: History = history(), role: ChartRole = 'doctor') {
  const api = recordApi(role);
  api.answers[HISTORY_API] = () => json(200, shown);
  await openPage(api, `${CHART_PAGE}?tab=history`);
  return api;
}

/** The clinical reads and writes asked for, in order. */
export const clinicalCalls = (api: FakeApi) => api.calls.filter((c) => c.includes('/api/clinical'));
