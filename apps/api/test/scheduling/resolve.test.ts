// A-04 criteria 6, 27 and the edge cases on DST and midnight (slice A-04-03 part 2): the day
// resolver. Per date: the week in effect (a temporary week wins over the usual one; a week change
// inside the range), its shifts on that weekday; extra shifts added; leave (whole days or part of
// a day) and closures take their time away from both, so they win over an extra shift; the wall
// clock becomes instants in the branch's zone (a start in a spring gap moves forward, one in an
// autumn overlap takes the earlier instant), and a shift ends no later than 24:00. 2026-12-05 is
// a Saturday (weekday 0, OD-61); Damascus is UTC+3.
import { describe, expect, it } from 'vitest';
import {
  datesBetween,
  RESOLVE_MAX_DAYS,
  type ResolveInput,
  type ResolverShift,
  resolveShifts,
} from '../../src/modules/scheduling/resolve.ts';

const DAMASCUS = 'Asia/Damascus';
const slot = (weekday: number, start: number, end: number): ResolverShift => ({
  weekday,
  start,
  end,
  mode: 'slot',
  capacity: null,
});
const queue = (weekday: number, start: number, end: number, capacity: number): ResolverShift => ({
  weekday,
  start,
  end,
  mode: 'queue',
  capacity,
});

const H = (h: number, m = 0) => h * 60 + m;

function run(input: Partial<ResolveInput> & Pick<ResolveInput, 'dates'>) {
  return resolveShifts({
    weeks: [],
    stepMinutes: 15,
    exceptions: [],
    zone: DAMASCUS,
    ...input,
  }).map((s) => ({
    date: s.date,
    from: s.startMinute,
    to: s.endMinute,
    mode: s.mode,
    source: s.source,
  }));
}

const usual = {
  from: '2026-11-01',
  until: null,
  shifts: [slot(0, H(9), H(13)), queue(0, H(17), H(21), 30), slot(2, H(9), H(12))],
};

describe('the week', () => {
  it('gives several shifts a day on their weekday, with instants in the zone', () => {
    const shifts = resolveShifts({
      weeks: [usual],
      stepMinutes: 20,
      exceptions: [],
      zone: DAMASCUS,
      dates: ['2026-12-05', '2026-12-06'],
    });
    expect(shifts).toHaveLength(2);
    expect(shifts[0]).toMatchObject({
      date: '2026-12-05',
      startMinute: H(9),
      endMinute: H(13),
      mode: 'slot',
      stepMinutes: 20,
      capacity: null,
      source: 'week',
    });
    expect(shifts[0]?.start.toISOString()).toBe('2026-12-05T06:00:00.000Z');
    expect(shifts[0]?.end.toISOString()).toBe('2026-12-05T10:00:00.000Z');
    expect(shifts[1]).toMatchObject({ mode: 'queue', capacity: 30, stepMinutes: null });
  });

  it('a week change inside the range: each date reads the week in effect', () => {
    const next = { from: '2026-12-07', until: null, shifts: [slot(2, H(14), H(18))] };
    expect(run({ weeks: [usual, next], dates: ['2026-11-30', '2026-12-07'] })).toEqual([
      { date: '2026-11-30', from: H(9), to: H(12), mode: 'slot', source: 'week' },
      { date: '2026-12-07', from: H(14), to: H(18), mode: 'slot', source: 'week' },
    ]);
  });

  it('a temporary week wins within its dates; the usual week returns after it', () => {
    const ramadan = { from: '2026-12-06', until: '2026-12-08', shifts: [slot(2, H(20), H(23))] };
    expect(run({ weeks: [usual, ramadan], dates: ['2026-12-07', '2026-12-14'] })).toEqual([
      { date: '2026-12-07', from: H(20), to: H(23), mode: 'slot', source: 'week' },
      { date: '2026-12-14', from: H(9), to: H(12), mode: 'slot', source: 'week' },
    ]);
  });

  it('no week before the first effective date', () => {
    expect(run({ weeks: [usual], dates: ['2026-10-31'] })).toEqual([]);
  });
});

