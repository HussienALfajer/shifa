// Fixtures of the report pages (slice A-12-05; drawings `A12Home`, `A12Report`, `A12Files` on "Shifa
// Screens · Clinic web", approved 2026-12-24; screen contract A-12): an answer for each report, in the
// clinic of the A-06 pages (its members and their API: a12-reporting-api.ts). The totals are never the
// sum of their lines on purpose: a page that adds anything up shows another figure. Synthetic names
// only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import { createRandom, generatePersonName } from '@shifa/testing';
import { AZAZ, at, ID, NOW, SHAHBA, SHAHBA_NAME, TENANT } from './a06-support.ts';

export { AZAZ, at, ID, NOW, SHAHBA, TENANT };

export type Report = Schemas['Report'];
type Cell = Schemas['ReportCell'];
type Figure = Schemas['ReportFigure'];
type Column = Schemas['ReportColumn'];
type Group = Schemas['ReportGroup'];
type Key = Schemas['ReportKey'];
type Currency = Schemas['Money']['currency'];

const random = createRandom(2027_01_05);
const person = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};
export const DOCTOR_A = `د. ${person('male')}`;
export const DOCTOR_B = `د. ${person('female')}`;
export const PATIENT_1 = person('female');
export const PATIENT_2 = person('male');
export const CASHIER_1 = person('female');
export const CASHIER_2 = person('male');
export const APPROVER = person('male');
export const [DOC_A, DOC_B] = [ID(31), ID(32)];

export const m = (minor: string, currency: Currency = 'USD') => ({ minor, currency });
export const money = (minor: string, currency?: Currency): Cell => ({ money: m(minor, currency) });
export const count = (n: number): Cell => ({ count: n });

export const col = (key: string, type: Column['type'] = 'money', rows = true): Column => ({
  key,
  type,
  rows,
});
export const figure = (key: string, value: Cell, extra: Partial<Figure> = {}): Figure => ({
  key,
  value,
  own: value.money ? [value.money] : [],
  previous: null,
  changePct: null,
  rowsKey: key,
  ...extra,
});
const group = (
  key: string,
  label: string | null,
  values: Cell[],
  extra: Partial<Group> = {},
): Group => ({ key, label, values, rowsKey: null, installment: null, ...extra });

const LAST_MONTH = { from: '2026-11-01', to: '2026-11-30' };

function base(key: Key, extra: Partial<Report> = {}, filters: Partial<Report['filters']> = {}) {
  const groups = extra.groups ?? [];
  const report: Report = {
    key,
    filters: {
      period: 'last_month',
      ...LAST_MONTH,
      branchIds: [SHAHBA, AZAZ],
      memberIds: [],
      currency: 'USD',
      groupBy: null,
      basis: null,
      ...filters,
    },
    comparedTo: { from: '2026-10-01', to: '2026-10-31' },
    coverage: { branches: 2, ofBranches: 2 },
    figures: [],
    seriesKeys: [],
    series: [],
    columns: [],
    groups,
    rowCount: groups.length,
    unconverted: [],
    reconciliation: null,
    byWeekday: [],
    byLeadTime: [],
    doctorPayouts: null,
    generatedAt: NOW,
    timeZone: 'Asia/Damascus',
    allowed: ['export', 'call'],
    ...extra,
  };
  return report;
}

