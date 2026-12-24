// The clinic behind the report pages (slice A-12-05): its members with the reports' keys, the rows
// behind a figure, the home, the files, and a fake API that answers with them
// (a12-reporting-support.ts holds the nine reports).
import type { Schemas } from '@shifa/api-client-ts';
import type { ReportFile, SessionView } from '@shifa/contracts';
import { context, MY_CLINICS, SHAHBA_NAME, sessionAs } from './a06-support.ts';
import {
  at,
  col,
  count,
  DOC_A,
  DOC_B,
  DOCTOR_A,
  DOCTOR_B,
  figure,
  ID,
  m,
  money,
  NOW,
  PATIENT_1,
  PATIENT_2,
  REPORTS,
  REVENUE,
  SHAHBA,
  TENANT,
} from './a12-reporting-support.ts';
import { type FakeApi, fakeApi, json } from './support.ts';

type Rows = Schemas['ReportRows'];
type Row = Schemas['ReportRow'];

const moneyRow = (n: number, extra: Partial<Row> = {}, amount = money('2500')): Row => ({
  id: ID(80 + n),
  at: at('10:00', '2026-11-05'),
  cells: [
    { text: `2026-0000${String(n)}` },
    { text: PATIENT_1 },
    { text: DOCTOR_A },
    { text: SHAHBA_NAME },
    amount,
  ],
  own: null,
  link: null,
  installment: null,
  ...extra,
});
export const ROWS: Rows = {
  columns: [
    ...['number', 'patient', 'doctor', 'branch'].map((k) => col(k, 'text', false)),
    col('amount', 'money', false),
  ],
  items: [
    moneyRow(1, { link: { kind: 'invoice', id: ID(91) } }),
    moneyRow(2, { own: m('32500000', 'SYP') }, money('-1500')),
  ],
  total: money('1234567'),
  count: 57,
  nextCursor: 'next',
};
export const MORE_ROWS: Rows = { ...ROWS, items: [moneyRow(3)], nextCursor: null };

export const UNBOOKED_ROWS: Rows = {
  columns: ['patient', 'doctor', 'branch'].map((k) => col(k, 'text', false)),
  items: [
    {
      id: ID(95),
      at: at('09:00', '2026-11-29'),
      cells: [{ text: PATIENT_2 }, { text: DOCTOR_A }, { text: SHAHBA_NAME }],
      own: null,
      link: { kind: 'patient', id: ID(96) },
      installment: null,
    },
  ],
  total: count(6),
  count: 6,
  nextCursor: null,
};

export const HOME: Schemas['ReportsHome'] = {
  month: '2026-11',
  currency: 'USD',
  cards: [
    {
      key: 'revenue',
      figure: figure('collected', money('998877'), {
        previous: money('1100000'),
        changePct: '-9.2',
      }),
      series: [],
    },
    { key: 'receivables', figure: figure('total', money('99900')), series: [] },
    { key: 'installments', figure: figure('remaining', money('88800')), series: [] },
    { key: 'appointments', figure: figure('noShowRate', { percent: '17.5' }), series: [] },
  ],
  statements: null,
  attention: [
    { key: 'overdue', count: 9, amount: m('88800'), report: 'installments' },
    { key: 'unapproved', count: 2, amount: null, report: null },
    { key: 'session_difference', count: 1, amount: null, report: 'sessions' },
    { key: 'unbooked', count: 6, amount: null, report: 'follow_ups' },
  ],
  generatedAt: NOW,
  timeZone: 'Asia/Damascus',
};

export const file = (n: number, extra: Partial<ReportFile> = {}): ReportFile => ({
  id: ID(20 + n),
  reportKey: 'revenue',
  format: 'xlsx',
  filters: REVENUE.filters,
  state: 'ready',
  rows: 57,
  bytes: 184_320,
  createdAt: at('10:30'),
  expiresAt: at('10:31', '2026-12-03'),
  ...extra,
});

export type Member = 'owner' | 'accountant' | 'receptionist' | 'doctor' | 'assistant' | 'support';
const KEYS: Record<Member, readonly string[]> = {
  owner: ['reports.finance', 'reports.activity', 'reports.export', 'patients.manage'],
  accountant: ['reports.finance', 'reports.export'],
  receptionist: [],
  doctor: ['reports.activity', 'billing.view'],
  assistant: [],
  support: ['reports.finance', 'reports.activity', 'reports.export'],
};

export function memberAs(member: Member): SessionView {
  const session = sessionAs(
    member === 'doctor' ? 'assistant' : member,
    member === 'support' ? null : SHAHBA,
  );
  return {
    ...session,
    ...(member === 'doctor'
      ? { roles: [{ role: 'doctor', tenantId: TENANT, branchId: null }] }
      : {}),
    permissions: [...session.permissions, ...KEYS[member]],
  };
}

export const REPORTS_API = '/api/reports';

/** The clinic with every report answered as its fixture. */
export function reportsApi(member: Member = 'owner'): FakeApi {
  const api = fakeApi(memberAs(member));
  const support = member === 'support';
  api.answers['/api/me/clinics'] = () => json(200, support ? { clinics: [] } : MY_CLINICS);
  api.answers['/api/branches'] = () =>
    json(200, { active: MY_CLINICS.clinics[0]?.branches ?? [], archived: [] });
  api.answers['/api/billing/context'] = () => json(200, context());
  api.answers['/api/patients/doctors'] = () =>
    json(200, {
      doctors: [
        { memberId: DOC_A, name: DOCTOR_A },
        { memberId: DOC_B, name: DOCTOR_B },
      ],
    });
  api.answers[REPORTS_API] = () => json(200, HOME);
  api.answers[`${REPORTS_API}/files`] = () => json(200, { items: [] });
  for (const [key, report] of Object.entries(REPORTS)) {
    api.answers[`${REPORTS_API}/${key}`] = () => json(200, report);
    api.answers[`${REPORTS_API}/${key}/rows`] = (_body, url) =>
      json(
        200,
        key === 'follow_ups'
          ? UNBOOKED_ROWS
          : url.searchParams.get('cursor') === 'next'
            ? MORE_ROWS
            : ROWS,
      );
  }
  return api;
}

/** The query of each time `path` was asked for, in order. */
export const asked = (api: FakeApi, path: string): Record<string, string>[] =>
  api.requested.flatMap((r) => {
    const url = new URL(r, 'http://shell.test');
    return url.pathname === `/api${path}` ? [Object.fromEntries(url.searchParams)] : [];
  });
