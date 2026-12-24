// What every report's answer is put together from (slice A-12-02): cells, a figure beside the period
// before, the filters as they were used, and the frame around them. No I/O.
import type {
  Money,
  Report,
  ReportCell,
  ReportColumn,
  ReportFigure,
  ReportFilters,
} from '@shifa/contracts';
import { CURRENCIES, type Currency } from '@shifa/money';
import { percentText } from './activity-events.ts';
import { isNow, type ReportScope } from './report-scope.ts';

export const money = (currency: Currency, minor: bigint): Money => ({
  currency,
  minor: minor.toString(),
});

export type ColumnType = ReportColumn['type'];
export const column = (key: string, type: ColumnType, rows = false): ReportColumn => ({
  key,
  type,
  rows,
});

export const cellOf = (s: ReportScope, type: 'money' | 'count', n: bigint): ReportCell =>
  type === 'money' ? { money: money(s.currency, n) } : { count: Number(n) };

/** A sum per currency as `Money`, in the catalogue's order, nothing for a zero. */
export const ownOf = (sums: ReadonlyMap<Currency, bigint>): Money[] =>
  CURRENCIES.flatMap((c) => {
    const minor = sums.get(c) ?? 0n;
    return minor === 0n ? [] : [money(c, minor)];
  });

export function figureOf(
  s: ReportScope,
  input: {
    key: string;
    type: 'money' | 'count';
    value: bigint;
    previous: bigint | null;
    own?: Money[];
    rowsKey?: string | null;
  },
): ReportFigure {
  const { key, type, value, previous } = input;
  return {
    key,
    value: cellOf(s, type, value),
    own: input.own ?? [],
    previous: previous === null ? null : cellOf(s, type, previous),
    changePct: previous === null ? null : percentText(value - previous, previous),
    rowsKey: input.rowsKey === undefined ? key : input.rowsKey,
  };
}

export function filtersOf(s: ReportScope): ReportFilters {
  const now = isNow(s);
  return {
    period: s.period.kind,
    from: now ? null : s.period.now.from,
    to: now ? null : s.period.now.to,
    branchIds: s.branches.map((b) => b.id),
    memberIds: s.memberIds,
    currency: s.currency,
    groupBy: s.groupBy,
    basis: s.basis,
  };
}

/** The report with nothing in it yet. */
export function frameOf(s: ReportScope): Report {
  return {
    key: s.key,
    filters: filtersOf(s),
    comparedTo: isNow(s) ? null : s.period.before,
    coverage: { branches: s.branches.length, ofBranches: s.ofBranches },
    figures: [],
    seriesKeys: [],
    series: [],
    columns: [],
    groups: [],
    rowCount: 0,
    unconverted: [],
    reconciliation: null,
    byWeekday: [],
    byLeadTime: [],
    doctorPayouts: null,
    generatedAt: s.now.toISOString(),
    timeZone: s.timeZone,
    allowed: [],
  };
}

/** Adds `minor` to the sum of `key`. */
export function addTo<K>(sums: Map<K, bigint>, key: K, minor: bigint): void {
  sums.set(key, (sums.get(key) ?? 0n) + minor);
}