export const REVENUE = base(
  'revenue',
  {
    figures: [
      figure('issued', money('1234567'), { previous: money('1000000'), changePct: '23.5' }),
      figure('collected', money('998877'), {
        own: [m('500000'), m('6500000000', 'SYP')],
        previous: money('1100000'),
        changePct: '-9.2',
      }),
      figure('discounts', money('0'), { previous: money('0') }),
      figure('voided', money('4500'), { previous: money('4500'), changePct: '0' }),
      figure('received', money('1002003'), { own: [m('501000'), m('6600000000', 'SYP')] }),
    ],
    seriesKeys: ['issued', 'collected'],
    series: [
      { day: '2026-11-01', values: [money('100'), money('50')] },
      { day: '2026-11-02', values: [money('200'), money('80')] },
    ],
    columns: [col('issued'), col('collected')],
    groups: [
      group(DOC_A, DOCTOR_A, [money('400000'), money('300000')]),
      group(DOC_B, DOCTOR_B, [money('100000'), money('0')]),
    ],
    reconciliation: {
      received: m('1002003'),
      collected: m('998877'),
      creditAdded: m('5000'),
      creditUsed: m('1500'),
      creditRefunded: m('300'),
      rounding: m('-74'),
      difference: m('0'),
      ok: true,
    },
    doctorPayouts: m('77700'),
  },
  { groupBy: 'doctor' },
);

export const RECEIVABLES = base(
  'receivables',
  {
    comparedTo: null,
    figures: [
      figure('d0_30', money('10000')),
      figure('d31_60', money('20000')),
      figure('d61_90', money('0')),
      figure('d91_more', money('4000')),
      figure('total', money('99900')),
      figure('credit', money('700')),
    ],
    columns: ['d0_30', 'd31_60', 'd61_90', 'd91_more', 'total', 'credit'].map((k) => col(k)),
    groups: [
      group(`${ID(41)}:USD`, PATIENT_1, [
        money('10000'),
        money('0'),
        money('0'),
        money('4000'),
        money('14000'),
        money('0'),
      ]),
      group(`${ID(41)}:SYP`, PATIENT_1, [
        money('0', 'SYP'),
        money('900000000', 'SYP'),
        money('0', 'SYP'),
        money('0', 'SYP'),
        money('900000000', 'SYP'),
        money('0', 'SYP'),
      ]),
    ],
  },
  { period: 'today', from: null, to: null },
);

const PLAN_COLUMNS = [
  col('number', 'text', false),
  col('dueDate', 'date', false),
  col('remaining', 'money', false),
  col('due', 'money', false),
  col('paid', 'money', false),
];
export const PLAN_1 = ID(51);
export const PLAN_2 = ID(52);
const plan = (
  id: string,
  name: string,
  n: string,
  day: string,
  overdueDays: number,
  lastCall: Schemas['InstallmentCall'] | null,
): Group =>
  group(id, name, [{ text: n }, { date: day }, money('12500'), money('20000'), money('7500')], {
    rowsKey: `installment:${id}`,
    installment: { id, phone: '+963955000123', overdueDays, lastCall },
  });
export const INSTALLMENTS = base(
  'installments',
  {
    comparedTo: null,
    figures: [figure('remaining', money('88800')), figure('count', count(9))],
    columns: PLAN_COLUMNS,
    groups: [
      plan(PLAN_1, PATIENT_1, '2026-000011', '2026-10-23', 40, null),
      plan(PLAN_2, PATIENT_2, '2026-000012', '2026-11-29', 3, {
        result: 'promised',
        promisedOn: '2026-12-04',
        at: at('09:15', '2026-12-01'),
        byName: CASHIER_1,
      }),
    ],
  },
  { period: 'today', from: null, to: null, basis: 'overdue' },
);

export const EXPENSES = base(
  'expenses',
  {
    figures: [figure('expenses', money('55500'))],
    columns: [col('expenses')],
    groups: [group(ID(61), 'مواد', [money('30000')]), group(ID(62), 'كهرباء', [money('12000')])],
    doctorPayouts: m('77700'),
  },
  { groupBy: 'category' },
);

export const ROUNDING = base('rounding', {
  figures: [figure('rounding', money('-320')), figure('rateGain', money('1450'))],
  columns: [col('rounding'), col('rateGain')],
  groups: [group('SYP', null, [money('-300'), money('1400')])],
});

const drawer = (
  id: string,
  currency: Currency,
  cashier: string,
  expected: string,
  counted: string,
  difference: string,
  approver: string | null,
  late = 0,
): Group =>
  group(
    `${id}:${currency}`,
    cashier,
    [
      { date: '2026-11-12' },
      { text: SHAHBA_NAME },
      money(expected, currency),
      money(counted, currency),
      money(difference, currency),
      approver === null ? {} : { text: approver },
      count(late),
    ],
    { rowsKey: `session:${id}:${currency}` },
  );
