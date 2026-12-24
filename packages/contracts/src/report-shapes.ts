// What every report answers (spec A-12; screen contract, "Shared shapes"; slice A-12-02): one frame
// for the nine reports, so there is one page, one table and one export. The page never adds up
// money: totals, shares and conversions come from here.
// * An amount converted to the reporting currency goes by the base equivalent stored with its
//   transaction, then by the clinic's receive rate in force at that transaction's moment.
// * What has no rate then stays in its own currency under `unconverted`, outside every total.
// * Names and phones travel in answers only; ids, dates and codes in URLs.
import { z } from 'zod';
import { BillingCurrency, Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

export const REPORT_LIMITS = {
  /** The longest period, in days (criterion 1). */
  maxDays: 366,
  /** `groups` is cut there; `rowCount` says how many there are. */
  maxGroups: 500,
  rowsPage: 50,
  maxIds: 50,
  /** Reads of reports, their rows and the home by one member; past them 429 `rate_limited`. */
  readsPerMinute: 120,
} as const;

export const ReportKey = z
  .enum([
    'revenue',
    'receivables',
    'installments',
    'expenses',
    'rounding',
    'sessions',
    'appointments',
    'new_patients',
    'follow_ups',
  ])
  .meta({ id: 'ReportKey' });
export type ReportKey = z.infer<typeof ReportKey>;

export const ReportPeriod = z
  .enum(['today', 'month', 'last_month', 'custom'])
  .meta({ id: 'ReportPeriod' });
export type ReportPeriod = z.infer<typeof ReportPeriod>;

export const ReportGroupBy = z
  .enum(['doctor', 'branch', 'service', 'category', 'source', 'day', 'month'])
  .meta({ id: 'ReportGroupBy' });
export type ReportGroupBy = z.infer<typeof ReportGroupBy>;

/** The installments due in the period, or all those past their date and unpaid now. */
export const InstallmentBasis = z.enum(['due', 'overdue']).meta({ id: 'InstallmentBasis' });
export type InstallmentBasis = z.infer<typeof InstallmentBasis>;

/** The filters as the server used them, not as they were asked. */
export const ReportFilters = z
  .object({
    period: ReportPeriod,
    /** Branch days, both included; null for what is owed now («الذمم», the overdue installments). */
    from: CalendarDate.nullable(),
    to: CalendarDate.nullable(),
    branchIds: z.array(z.uuid()),
    /** Empty: every doctor (a doctor held to their own names themselves). */
    memberIds: z.array(z.uuid()),
    currency: BillingCurrency,
    groupBy: ReportGroupBy.nullable(),
    basis: InstallmentBasis.nullable(),
  })
  .meta({ id: 'ReportFilters' });
export type ReportFilters = z.infer<typeof ReportFilters>;

/** One value: exactly one field is given (none: an empty cell). */
export const ReportCell = z
  .object({
    money: Money.optional(),
    count: z.number().int().optional(),
    /** A percentage as a decimal string (`"12.5"`). */
    percent: z.string().optional(),
    /** A name the clinic typed, or a number as printed. */
    text: z.string().optional(),
    /** A key the page words (`patient_request`, `walk_in`). */
    code: z.string().optional(),
    date: CalendarDate.optional(),
  })
  .meta({ id: 'ReportCell' });
export type ReportCell = z.infer<typeof ReportCell>;

export const ReportFigure = z
  .object({
    key: z.string(),
    value: ReportCell,
    /** The same in each original currency, never netted across them (criterion 4). */
    own: z.array(Money),
    previous: ReportCell.nullable(),
    /** The change from the previous period; null when that was zero or there is none. */
    changePct: z.string().nullable(),
    /** What opens the rows behind it; null when the reader has none. */
    rowsKey: z.string().nullable(),
  })
  .meta({ id: 'ReportFigure' });
export type ReportFigure = z.infer<typeof ReportFigure>;

export const ReportColumn = z
  .object({
    key: z.string(),
    type: z.enum(['text', 'code', 'money', 'count', 'percent', 'date']).meta({
      id: 'ReportColumnType',
    }),
    /** The column's cells open their rows with `<column key>:<group key>`. */
    rows: z.boolean(),
  })
  .meta({ id: 'ReportColumn' });
export type ReportColumn = z.infer<typeof ReportColumn>;

export const ReportPoint = z
  .object({
    /** A branch day, or the first day of a month in a long period. */
    day: CalendarDate,
    /** One value per name in `seriesKeys`. */
    values: z.array(ReportCell),
  })
  .meta({ id: 'ReportPoint' });
export type ReportPoint = z.infer<typeof ReportPoint>;

export const InstallmentCallOutcome = z
  .enum(['promised', 'no_answer', 'wrong_number'])
  .meta({ id: 'InstallmentCallOutcome' });
export type InstallmentCallOutcome = z.infer<typeof InstallmentCallOutcome>;

/** One call about an overdue installment (criterion 56). */
export const InstallmentCall = z
  .object({
    result: InstallmentCallOutcome,
    promisedOn: CalendarDate.nullable(),
    at: z.iso.datetime(),
    byName: z.string().nullable(),
  })
  .meta({ id: 'InstallmentCall' });
export type InstallmentCall = z.infer<typeof InstallmentCall>;

/** What calling about an installment needs, on its line of the report. */
export const ReportInstallment = z
  .object({
    id: z.uuid(),
    phone: z.string(),
    /** 0 on its day and before it. */
    overdueDays: z.number().int(),
    lastCall: InstallmentCall.nullable(),
  })
  .meta({ id: 'ReportInstallment' });
export type ReportInstallment = z.infer<typeof ReportInstallment>;

export const ReportGroup = z
  .object({
    key: z.string(),
    /** The clinic's own name for it; null when the key says it (a day, a source, a currency). */
    label: z.string().nullable(),
    /** One per column. */
    values: z.array(ReportCell),
    rowsKey: z.string().nullable(),
    installment: ReportInstallment.nullable(),
  })
  .meta({ id: 'ReportGroup' });
export type ReportGroup = z.infer<typeof ReportGroup>;

export const ReportUnconverted = z
  .object({
    /** The figure it is missing from. */
    figure: z.string(),
    amount: Money,
    /** How many amounts, not documents: an invoice's lines count one by one. */
    count: z.number().int(),
  })
  .meta({ id: 'ReportUnconverted' });
export type ReportUnconverted = z.infer<typeof ReportUnconverted>;

/**
 * Money received = collected + credit and deposits added − credit used − credit refunded + rounding
 * (criterion 9). `difference` is what does not add up; it is never hidden.
 */
export const ReportReconciliation = z
  .object({
    received: Money,
    collected: Money,
    creditAdded: Money,
    creditUsed: Money,
    creditRefunded: Money,
    rounding: Money,
    difference: Money,
    ok: z.boolean(),
  })
  .meta({ id: 'ReportReconciliation' });
export type ReportReconciliation = z.infer<typeof ReportReconciliation>;

/** Attendance of one weekday, or of bookings made so many days ahead (criterion 57). */
export const ReportBreakdown = z
  .object({
    /** `saturday` … `friday`; `same_day`, `days_1_3`, `days_4_7`, `days_8_14`, `days_15_more`. */
    key: z.string(),
    booked: z.number().int(),
    seen: z.number().int(),
    cancelled: z.number().int(),
    noShow: z.number().int(),
    noShowRate: z.string().nullable(),
  })
  .meta({ id: 'ReportBreakdown' });
export type ReportBreakdown = z.infer<typeof ReportBreakdown>;

export const Report = z
  .object({
    key: ReportKey,
    filters: ReportFilters,
    /** The period `previous` is of; null where there is none (what is owed now). */
    comparedTo: z
      .object({ from: CalendarDate, to: CalendarDate })
      .meta({ id: 'ReportComparison' })
      .nullable(),
    /** How many of the clinic's branches it covers (criterion 6). */
    coverage: z
      .object({ branches: z.number().int(), ofBranches: z.number().int() })
      .meta({ id: 'ReportCoverage' }),
    /** Empty for a reader without the clinic's totals (criterion 12). */
    figures: z.array(ReportFigure),
    seriesKeys: z.array(z.string()),
    series: z.array(ReportPoint),
    columns: z.array(ReportColumn),
    /** At most 500; `rowCount` is how many there are. */
    groups: z.array(ReportGroup),
    rowCount: z.number().int(),
    unconverted: z.array(ReportUnconverted),
    /** «الإيراد والتحصيل» of every doctor only. */
    reconciliation: ReportReconciliation.nullable(),
    /** «المواعيد والحضور» only; empty elsewhere. */
    byWeekday: z.array(ReportBreakdown),
    byLeadTime: z.array(ReportBreakdown),
    /**
     * «حصص الأطباء المدفوعة» of the period (A-12-03): beside `revenue` and `expenses`, in no total
     * of theirs. Null in the other reports, for some branches or members only, and for a reader
     * without the statements.
     */
    doctorPayouts: Money.nullable(),
    generatedAt: z.iso.datetime(),
    timeZone: z.string(),
    allowed: z.array(z.enum(['export', 'call']).meta({ id: 'ReportAction' })),
  })
  .meta({ id: 'Report' });
export type Report = z.infer<typeof Report>;

export const ReportLink = z
  .object({
    kind: z
      .enum(['invoice', 'receipt', 'appointment', 'session', 'patient', 'expense'])
      .meta({ id: 'ReportLinkKind' }),
    id: z.uuid(),
  })
  .meta({ id: 'ReportLink' });
export type ReportLink = z.infer<typeof ReportLink>;

export const ReportRow = z
  .object({
    id: z.string(),
    at: z.iso.datetime(),
    /** One per column of the rows. */
    cells: z.array(ReportCell),
    /** The original amount, where it is one. */
    own: Money.nullable(),
    /** Null when the reader may not open it (criterion 52). */
    link: ReportLink.nullable(),
    installment: ReportInstallment.nullable(),
  })
  .meta({ id: 'ReportRow' });
export type ReportRow = z.infer<typeof ReportRow>;

export const ReportRows = z
  .object({
    columns: z.array(ReportColumn),
    items: z.array(ReportRow),
    /** Equal to the figure; null for a reader without the clinic's totals. */
    total: ReportCell.nullable(),
    count: z.number().int(),
    /** Pass back as `cursor` for the next page; null on the last. */
    nextCursor: z.string().nullable(),
  })
  .meta({ id: 'ReportRows' });
export type ReportRows = z.infer<typeof ReportRows>;

export const ReportCard = z
  .object({
    key: ReportKey,
    /** Null for a reader without the clinic's totals. */
    figure: ReportFigure.nullable(),
    series: z.array(ReportPoint),
  })
  .meta({ id: 'ReportCard' });
export type ReportCard = z.infer<typeof ReportCard>;

export const ReportAttention = z
  .object({
    key: z
      .enum(['overdue', 'unapproved', 'session_difference', 'unbooked'])
      .meta({ id: 'ReportAttentionKey' }),
    count: z.number().int(),
    /** Null for a reader without the clinic's totals, and where there is none. */
    amount: Money.nullable(),
    /** The report that lists them; null when it is elsewhere (statements). */
    report: ReportKey.nullable(),
  })
  .meta({ id: 'ReportAttention' });
export type ReportAttention = z.infer<typeof ReportAttention>;

export const ReportsHome = z
  .object({
    /** `2026-11`: the last month until the 5th, then the current one (criterion 44). */
    month: z.string(),
    currency: BillingCurrency,
    /** Only the reports the reader may open; empty: «لا تقارير لك». */
    cards: z.array(ReportCard),
    /** Statements waiting for approval (A-12-03); null for a reader without them. */
    statements: z
      .object({ waiting: z.number().int() })
      .meta({ id: 'ReportsHomeStatements' })
      .nullable(),
    attention: z.array(ReportAttention),
    generatedAt: z.iso.datetime(),
    timeZone: z.string(),
  })
  .meta({ id: 'ReportsHome' });
export type ReportsHome = z.infer<typeof ReportsHome>;
