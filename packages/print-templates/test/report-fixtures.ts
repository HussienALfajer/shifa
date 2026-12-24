// A clinic's report for the tests of its file (A-12-03): names from the synthetic generator, and
// amounts that are only there to be printed.
import type { Money, Report, ReportCell, ReportFigure, ReportRows } from '@shifa/contracts';
import { createRandom, fullName, generatePersonName } from '@shifa/testing';
import type { ReportSource } from '../src/index.ts';
import { page } from './fixtures.ts';

const random = createRandom(2027_01_02);
const person = (sex: 'male' | 'female') =>
  fullName(generatePersonName(random, { sex, region: 'aleppo', adult: true }));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const usd = (minor: number): Money => ({ currency: 'USD', minor: String(minor) });
const syp = (minor: number): Money => ({ currency: 'SYP', minor: String(minor) });
const cash = (minor: number): ReportCell => ({ money: usd(minor) });
const column = (key: string, type: Report['columns'][number]['type']) => ({
  key,
  type,
  rows: false,
});
const figure = (key: string, minor: number, own: Money[]): ReportFigure => ({
  key,
  value: cash(minor),
  own,
  previous: null,
  changePct: null,
  rowsKey: key,
});

export const report = (over: Partial<Report> = {}): Report => ({
  key: 'revenue',
  filters: {
    period: 'last_month',
    from: '2026-11-01',
    to: '2026-11-30',
    branchIds: [id(1), id(2)],
    memberIds: [],
    currency: 'USD',
    groupBy: 'doctor',
    basis: null,
  },
  comparedTo: null,
  coverage: { branches: 2, ofBranches: 2 },
  figures: [
    figure('issued', 1_485_000, [syp(94_250_000), usd(760_000)]),
    figure('collected', 1_201_050, [syp(75_010_000), usd(624_050)]),
    figure('discounts', 32_500, [usd(32_500)]),
    figure('voided', 5_000, [usd(5_000)]),
    figure('received', 1_213_300, [syp(75_010_000), usd(636_300)]),
  ],
  seriesKeys: [],
  series: [],
  columns: [column('issued', 'money'), column('collected', 'money'), column('discounts', 'money')],
  groups: ['male', 'female', 'male'].map((sex, i) => ({
    key: id(10 + i),
    label: `د. ${person(sex as 'male')}`,
    values: [cash(495_000), cash(400_350), i === 1 ? {} : cash(16_250)],
    rowsKey: null,
    installment: null,
  })),
  rowCount: 3,
  unconverted: [],
  reconciliation: {
    received: usd(1_213_300),
    collected: usd(1_201_050),
    creditAdded: usd(20_000),
    creditUsed: usd(5_000),
    creditRefunded: usd(3_000),
    rounding: usd(250),
    difference: usd(0),
    ok: true,
  },
  byWeekday: [],
  byLeadTime: [],
  doctorPayouts: usd(320_000),
  generatedAt: '2026-12-02T08:30:00.000Z',
  timeZone: 'Asia/Damascus',
  allowed: ['export'],
  ...over,
});

/** `count` receipts, one every few hours of the month. */
export const rows = (count: number): ReportRows => ({
  columns: [
    column('number', 'text'),
    column('patient', 'text'),
    column('doctor', 'text'),
    column('branch', 'text'),
    column('amount', 'money'),
  ],
  items: Array.from({ length: count }, (_, i) => ({
    id: String(i),
    at: new Date(Date.UTC(2026, 10, 1 + Math.floor((i * 29) / count), 9)).toISOString(),
    cells: [
      { text: `2026-${String(i + 1).padStart(6, '0')}` },
      { text: person(i % 2 === 0 ? 'female' : 'male') },
      { text: `د. ${person('male')}` },
      { text: i % 3 === 0 ? 'فرع اعزاز' : 'الفرع الرئيسي' },
      cash(i % 11 === 10 ? -2_500 : 11_538),
    ],
    own: i % 2 === 0 ? syp(1_500_000) : usd(11_538),
    link: null,
    installment: null,
  })),
  total: cash(1_201_050),
  count,
  nextCursor: null,
});

export const source = (over: Partial<ReportSource> = {}): ReportSource => ({
  report: report(),
  sections: new Map([['collected', rows(70)]]),
  clinic: page().clinic,
  maker: person('female'),
  branchNames: ['الفرع الرئيسي', 'فرع اعزاز'],
  memberNames: [],
  count: 70,
  ...over,
});
