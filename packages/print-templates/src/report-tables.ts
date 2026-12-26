// A report as the tables of its file (spec A-12 criteria 27–29; slice A-12-03): the same for Excel and
// PDF, worked out once from what the page is answered with, so neither can say anything else. Nothing
// is added up here: every amount and total is the report's own.
import type {
  Money,
  PageData,
  Report,
  ReportBreakdown,
  ReportCell,
  ReportColumn,
  ReportRows,
} from '@shifa/contracts';
import {
  branchesText,
  CURRENCY_NAME,
  codeText,
  GROUP_HEAD,
  GROUP_TITLE,
  labelOf,
  membersText,
  monthText,
  REPORT_TITLE,
  SECTIONS,
} from './report-words.ts';

export interface PaperColumn {
  readonly label: string;
  readonly type: ReportColumn['type'];
}

export interface PaperTable {
  readonly title: string;
  /** The name of its sheet in Excel. */
  readonly sheet: string;
  readonly columns: readonly PaperColumn[];
  readonly rows: readonly (readonly ReportCell[])[];
  /** «المجموع» and what follows it. */
  readonly total: readonly ReportCell[] | null;
}

/** All a report's file says. */
export interface ReportPaper {
  readonly title: string;
  readonly clinic: PageData['clinic'];
  readonly maker: string;
  /** An ISO moment, shown in `timeZone`. */
  readonly madeAt: string;
  readonly timeZone: string;
  /** Null for what is owed now. */
  readonly from: string | null;
  readonly to: string | null;
  readonly branches: string;
  readonly members: string;
  readonly currency: string;
  /** How many rows it lists. */
  readonly count: number;
  readonly figures: readonly { readonly label: string; readonly value: ReportCell }[];
  /** The groups first, as on the page. */
  readonly tables: readonly PaperTable[];
}

export interface ReportSource {
  readonly report: Report;
  /** The rows behind a figure, whole, by its key; those of `SECTIONS` only. */
  readonly sections: ReadonlyMap<string, ReportRows>;
  readonly clinic: PageData['clinic'];
  readonly maker: string;
  readonly branchNames: readonly string[];
  readonly memberNames: readonly string[];
  readonly count: number;
}

const text = (value: string | null | undefined): ReportCell => (value ? { text: value } : {});
const TOTAL: ReportCell = { text: 'المجموع' };

function dayIn(at: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(at));
}

/** A group's name: the clinic's own, or what its key says. */
function groupCell(report: Report, group: Report['groups'][number]): ReportCell {
  if (group.label !== null) return text(group.label);
  const by = report.filters.groupBy;
  if (by === 'day') return { date: group.key };
  if (by === 'month') return text(monthText(group.key));
  if (group.key in CURRENCY_NAME) return text(CURRENCY_NAME[group.key as Money['currency']]);
  return text(by === 'source' ? codeText(group.key) : null);
}

const LISTS: Readonly<Partial<Record<Report['key'], string>>> = {
  receivables: 'المريض',
  installments: 'المريض',
  sessions: 'أمين الصندوق',
  rounding: 'العملة',
};

function groupsTable(report: Report): PaperTable {
  const by = report.filters.groupBy;
  const listed = LISTS[report.key];
  const calls = report.key === 'installments';
  const figures = new Map(report.figures.map((f) => [f.key, f.value]));
  // A list's lines are in their own currencies: its sums are the figures above it.
  const summed = by !== null || report.key === 'rounding';
  const title = report.key === 'rounding' ? 'حسب العملة' : by ? GROUP_TITLE[by] : null;
  return {
    title: title ?? REPORT_TITLE[report.key],
    sheet: title ?? REPORT_TITLE[report.key],
    columns: [
      {
        label: listed ?? (by ? GROUP_HEAD[by] : ''),
        type: by === 'day' ? 'date' : 'text',
      },
      ...(calls ? [{ label: 'الهاتف', type: 'text' as const }] : []),
      ...report.columns.map((c) => ({ label: labelOf(c.key), type: c.type })),
      ...(calls
        ? [
            { label: 'أيام التأخير', type: 'count' as const },
            { label: 'آخر اتصال', type: 'code' as const },
          ]
        : []),
    ],
    rows: report.groups.map((g) => [
      groupCell(report, g),
      ...(calls ? [text(g.installment?.phone)] : []),
      ...g.values,
      ...(calls
        ? [
            g.installment ? { count: g.installment.overdueDays } : {},
            g.installment?.lastCall ? { code: g.installment.lastCall.result } : {},
          ]
        : []),
    ]),
    total:
      summed && report.groups.length > 0
        ? [TOTAL, ...report.columns.map((c) => figures.get(c.key) ?? {})]
        : null,
  };
}

/** The rows behind a figure, with their day and, for money, the original amount beside it. */
function sectionTable(report: Report, key: string, rows: ReportRows): PaperTable | null {
  const words = SECTIONS[report.key][key];
  if (!words) return null;
  const amount = rows.columns.findIndex((c) => c.key === 'amount');
  const before = amount < 0 ? rows.columns : rows.columns.slice(0, amount);
  const cells = (of: readonly ReportCell[]) => (amount < 0 ? of : of.slice(0, amount));
  return {
    ...words,
    columns: [
      { label: 'التاريخ', type: 'date' },
      ...before.map((c) => ({
        label: (c.key === 'number' ? words.number : undefined) ?? labelOf(c.key),
        type: c.type,
      })),
      ...(amount < 0
        ? []
        : [
            { label: labelOf('amount'), type: 'money' as const },
            { label: 'الأصل', type: 'money' as const },
          ]),
    ],
    rows: rows.items.map((r) => [
      { date: dayIn(r.at, report.timeZone) },
      ...cells(r.cells),
      ...(amount < 0 ? [] : [r.cells[amount] ?? {}, r.own ? { money: r.own } : {}]),
    ]),
    total:
      amount < 0 || rows.total === null || rows.items.length === 0
        ? null
        : [TOTAL, ...before.map(() => ({})), rows.total, {}],
  };
}

