// The receive rate in force at any moment (spec A-12 criterion 2; slice A-12-02), for the reports:
// the same choice as rate-rules.ts makes for now (the latest effective row, a tie to the later
// entry; a branch's own rate over the clinic's until a row ends it), worked out once as the
// instants where it changes. A rate counts until the next one, past its own day: a report converts
// what happened, it never refuses for «لا سعر اليوم». Null before the first rate.
import { exchangeRate, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { asc, eq } from 'drizzle-orm';
import type { RateRow } from './rate-rules.ts';

export type SeriesRow = Pick<
  RateRow,
  'currency' | 'branchId' | 'receive' | 'effectiveAt' | 'createdAt' | 'endsBranchOverride'
>;

/** `rate[i]` is in force from `at[i]` until `at[i + 1]`; `at` ascends without repeating. */
export interface RateSeries {
  at: Date[];
  rate: (string | null)[];
}

/** The base currency itself: 1 at any moment. */
export const UNIT_SERIES: RateSeries = { at: [new Date(0)], rate: ['1'] };

/** The receive rates of `currency` in `branchId`, from `rows` in entry order. */
export function receiveSeries(
  rows: readonly SeriesRow[],
  currency: Currency,
  branchId: string,
): RateSeries {
  const mine = rows
    .map((row, entry) => ({ row, entry }))
    .filter(
      ({ row }) =>
        row.currency === currency && (row.branchId === null || row.branchId === branchId),
    )
    .sort(
      (a, b) =>
        a.row.effectiveAt.getTime() - b.row.effectiveAt.getTime() ||
        a.row.createdAt.getTime() - b.row.createdAt.getTime() ||
        a.entry - b.entry,
    );
  const series: RateSeries = { at: [], rate: [] };
  let clinic: string | null = null;
  let own: string | null = null;
  for (const { row } of mine) {
    if (row.branchId === null) clinic = row.receive;
    else own = row.endsBranchOverride ? null : row.receive;
    const inForce = own ?? clinic;
    const last = series.at.length - 1;
    if (series.at[last]?.getTime() === row.effectiveAt.getTime()) series.rate[last] = inForce;
    else {
      series.at.push(row.effectiveAt);
      series.rate.push(inForce);
    }
  }
  return series;
}

/** The rate of `series` in force at `at`, or null. */
export function seriesAt(series: RateSeries, at: Date): string | null {
  let low = 0;
  let high = series.at.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if ((series.at[mid]?.getTime() ?? 0) <= at.getTime()) low = mid + 1;
    else high = mid;
  }
  return series.rate[low - 1] ?? null;
}

/** Every rate against `base`, in entry order. */
export function rateHistory(tx: Tx, base: Currency): Promise<SeriesRow[]> {
  return tx
    .select({
      currency: exchangeRate.currency,
      branchId: exchangeRate.branchId,
      receive: exchangeRate.receive,
      effectiveAt: exchangeRate.effectiveAt,
      createdAt: exchangeRate.createdAt,
      endsBranchOverride: exchangeRate.endsBranchOverride,
    })
    .from(exchangeRate)
    .where(eq(exchangeRate.baseCurrency, base))
    .orderBy(asc(exchangeRate.id));
}
