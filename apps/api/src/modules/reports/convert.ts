// Conversions of the reports that are lists rather than events (slice A-12-02), as events.ts and
// money-events.ts do them in SQL: the rate of the moment, one rounding, half away from zero.
import { type Currency, Decimal, dec } from '@shifa/money';
import { seriesAt } from '../billing/index.ts';
import type { ReportScope } from './report-scope.ts';

const whole = (n: Decimal): bigint =>
  BigInt(n.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));

function rateAt(s: ReportScope, branchId: string, currency: Currency, at: Date): Decimal | null {
  const series = s.rates.get(branchId)?.[currency];
  const rate = series ? seriesAt(series, at) : null;
  return rate === null ? null : dec(rate);
}

/** `own` of `currency` in the reporting currency at `at`; null when either has no rate then. */
export function worthAt(
  s: ReportScope,
  of: { branchId: string; currency: Currency; own: bigint; at: Date },
): bigint | null {
  if (of.currency === s.currency) return of.own;
  const from = rateAt(s, of.branchId, of.currency, of.at);
  const to = rateAt(s, of.branchId, s.currency, of.at);
  return from && to ? whole(dec(of.own).mul(to).div(from)) : null;
}

export interface Invoiced {
  branchId: string;
  currency: Currency;
  totalMinor: bigint;
  baseTotalMinor: bigint | null;
  issuedAt: Date;
}

/** A part of an invoice by the invoice's own base value, at the rate of its issue. */
export function partWorth(s: ReportScope, inv: Invoiced, own: bigint): bigint | null {
  if (own === 0n) return 0n;
  const to = rateAt(s, inv.branchId, s.currency, inv.issuedAt);
  if (inv.baseTotalMinor === null || to === null) return inv.currency === s.currency ? own : null;
  if (inv.totalMinor === 0n) return 0n;
  return whole(dec(inv.baseTotalMinor).mul(dec(own)).mul(to).div(dec(inv.totalMinor)));
}