describe('exceptions', () => {
  it('a whole-day leave removes the day', () => {
    const leave = {
      kind: 'leave' as const,
      from: '2026-12-05',
      to: '2026-12-05',
      start: null,
      end: null,
    };
    expect(run({ weeks: [usual], exceptions: [leave], dates: ['2026-12-05'] })).toEqual([]);
  });

  it('a leave over part of a shift keeps the rest, split in two when inside', () => {
    const leave = {
      kind: 'leave' as const,
      from: '2026-12-05',
      to: '2026-12-05',
      start: H(10),
      end: H(11),
    };
    expect(run({ weeks: [usual], exceptions: [leave], dates: ['2026-12-05'] })).toEqual([
      { date: '2026-12-05', from: H(9), to: H(10), mode: 'slot', source: 'week' },
      { date: '2026-12-05', from: H(11), to: H(13), mode: 'slot', source: 'week' },
      { date: '2026-12-05', from: H(17), to: H(21), mode: 'queue', source: 'week' },
    ]);
  });

  it('a closure removes every shift of its days', () => {
    const closure = { kind: 'closure' as const, from: '2026-12-05', to: '2026-12-07' };
    expect(
      run({ weeks: [usual], exceptions: [closure], dates: ['2026-12-05', '2026-12-07'] }),
    ).toEqual([]);
  });

  it('adds an extra shift, where no weekly shift runs', () => {
    const extra = {
      kind: 'extra' as const,
      date: '2026-12-06',
      start: H(8),
      end: H(10),
      mode: 'queue' as const,
      stepMinutes: null,
      capacity: 12,
    };
    const shifts = resolveShifts({
      weeks: [usual],
      stepMinutes: 15,
      exceptions: [extra],
      zone: DAMASCUS,
      dates: ['2026-12-06'],
    });
    expect(shifts).toEqual([
      expect.objectContaining({
        startMinute: H(8),
        endMinute: H(10),
        capacity: 12,
        source: 'extra',
      }),
    ]);
    const overlapping = {
      ...extra,
      date: '2026-12-05',
      start: H(12),
      end: H(14),
      mode: 'slot' as const,
      capacity: null,
    };
    expect(run({ weeks: [usual], exceptions: [overlapping], dates: ['2026-12-05'] })).toEqual([
      { date: '2026-12-05', from: H(9), to: H(13), mode: 'slot', source: 'week' },
      { date: '2026-12-05', from: H(13), to: H(14), mode: 'slot', source: 'extra' },
      { date: '2026-12-05', from: H(17), to: H(21), mode: 'queue', source: 'week' },
    ]);
  });

  it('leave and closure win over an extra shift', () => {
    const extra = {
      kind: 'extra' as const,
      date: '2026-12-06',
      start: H(8),
      end: H(10),
      mode: 'slot' as const,
      stepMinutes: 10,
      capacity: null,
    };
    const leave = {
      kind: 'leave' as const,
      from: '2026-12-06',
      to: '2026-12-06',
      start: null,
      end: null,
    };
    const closure = { kind: 'closure' as const, from: '2026-12-06', to: '2026-12-06' };
    expect(run({ exceptions: [extra, leave], dates: ['2026-12-06'] })).toEqual([]);
    expect(run({ exceptions: [extra, closure], dates: ['2026-12-06'] })).toEqual([]);
    expect(
      resolveShifts({
        weeks: [],
        stepMinutes: 15,
        exceptions: [extra],
        zone: DAMASCUS,
        dates: ['2026-12-06'],
      })[0]?.stepMinutes,
    ).toBe(10);
  });
});

describe('the zone and midnight', () => {
  const sunday = {
    from: '2027-01-01',
    until: null,
    shifts: [slot(1, H(2, 30), H(4)), slot(1, H(23), H(24))],
  };

  it('a start in a spring gap moves forward (Europe/Berlin, 2027-03-28)', () => {
    const [early] = resolveShifts({
      weeks: [sunday],
      stepMinutes: 15,
      exceptions: [],
      zone: 'Europe/Berlin',
      dates: ['2027-03-28'],
    });
    // 02:30 does not exist; 03:30 CEST is 01:30Z; 04:00 CEST is 02:00Z.
    expect(early?.start.toISOString()).toBe('2027-03-28T01:30:00.000Z');
    expect(early?.end.toISOString()).toBe('2027-03-28T02:00:00.000Z');
  });

  it('a start in an autumn overlap takes the earlier instant (2027-10-31)', () => {
    const [early] = resolveShifts({
      weeks: [sunday],
      stepMinutes: 15,
      exceptions: [],
      zone: 'Europe/Berlin',
      dates: ['2027-10-31'],
    });
    // 02:30 happens twice; the earlier is CEST (00:30Z).
    expect(early?.start.toISOString()).toBe('2027-10-31T00:30:00.000Z');
  });

  it('a shift ending at 24:00 ends at the next day’s first instant', () => {
    const shifts = resolveShifts({
      weeks: [sunday],
      stepMinutes: 15,
      exceptions: [],
      zone: DAMASCUS,
      dates: ['2027-01-03'],
    });
    expect(shifts.at(-1)?.endMinute).toBe(1440);
    expect(shifts.at(-1)?.end.toISOString()).toBe('2027-01-03T21:00:00.000Z');
  });
});

describe('the range', () => {
  it('lists at most 31 dates, none when reversed', () => {
    expect(RESOLVE_MAX_DAYS).toBe(31);
    expect(datesBetween('2026-12-01', '2026-12-31')).toHaveLength(31);
    expect(datesBetween('2026-12-01', '2027-01-01')).toBeNull();
    expect(datesBetween('2026-12-02', '2026-12-01')).toBeNull();
    expect(datesBetween('2026-12-01', '2026-12-01')).toEqual(['2026-12-01']);
  });
});
