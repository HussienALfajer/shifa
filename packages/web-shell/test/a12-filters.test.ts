// The reports' filters (slice A-12-05; spec A-12 criteria 1, 13, 44): what each report is asked with,
// the periods that can not be asked for, and what is kept on the device: days, ids and codes only.
import { describe, expect, it } from 'vitest';
import {
  type Filters,
  NO_FILTERS,
  openingPeriod,
  periodProblem,
  queryAgain,
  queryOf,
  readFilters,
} from '../src/reporting/filters.ts';
import { DOC_A, EXPENSES, INSTALLMENTS, SHAHBA } from './a12-reporting-support.ts';

const TODAY = '2026-12-02';
const chosen: Filters = {
  period: 'custom',
  from: '2026-11-03',
  to: '2026-11-09',
  branchId: SHAHBA,
  memberId: DOC_A,
  currency: 'SYP',
  basis: 'overdue',
  groupBy: { revenue: 'service', expenses: 'day' },
};

describe('the query of a report', () => {
  it('opens on the month before up to the 5th, then on this one', () => {
    expect(openingPeriod('2026-12-05')).toBe('last_month');
    expect(openingPeriod('2026-12-06')).toBe('month');
    expect(queryOf('revenue', NO_FILTERS, TODAY)).toEqual({
      period: 'last_month',
      groupBy: 'doctor',
    });
  });

  it('holds only what the report uses', () => {
    expect(queryOf('revenue', chosen, TODAY)).toEqual({
      period: 'custom',
      from: '2026-11-03',
      to: '2026-11-09',
      branchIds: SHAHBA,
      memberIds: DOC_A,
      currency: 'SYP',
      groupBy: 'service',
    });
    // No doctor spends from a drawer, and an appointment has no currency.
    expect(queryOf('expenses', chosen, TODAY)).not.toHaveProperty('memberIds');
    expect(queryOf('appointments', chosen, TODAY)).not.toHaveProperty('currency');
    // What is owed now is of no period.
    expect(queryOf('receivables', chosen, TODAY)).toEqual({
      branchIds: SHAHBA,
      memberIds: DOC_A,
      currency: 'SYP',
    });
    expect(queryOf('installments', chosen, TODAY)).not.toHaveProperty('period');
    expect(queryOf('installments', { ...chosen, basis: 'due' }, TODAY)).toMatchObject({
      period: 'custom',
      basis: 'due',
    });
  });

  it('asks for a file again with the days the server used', () => {
    expect(queryAgain({ ...EXPENSES.filters, memberIds: [DOC_A] })).toMatchObject({
      period: 'custom',
      from: '2026-11-01',
      to: '2026-11-30',
      memberIds: DOC_A,
      groupBy: 'category',
    });
    expect(queryAgain(INSTALLMENTS.filters)).not.toHaveProperty('period');
  });

  it('knows a period that can not be asked for', () => {
    const of = (from: string | null, to: string | null) => periodProblem({ ...chosen, from, to });
    expect(of('2026-11-09', '2026-11-03')).toBe('reversed');
    expect(of('2026-11-09', null)).toBe('missing');
    expect(of('2025-12-02', '2026-12-02')).toBeNull();
    expect(of('2025-12-01', '2026-12-02')).toBe('long');
    expect(periodProblem({ ...chosen, period: 'month', from: null })).toBeNull();
  });
});

describe('what is kept on the device', () => {
  it('is read back as it was', () => {
    expect(readFilters(JSON.stringify(chosen))).toEqual(chosen);
  });

  it('is dropped part by part when it is not ours', () => {
    expect(readFilters(null)).toEqual(NO_FILTERS);
    expect(readFilters('{')).toEqual(NO_FILTERS);
    expect(readFilters('[]')).toEqual(NO_FILTERS);
    const odd = {
      ...chosen,
      branchId: 'الشهباء',
      memberId: 'x',
      currency: 'EUR',
      groupBy: { revenue: 'source', expenses: 'branch' },
    };
    expect(readFilters(JSON.stringify(odd))).toEqual({
      ...chosen,
      branchId: null,
      memberId: null,
      currency: null,
      groupBy: { expenses: 'branch' },
    });
    expect(readFilters(JSON.stringify({ ...chosen, to: '2026-11-01' }))).toMatchObject({
      period: null,
      from: null,
      to: null,
    });
  });
});
