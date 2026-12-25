// Fixtures of «التقارير» (slice A-08-07; drawing `A08Report`, approved 2026-12-23): a draft of each
// kind for the patient of a07-visit-support.ts, whose chart records an allergy to penicillin, and a
// server that keeps what is saved as the real one does. Typed from the generated client and parsed
// with the contracts by a08-contract.test.ts. Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';
import { leaveOf, missingFields, reportTemplate } from '@shifa/clinical-templates/report';
import { AID } from './a04-support.ts';
import { at } from './a05-board-support.ts';
import { one, openPage } from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { type A07Role, a07Api, VISIT_ID, visit } from './a07-visit-support.ts';
import { documentApi, IMAGES, paper } from './a08-documents-support.ts';
import { issued } from './a08-prescription-support.ts';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type Draft = Schemas['ReportDraft'];
export type ReportRead = Schemas['ReportPage'];
type Kind = Draft['kind'];
type SaveRequestOf = Schemas['SaveReportRequest'];

export const REPORT_ID = AID(900);
export const REPORT_PATIENT = visit().patient.id;
const CHART = `/patients/${REPORT_PATIENT}`;
export const REPORT_PAGE = `${CHART}/reports/${REPORT_ID}`;
export const NEW_PAGE = `${CHART}/reports/new`;
export const REPORT_API = `/api/clinical/reports/${REPORT_ID}`;
export const REPORT_ISSUE_API = `${REPORT_API}/issue`;
export const START_REPORT_API = `/api/clinical/patients/${REPORT_PATIENT}/reports`;
export const REPORT_ALERTS_API = `/api/clinical/patients/${REPORT_PATIENT}/alerts`;
export const TODAY = '2026-12-03';

export const PENICILLIN_ITEM: Draft['prefill']['allergies'][number] = {
  historyItemId: AID(720),
  agent: 'بنسلين',
  text: 'بنسلين: طفح (شديدة)',
  revision: 1,
};
export const ASPIRIN_ITEM: Draft['prefill']['allergies'][number] = {
  historyItemId: AID(721),
  agent: 'أسبرين',
  text: 'أسبرين: ضيق تنفس (شديدة)',
  revision: 1,
};

export const prefill = (extra: Partial<Draft['prefill']> = {}): Draft['prefill'] => {
  const allergies = extra.allergies ?? [PENICILLIN_ITEM];
  return {
    sections: [
      { linkId: 'chief_complaint', text: 'ألم في الحلق منذ يومين.' },
      { linkId: 'examination', text: 'احتقان في البلعوم.' },
      { linkId: 'plan', text: 'راحة وسوائل.' },
    ],
    diagnoses: ['التهاب البلعوم الحاد'],
    medications: ['وارفارين: حبة مساءً'],
    allergyState: 'recorded',
    diagnosesText: 'التهاب البلعوم الحاد',
    medicationsText: 'وارفارين: حبة مساءً',
    allergiesText: allergies.map((a) => a.text).join('\n'),
    ...extra,
    allergies,
  };
};

const START: Readonly<Record<Kind, Record<string, string>>> = {
  sick_leave: { leave_start: TODAY },
  medical_report: { addressee: 'من يهمّه الأمر' },
  referral: {
    medications: prefill().medicationsText,
    allergies: prefill().allergiesText,
  },
};

export const answers = (said: Record<string, string>): Draft['answers'] =>
  Object.entries(said).map(([linkId, text]) => ({ linkId, text }));

/** A draft as the server answers it over `said`; `extra` wins. */
export function report(
  kind: Kind,
  said: Record<string, string> = {},
  extra: Partial<Draft> = {},
): Draft {
  const { url, version } = reportTemplate(kind);
  const written = answers({ ...START[kind], ...said }).filter((a) => a.text !== '');
  const template = { url, version };
  const offered = extra.prefill ?? prefill();
  const leave = kind === 'sick_leave' ? leaveOf(written) : null;
  const letter = written.find((a) => a.linkId === 'allergies')?.text ?? '';
  const omitted = offered.allergies.filter((a) => !letter.includes(a.agent)).map((a) => a.agent);
  const warnings: Draft['warnings'] = [];
  if (leave !== null && leave.from < TODAY)
    warnings.push({ key: 'starts_before_issue', agents: [] });
  if (kind === 'referral' && omitted.length > 0)
    warnings.push({ key: 'allergy_omitted', agents: omitted });
  return {
    id: REPORT_ID,
    kind,
    patientId: REPORT_PATIENT,
    visit: { id: VISIT_ID, day: TODAY, own: true },
    template,
    answers: written,
    prefill: offered,
    customFields: [],
    leave,
    overlaps: [],
    warnings,
    missing: missingFields({ template, answers: written }),
    replaces: null,
    version: 2,
    updatedAt: at('10:44'),
    allowed: ['edit_report', 'issue_report', 'discard_report'],
    ...extra,
  };
}

