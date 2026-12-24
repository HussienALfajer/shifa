// The receive rate in force at any moment (spec A-12 criterion 2): the same choice as the payment's
// rate-rules.ts makes for «now», a branch's own rate over the clinic's until it ends.
import type { Currency } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import { receiveSeries, type SeriesRow, seriesAt } from '../../src/modules/billing/rate-series.ts';

const at = (hour: number) => new Date(Date.UTC(2026, 10, 9, hour));
const row = (hour: number, receive: string | null, set: Partial<SeriesRow> = {}): SeriesRow => ({
  currency: 'SYP',
  branchId: null,
  receive,
  effectiveAt: at(hour),
  createdAt: at(hour),
  endsBranchOverride: false,
  ...set,
});
const rateOf = (rows: SeriesRow[], hour: number, branch = 'b1', currency: Currency = 'SYP') =>
  seriesAt(receiveSeries(rows, currency, branch), at(hour));

describe('receiveSeries and seriesAt', () => {
  const rows = [
    row(8, '100'),
    row(10, '110', { branchId: 'b1' }),
    row(12, '120'),
    row(14, null, { branchId: 'b1', endsBranchOverride: true }),
    row(9, '40', { currency: 'TRY' }),
  ];

  it('is null before the first rate, and counts from its own instant', () => {
    expect([7, 8, 9].map((h) => rateOf(rows, h))).toEqual([null, '100', '100']);
    expect(rateOf(rows, 8, 'b1', 'TRY')).toBeNull();
    expect(rateOf(rows, 23, 'b1', 'TRY')).toBe('40');
    expect(rateOf([], 9)).toBeNull();
  });

  it('a branch keeps its own rate until it ends, the other branch the clinic’s', () => {
    expect([9, 10, 13, 14].map((h) => rateOf(rows, h))).toEqual(['100', '110', '110', '120']);
    expect([10, 13, 14].map((h) => rateOf(rows, h, 'b2'))).toEqual(['100', '120', '120']);
  });

  it('at one instant the later entry wins; a late entry for an earlier hour does not outrank it', () => {
    const twice = [
      row(8, '100'),
      row(8, '105', { createdAt: at(9) }),
      row(6, '90', { createdAt: at(10) }),
    ];
    expect([6, 8, 12].map((h) => rateOf(twice, h))).toEqual(['90', '105', '105']);
  });
});
