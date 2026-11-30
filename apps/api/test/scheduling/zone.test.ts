// A-04 criterion 1 (slice A-04-02): the branch's wall clock ↔ instants. `Asia/Damascus` is a
// fixed UTC+3 since October 2022; Europe/Berlin has a spring gap (02:00–03:00 missing) and an
// autumn overlap (02:00–03:00 twice); America/Santiago changes at midnight, so one day starts at
// 01:00 and lasts 23 hours. A missing wall time moves forward by the gap; a repeated one takes
// the earlier instant (Temporal's `compatible`). Weekdays count from Saturday (OD-61).
import { FixedClock } from '@shifa/testing';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  DEFAULT_TIME_ZONE,
  dayBounds,
  instantOf,
  offsetMinutes,
  todayIn,
  wallClockOf,
} from '../../src/modules/scheduling/zone.ts';

const at = (iso: string) => new Date(iso);

describe('Asia/Damascus (the default zone)', () => {
  it('is the default and a fixed UTC+3', () => {
    expect(DEFAULT_TIME_ZONE).toBe('Asia/Damascus');
    expect(offsetMinutes(at('2026-01-15T10:00:00Z'), 'Asia/Damascus')).toBe(180);
    expect(offsetMinutes(at('2026-07-15T10:00:00Z'), 'Asia/Damascus')).toBe(180);
  });

  it('turns an instant into the wall clock and back', () => {
    expect(wallClockOf(at('2026-12-05T06:15:00Z'), 'Asia/Damascus')).toEqual({
      date: '2026-12-05',
      time: '09:15',
      weekday: 0,
    });
    expect(instantOf('2026-12-05', '09:15', 'Asia/Damascus').toISOString()).toBe(
      '2026-12-05T06:15:00.000Z',
    );
  });

  it('counts weekdays from Saturday (OD-61): Friday is 6', () => {
    expect(wallClockOf(at('2026-12-11T09:00:00Z'), 'Asia/Damascus').weekday).toBe(6);
    expect(wallClockOf(at('2026-12-06T09:00:00Z'), 'Asia/Damascus').weekday).toBe(1);
  });

  it('gives the day’s bounds in the zone', () => {
    const day = dayBounds('2026-12-05', 'Asia/Damascus');
    expect(day.start.toISOString()).toBe('2026-12-04T21:00:00.000Z');
    expect(day.end.toISOString()).toBe('2026-12-05T21:00:00.000Z');
  });

  it('reads today in the zone from the injected clock, not the device', () => {
    const clock = new FixedClock(at('2026-12-04T21:30:00Z'));
    expect(todayIn('Asia/Damascus', clock)).toBe('2026-12-05');
    expect(todayIn('UTC', clock)).toBe('2026-12-04');
  });
});

describe('a zone with daylight saving (Europe/Berlin)', () => {
  it('moves a missing wall time forward by the gap', () => {
    // 2026-03-29: 02:00 CET jumps to 03:00 CEST.
    expect(instantOf('2026-03-29', '01:30', 'Europe/Berlin').toISOString()).toBe(
      '2026-03-29T00:30:00.000Z',
    );
    expect(instantOf('2026-03-29', '02:30', 'Europe/Berlin').toISOString()).toBe(
      '2026-03-29T01:30:00.000Z',
    );
    expect(instantOf('2026-03-29', '03:30', 'Europe/Berlin').toISOString()).toBe(
      '2026-03-29T01:30:00.000Z',
    );
  });

  it('takes the earlier instant of a repeated wall time', () => {
    // 2026-10-25: 03:00 CEST falls back to 02:00 CET; 02:30 happens twice.
    expect(instantOf('2026-10-25', '02:30', 'Europe/Berlin').toISOString()).toBe(
      '2026-10-25T00:30:00.000Z',
    );
    expect(wallClockOf(at('2026-10-25T01:30:00Z'), 'Europe/Berlin').time).toBe('02:30');
    expect(offsetMinutes(at('2026-10-25T00:30:00Z'), 'Europe/Berlin')).toBe(120);
    expect(offsetMinutes(at('2026-10-25T01:30:00Z'), 'Europe/Berlin')).toBe(60);
  });

  it('gives a 23-hour and a 25-hour day', () => {
    const spring = dayBounds('2026-03-29', 'Europe/Berlin');
    expect(spring.end.getTime() - spring.start.getTime()).toBe(23 * 3_600_000);
    const autumn = dayBounds('2026-10-25', 'Europe/Berlin');
    expect(autumn.start.toISOString()).toBe('2026-10-24T22:00:00.000Z');
    expect(autumn.end.getTime() - autumn.start.getTime()).toBe(25 * 3_600_000);
  });
});

describe('a zone that changes at midnight (America/Santiago)', () => {
  it('starts the day at 01:00 when midnight is missing', () => {
    const day = dayBounds('2026-09-06', 'America/Santiago');
    expect(day.start.toISOString()).toBe('2026-09-06T04:00:00.000Z');
    expect(wallClockOf(day.start, 'America/Santiago')).toMatchObject({
      date: '2026-09-06',
      time: '01:00',
    });
    expect(day.end.getTime() - day.start.getTime()).toBe(23 * 3_600_000);
  });
});

describe('dates', () => {
  it('adds days across months and years without a zone', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('refuses a malformed date or time', () => {
    expect(() => instantOf('2026-13-01', '09:00', 'Asia/Damascus')).toThrow();
    expect(() => instantOf('2026-12-05', '24:30', 'Asia/Damascus')).toThrow();
  });
});