/** Each money figure in the currencies it was made of, never added up across them. */
function ownTable(report: Report): PaperTable | null {
  const figures = report.figures.filter((f) => f.own.length > 0);
  const currencies = (['SYP', 'TRY', 'USD'] as const).filter((c) =>
    figures.some((f) => f.own.some((m) => m.currency === c)),
  );
  if (currencies.length === 0) return null;
  return {
    title: 'المبالغ بعملاتها',
    sheet: 'المبالغ بعملاتها',
    columns: [
      { label: 'العملة', type: 'text' },
      ...figures.map((f) => ({ label: labelOf(f.key), type: 'money' as const })),
    ],
    rows: currencies.map((c) => [
      text(CURRENCY_NAME[c]),
      ...figures.map((f): ReportCell => {
        const own = f.own.find((m) => m.currency === c);
        return own ? { money: own } : {};
      }),
    ]),
    total: null,
  };
}

function reconciliationTable({ reconciliation: r }: Report): PaperTable | null {
  if (!r) return null;
  const parts = [
    ['التحصيل على الفواتير', r.collected],
    ['+ عربون ورصيد أُضيف', r.creditAdded],
    ['− رصيد استُعمل', r.creditUsed],
    ['− رصيد رُدّ إلى أصحابه', r.creditRefunded],
    ['± فرق التقريب والصرف', r.rounding],
    ['ما قُبض من المرضى', r.received],
    // Never hidden (criterion 9).
    ...(r.ok ? [] : [['فرق غير مفسَّر', r.difference] as const]),
  ] as const;
  return {
    title: 'من المقبوض إلى التحصيل',
    sheet: 'من المقبوض إلى التحصيل',
    columns: parts.map(([label]) => ({ label, type: 'money' })),
    rows: [parts.map(([, amount]) => ({ money: amount }))],
    total: null,
  };
}

function unconvertedTable({ unconverted }: Report): PaperTable | null {
  if (unconverted.length === 0) return null;
  return {
    title: 'بلا سعر صرف يومها، خارج المجاميع',
    sheet: 'بلا سعر صرف',
    columns: [
      { label: 'من', type: 'text' },
      { label: 'المبلغ', type: 'money' },
      { label: 'العدد', type: 'count' },
    ],
    rows: unconverted.map((u) => [
      text(labelOf(u.figure)),
      { money: u.amount },
      { count: u.count },
    ]),
    total: null,
  };
}

function breakdownTable(
  rows: readonly ReportBreakdown[],
  title: string,
  head: string,
): PaperTable | null {
  if (rows.length === 0) return null;
  return {
    title,
    sheet: title,
    columns: [
      { label: head, type: 'code' },
      ...['booked', 'seen', 'cancelled', 'noShow'].map((k) => ({
        label: labelOf(k),
        type: 'count' as const,
      })),
      { label: labelOf('noShowRate'), type: 'percent' },
    ],
    rows: rows.map((b) => [
      { code: b.key },
      { count: b.booked },
      { count: b.seen },
      { count: b.cancelled },
      { count: b.noShow },
      b.noShowRate === null ? {} : { percent: b.noShowRate },
    ]),
    total: null,
  };
}

export function reportPaper(source: ReportSource): ReportPaper {
  const { report, sections } = source;
  const { filters } = report;
  const tables = [
    groupsTable(report),
    ownTable(report),
    reconciliationTable(report),
    unconvertedTable(report),
    breakdownTable(report.byWeekday, 'حسب يوم الأسبوع', 'اليوم'),
    breakdownTable(report.byLeadTime, 'حسب مدة الحجز المسبق', 'المدة'),
    ...Object.keys(SECTIONS[report.key]).map((key) => {
      const rows = sections.get(key);
      return rows ? sectionTable(report, key, rows) : null;
    }),
  ];
  const now = filters.from === null;
  return {
    title: REPORT_TITLE[report.key],
    clinic: source.clinic,
    maker: source.maker,
    madeAt: report.generatedAt,
    timeZone: report.timeZone,
    from: filters.from,
    to: filters.to,
    branches: branchesText(report, source.branchNames),
    members: membersText(report.key, source.memberNames, filters.memberIds.length > 0),
    currency: `${CURRENCY_NAME[filters.currency]}، ${
      now ? 'بسعر يوم إصدار كل فاتورة' : 'بسعر كل حركة يوم حدوثها'
    }`,
    count: source.count,
    figures: [
      ...report.figures.map((f) => ({ label: labelOf(f.key), value: f.value })),
      ...(report.doctorPayouts
        ? [{ label: labelOf('doctorPayouts'), value: { money: report.doctorPayouts } }]
        : []),
    ],
    tables: tables.filter((t) => t !== null),
  };
}