export const [DRAWER_1, DRAWER_2, DRAWER_3] = [ID(71), ID(72), ID(73)];
export const SESSIONS = base('sessions', {
  figures: [
    figure('sessions', count(12)),
    figure('short', money('500')),
    figure('over', money('100')),
  ],
  columns: [
    col('countedOn', 'date', false),
    col('branch', 'text', false),
    col('expected', 'money', false),
    col('counted', 'money', false),
    col('difference'),
    col('approver', 'text', false),
    col('lateMovements', 'count', false),
  ],
  groups: [
    drawer(DRAWER_1, 'USD', CASHIER_1, '50000', '49500', '-500', APPROVER),
    drawer(DRAWER_1, 'SYP', CASHIER_1, '100000000', '100000000', '0', null),
    drawer(DRAWER_2, 'USD', CASHIER_2, '7000', '7000', '0', null),
    drawer(DRAWER_3, 'USD', CASHIER_2, '9000', '9100', '100', null, 1),
  ],
});

export const APPOINTMENTS = base(
  'appointments',
  {
    figures: [
      figure('booked', count(120), { previous: count(100), changePct: '20' }),
      figure('seen', count(80)),
      figure('cancelled', count(20)),
      figure('noShow', count(17)),
      figure('walkIns', count(9)),
      figure('noShowRate', { percent: '17.5' }, { previous: { percent: '15' }, rowsKey: null }),
    ],
    columns: [
      ...['booked', 'seen', 'cancelled', 'noShow', 'walkIns'].map((k) => col(k, 'count')),
      col('noShowRate', 'percent', false),
    ],
    groups: [
      group(DOC_A, DOCTOR_A, [
        count(60),
        count(40),
        count(10),
        count(10),
        count(4),
        { percent: '20' },
      ]),
    ],
    byWeekday: [
      { key: 'saturday', booked: 21, seen: 15, cancelled: 3, noShow: 3, noShowRate: '16.7' },
    ],
    byLeadTime: [
      { key: 'days_4_7', booked: 33, seen: 20, cancelled: 5, noShow: 8, noShowRate: '28.6' },
    ],
  },
  { groupBy: 'doctor' },
);

export const NEW_PATIENTS = base(
  'new_patients',
  {
    figures: [
      figure('registered', count(31)),
      figure('firstVisits', count(28)),
      figure('returning', count(75)),
    ],
    seriesKeys: ['registered', 'returning'],
    series: [
      { day: '2026-11-01', values: [count(2), count(5)] },
      { day: '2026-11-02', values: [count(1), count(6)] },
    ],
    columns: [col('registered', 'count'), col('firstVisits', 'count'), col('returning', 'count')],
    groups: [group('2026-11-02', null, [count(1), count(1), count(6)])],
  },
  { groupBy: 'day' },
);

export const FOLLOW_UPS = base(
  'follow_ups',
  {
    figures: [
      figure('attended', count(14)),
      figure('coming', count(3)),
      figure('missed', count(5)),
      figure('cancelled', count(1)),
      figure('unbooked', count(6)),
    ],
    columns: ['attended', 'coming', 'missed', 'cancelled', 'unbooked'].map((k) => col(k, 'count')),
    groups: [group(DOC_A, DOCTOR_A, [count(9), count(1), count(2), count(0), count(4)])],
  },
  { groupBy: 'doctor' },
);

export const REPORTS: Readonly<Record<Key, Report>> = {
  revenue: REVENUE,
  receivables: RECEIVABLES,
  installments: INSTALLMENTS,
  expenses: EXPENSES,
  rounding: ROUNDING,
  sessions: SESSIONS,
  appointments: APPOINTMENTS,
  new_patients: NEW_PATIENTS,
  follow_ups: FOLLOW_UPS,
};