export function reportRead(shown: Draft, extra: Partial<ReportRead> = {}): ReportRead {
  return {
    report: shown,
    patient: visit().patient,
    alerts: visit().alerts,
    page: paper({
      kind: shown.kind,
      content: { lines: [], advice: null },
      report: {
        template: shown.template,
        answers: shown.answers,
        visitDay: shown.visit?.day ?? null,
        ownVisit: true,
        leave: shown.leave,
      },
      layout: { ...paper().layout, paper: 'a4' },
      template: { url: `shifa:print/${shown.kind.replace('_', '-')}`, version: 1 },
    }),
    images: IMAGES,
    signing: { default: 'hand', imageAvailable: true },
    appDefault: true,
    account: 'none',
    ...extra,
  };
}

export const REPORT_HEAD = (kind: Kind, extra: Partial<Schemas['IssuedDocument']> = {}) =>
  issued({
    id: AID(910),
    kind,
    number: '2026-000200',
    storedCopy: 'ready',
    allowed: ['cancel_document', 'replace_document', 'print_document'],
    ...extra,
  });

export interface ReportServer {
  api: FakeApi;
  /** As the server holds it; a test may change it as another device, or the chart, would. */
  held: { report: Draft; alerts: Schemas['PatientAlerts']['alerts'] };
  saves: () => SaveRequestOf[];
  issues: () => Schemas['IssueReportRequest'][];
}

/** The routes of a report's page over a draft kept as it is saved. */
export function reportServer(
  shown: Draft,
  extra: Partial<ReportRead> = {},
  role: A07Role = 'doctor',
): ReportServer {
  const api = a07Api(role);
  const held = { report: shown, alerts: visit().alerts };
  const { kind } = shown;
  const head = REPORT_HEAD(kind);
  api.answers[REPORT_API] = (body) => {
    if (body === undefined) return json(200, reportRead(held.report, extra));
    const sent = body as SaveRequestOf;
    if (sent.expectVersion !== held.report.version)
      return errorAnswer(409, 'stale', { reportDraft: held.report });
    const said = Object.fromEntries(sent.answers.map((a) => [a.linkId, a.text]));
    const { overlaps, replaces, prefill: offered, visit: from } = held.report;
    const empty = Object.fromEntries(Object.keys(START[kind]).map((k) => [k, '']));
    held.report = report(
      kind,
      { ...empty, ...said },
      { overlaps, replaces, prefill: offered, visit: from, version: held.report.version + 1 },
    );
    return json(200, held.report);
  };
  api.answers[REPORT_ALERTS_API] = () =>
    json(200, { patient: visit().patient, alerts: held.alerts });
  api.answers[REPORT_ISSUE_API] = () => json(200, head);
  api.answers[`${documentApi(head.id)}/prints`] = () =>
    json(200, {
      page: { ...reportRead(held.report).page, number: head.number },
      images: IMAGES,
      printedAt: new Date().toISOString(),
    });
  api.answers['/api/me/report-addressees'] = () => json(200, { items: ['د. ريم الأحمد'] });
  api.answers['/api/clinical/report-wording'] = () =>
    json(200, { items: [], listState: { state: 'hidden', version: null } });
  return {
    api,
    held,
    saves: () => (api.bodies[REPORT_API] ?? []) as SaveRequestOf[],
    issues: () => (api.bodies[REPORT_ISSUE_API] ?? []) as Schemas['IssueReportRequest'][],
  };
}

export const reportPage = () => one('[data-testid="report"]');
export const saveStateOf = () => reportPage().dataset['state'];
export const savedReport = () => until(() => saveStateOf() === 'saved', 'the report to be saved');
export const shownBy = (id: string) => document.querySelector(`[data-testid="${id}"]`) !== null;
export const wordsOf = (id: string) => one(`[data-testid="${id}"]`).textContent;

export async function openReport(server: ReportServer): Promise<ReportServer> {
  await openPage(server.api, REPORT_PAGE);
  await until(() => shownBy('report'), 'the report');
  return server;
}
