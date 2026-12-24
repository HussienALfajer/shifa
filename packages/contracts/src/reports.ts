// The report routes of slice A-12-02 (spec A-12 criteria 1–15, 23–26, 44, 51, 52, 55–57; screen
// contract «التقارير» and the report page). Shapes: report-shapes.ts. Online only.
// * `GET /reports` (any of `reports.finance`, `reports.activity`, `billing.view`): the home: a card
//   per report the reader may open, and what needs attention.
// * `GET /reports/:key`: one report. `revenue`, `expenses`, `rounding`, `sessions` need
//   `reports.finance`; `receivables` and `installments` need `billing.view` (their totals
//   `reports.finance`; a doctor their own patients); the others `reports.activity` (a doctor their
//   own). 403 `forbidden` otherwise.
// * `GET /reports/:key/rows`: the rows behind a figure or a group (`rowsKey`), oldest first.
// * `POST /reports/installments/:installmentId/calls` (`billing.charge`): a call about an
//   installment; 409 `installment_paid`; 400 `promise_in_past`.
// A list in the query is ids joined by commas. Past the database's time limit: 503 `report_timeout`.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';
import {
  InstallmentBasis,
  InstallmentCall,
  InstallmentCallOutcome,
  REPORT_LIMITS,
  Report,
  ReportGroupBy,
  ReportKey,
  ReportPeriod,
  ReportRows,
  ReportsHome,
} from './report-shapes.ts';

export * from './report-shapes.ts';

const DAY_MS = 86_400_000;
const dayMs = (day: string): number => Date.parse(`${day}T00:00:00Z`);
/** A day of the calendar in this century: no clinic has another, and days are counted one by one. */
const isReal = (day: string): boolean =>
  day.startsWith('20') &&
  !Number.isNaN(dayMs(day)) &&
  new Date(dayMs(day)).toISOString().slice(0, 10) === day;
const RealDay = CalendarDate.refine(isReal);

const UUID = '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}';
/** Ids joined by commas (`a,b`), at most 50. */
export const ReportIdList = z
  .string()
  .regex(new RegExp(`^${UUID}(?:,${UUID}){0,${String(REPORT_LIMITS.maxIds - 1)}}$`))
  .meta({ id: 'ReportIdList' });

const filters = {
  period: ReportPeriod.optional(),
  from: RealDay.optional(),
  to: RealDay.optional(),
  branchIds: ReportIdList.optional(),
  memberIds: ReportIdList.optional(),
  currency: BillingCurrency.optional(),
  groupBy: ReportGroupBy.optional(),
  basis: InstallmentBasis.optional(),
};

interface Period {
  period?: ReportPeriod | undefined;
  from?: string | undefined;
  to?: string | undefined;
}
type Check = [(q: Period) => boolean, { params?: { reason: string }; path: string[] }];

/** `from` and `to` together, and only with a custom period (or none named). */
const BOTH_DAYS: Check = [
  (q) =>
    (q.from === undefined) === (q.to === undefined) &&
    (q.period === 'custom' ? q.from !== undefined : q.period === undefined || !q.from),
  { path: ['from'] },
];
const IN_ORDER: Check = [
  (q) => !q.from || !q.to || q.from <= q.to,
  { params: { reason: 'period_reversed' }, path: ['to'] },
];
const NOT_TOO_LONG: Check = [
  (q) => !q.from || !q.to || (dayMs(q.to) - dayMs(q.from)) / DAY_MS + 1 <= REPORT_LIMITS.maxDays,
  { params: { reason: 'period_too_long' }, path: ['to'] },
];

export const ReportQuery = z
  .object(filters)
  .refine(...BOTH_DAYS)
  .refine(...IN_ORDER)
  .refine(...NOT_TOO_LONG)
  .meta({ id: 'ReportQuery' });
export type ReportQuery = z.infer<typeof ReportQuery>;

export const ReportRowsQuery = z
  .object({
    ...filters,
    rowsKey: z.string().min(1).max(200),
    cursor: z.string().max(200).optional(),
  })
  .refine(...BOTH_DAYS)
  .refine(...IN_ORDER)
  .refine(...NOT_TOO_LONG)
  .meta({ id: 'ReportRowsQuery' });
export type ReportRowsQuery = z.infer<typeof ReportRowsQuery>;

export const ReportsHomeQuery = z
  .object({
    branchIds: ReportIdList.optional(),
    currency: BillingCurrency.optional(),
    month: z
      .string()
      .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
      .optional(),
  })
  .meta({ id: 'ReportsHomeQuery' });
export type ReportsHomeQuery = z.infer<typeof ReportsHomeQuery>;

export const ReportKeyParams = z.object({ key: ReportKey }).meta({ id: 'ReportKeyParams' });
export const InstallmentCallParams = z
  .object({ installmentId: z.uuid() })
  .meta({ id: 'InstallmentCallParams' });

export const InstallmentCallRequest = z
  .strictObject({
    commandId: z.uuid(),
    result: InstallmentCallOutcome,
    /** With `promised`, and only then. */
    promisedOn: RealDay.optional(),
  })
  .refine((b) => (b.result === 'promised') === (b.promisedOn !== undefined), {
    path: ['promisedOn'],
  })
  .meta({ id: 'InstallmentCallRequest' });
export type InstallmentCallRequest = z.infer<typeof InstallmentCallRequest>;

export const InstallmentCallResult = z
  .object({ installmentId: z.uuid(), lastCall: InstallmentCall })
  .meta({ id: 'InstallmentCallResult' });
export type InstallmentCallResult = z.infer<typeof InstallmentCallResult>;

// 429 `rate_limited`: too many reads by one member in a minute, or too many long ones waiting; 503
// `report_timeout`: ask for a shorter period.
const errors = {
  400: ErrorEnvelope,
  403: ErrorEnvelope,
  429: ErrorEnvelope,
  503: ErrorEnvelope,
} as const;

export const reportsHome = defineContract({
  operationId: 'reportsHome',
  method: 'GET',
  path: '/reports',
  summary: 'The reports the reader may open, with this month’s main figure on each',
  request: { query: ReportsHomeQuery },
  responses: { 200: ReportsHome, ...errors },
});

export const reportRead = defineContract({
  operationId: 'reportRead',
  method: 'GET',
  path: '/reports/:key',
  summary: 'One report with its figures, series and groups',
  request: { params: ReportKeyParams, query: ReportQuery },
  responses: { 200: Report, ...errors },
});

export const reportRowsRead = defineContract({
  operationId: 'reportRowsRead',
  method: 'GET',
  path: '/reports/:key/rows',
  summary: 'The rows behind a figure or a group of a report',
  request: { params: ReportKeyParams, query: ReportRowsQuery },
  responses: { 200: ReportRows, ...errors },
});

export const installmentCallAdd = defineContract({
  operationId: 'installmentCallAdd',
  method: 'POST',
  path: '/reports/installments/:installmentId/calls',
  summary: 'Records a call about an unpaid installment',
  request: { params: InstallmentCallParams, body: InstallmentCallRequest },
  responses: {
    201: InstallmentCallResult,
    400: ErrorEnvelope,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
  },
});
