// The period of a report, the one before it and its series (spec A-12 criteria 1, 44; A-12-01 gap
// 3), and the days' edges in a branch's zone, its clock change included.
import { describe, expect, it } from 'vitest';
import {
  bucketsOf,
  daysIn,
  homeMonth,
  instantsOf,
  monthSpan,
  resolvePeriod,
  shiftMonth,
} from '../../src/modules/reports/periods.ts';

const resolved = (asked: Parameters<typeof resolvePeriod>[0], today: string) => {
  const { now, before, bucket } = resolvePeriod(asked, today);
  return [now.from, now.to, before.from, before.to, bucket];
};

describe('the period and the one before it', () => {
  it.each([
    ['today', '2026-03-01', ['2026-03-01', '2026-03-01', '2026-02-28', '2026-02-28', 'day']],
    // This month up to today, against the same days of the month before.
    ['month', '2026-11-09', ['2026-11-01', '2026-11-09', '2026-10-01', '2026-10-09', 'day']],
    // The 31st has no counterpart in April.
    ['month', '2026-05-30', ['2026-05-01', '2026-05-30', '2026-04-01', '2026-04-30', 'day']],
    ['month', '2026-03-30', ['2026-03-01', '2026-03-30', '2026-02-01', '2026-02-28', 'day']],
    // On its last day the month is whole.
    ['month', '2026-04-30', ['2026-04-01', '2026-04-30', '2026-03-01', '2026-03-31', 'day']],
    ['last_month', '2026-01-04', ['2025-12-01', '2025-12-31', '2025-11-01', '2025-11-30', 'day']],
  ] as const)('%s on %s', (period, today, expected) => {
    expect(resolved({ period }, today)).toEqual(expected);
  });

  it('two dates: as many days before them, or the month before a whole month', () => {
    const asked = (from: string, to: string) => resolved({ from, to }, '2026-12-24');
    expect(asked('2026-11-10', '2026-11-16')).toEqual([
      '2026-11-10',
      '2026-11-16',
      '2026-11-03',
      '2026-11-09',
      'day',
    ]);
    expect(asked('2026-02-01', '2026-02-28').slice(2, 4)).toEqual(['2026-01-01', '2026-01-31']);
  });

  it('nothing asked is the current month', () => {
    expect(resolvePeriod({}, '2026-12-24')).toMatchObject({
      kind: 'month',
      now: { from: '2026-12-01', to: '2026-12-24' },
    });
  });

  it('goes by month past 92 days', () => {
    const quarter = resolvePeriod({ from: '2026-07-01', to: '2026-09-30' }, '2026-12-24');
    expect([daysIn(quarter.now), quarter.bucket, bucketsOf(quarter).length]).toEqual([
      92,
      'day',
      92,
    ]);
    const longer = resolvePeriod({ from: '2026-06-30', to: '2026-09-30' }, '2026-12-24');
    expect(longer.bucket).toBe('month');
    expect(bucketsOf(longer)).toEqual(['2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01']);
  });

  it('ends at the last month and day a date can be written for', () => {
    const of = (from: string, to: string) =>
      bucketsOf(resolvePeriod({ from, to }, '2026-12-24')).length;
    expect([of('9999-06-01', '9999-12-30'), of('9999-12-31', '9999-12-31')]).toEqual([7, 1]);
  });
});

describe('months and days', () => {
  it('knows a leap February and crosses the year', () => {
    expect(monthSpan('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect([shiftMonth('2026-01', -1), shiftMonth('2026-12', 1)]).toEqual(['2025-12', '2027-01']);
  });

  it('the home shows the last month until the 5th', () => {
    expect(homeMonth('2026-12-05')).toBe('2026-11');
    expect(homeMonth('2026-12-06')).toBe('2026-12');
    expect(homeMonth('2026-01-01')).toBe('2025-12');
  });

  it('a day starts and ends in the branch’s zone, over a clock change too', () => {
    const { lo, hi } = instantsOf({ from: '2026-11-09', to: '2026-11-09' }, 'Asia/Damascus');
    expect([lo.toISOString(), hi.toISOString()]).toEqual([
      '2026-11-08T21:00:00.000Z',
      '2026-11-09T21:00:00.000Z',
    ]);
    // Berlin leaves summer time that Sunday: 25 hours.
    const long = instantsOf({ from: '2026-10-25', to: '2026-10-25' }, 'Europe/Berlin');
    expect((long.hi.getTime() - long.lo.getTime()) / 3_600_000).toBe(25);
  });
});
