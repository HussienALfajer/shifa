// OD-297: a leave stops a turn while it lasts, and only its end or the shift's decides what comes after.
import { describe, expect, it } from 'vitest';
import { type TurnRow, turnHours } from '../../src/modules/queue/turn-hours.ts';

const at = (time: string) => new Date(`2028-01-10T${time}:00Z`);
const hours = (...of: [string, string][]) => of.map(([s, e]) => ({ start: at(s), end: at(e) }));
const PLAN = hours(['09:00', '13:00']);
const slot = (time: string, overbooked = false): TurnRow => ({
  startsAt: at(time),
  queueNumber: null,
  overbooked,
});
const NUMBER: TurnRow = { startsAt: at('09:00'), queueNumber: 7, overbooked: false };
const offAt = (row: TurnRow, now: string, shifts = PLAN, planned = PLAN, isListed = true) =>
  turnHours(row, { shifts, planned, isListed }, at(now)).off;
const backOf = (row: TurnRow, now: string, shifts: ReturnType<typeof hours>) =>
  turnHours(row, { shifts, planned: PLAN, isListed: true }, at(now)).backAt?.toISOString() ?? null;

describe('a turn and its doctor’s hours', () => {
  it('goes on without a leave, also when the shift runs late', () => {
    expect(['08:00', '10:00', '13:30'].map((now) => offAt(NUMBER, now))).toEqual([
      null,
      null,
      null,
    ]);
    expect(offAt(slot('12:30'), '13:30')).toBeNull();
  });

  it('stands still while a leave lasts, and goes on after it', () => {
    const cut = hours(['09:00', '10:00'], ['11:00', '13:00']);
    const said = (row: TurnRow) => ['09:30', '10:30', '11:00'].map((now) => offAt(row, now, cut));
    expect(said(NUMBER)).toEqual([null, 'stopped', null]);
    expect(said(slot('10:20'))).toEqual(['stopped', 'stopped', null]);
    // Its own time is after the leave.
    expect(said(slot('12:00'))).toEqual([null, null, null]);
    expect(backOf(NUMBER, '10:30', cut)).toBe('2028-01-10T11:00:00.000Z');
    expect(backOf(slot('12:00'), '10:30', cut)).toBeNull();
    expect(backOf(NUMBER, '11:30', cut)).toBeNull();
  });

  it('is off once the shift is over without the doctor', () => {
    const cut = hours(['09:00', '10:00']);
    expect(['09:30', '10:30', '13:00'].map((now) => offAt(NUMBER, now, cut))).toEqual([
      null,
      'stopped',
      'day_off',
    ]);
    expect(backOf(NUMBER, '10:30', cut)).toBeNull();
  });

  it('of a day taken away whole is off before it begins, and stopped after', () => {
    expect(['08:00', '09:30', '13:00'].map((now) => offAt(NUMBER, now, []))).toEqual([
      'day_off',
      'stopped',
      'day_off',
    ]);
    expect(offAt(slot('11:00'), '09:30', [])).toBe('stopped');
  });

  it('waits for a doctor who begins late, by number', () => {
    const late = hours(['10:00', '13:00']);
    expect(['08:00', '09:30', '10:00'].map((now) => offAt(NUMBER, now, late))).toEqual([
      null,
      'stopped',
      null,
    ]);
    expect(offAt(slot('09:20'), '08:00', late)).toBe('stopped');
  });

  it('of a time outside the hours, or of hours that changed, asks its own shift', () => {
    expect(offAt(slot('10:20', true), '10:30', [])).toBeNull();
    expect(offAt(slot('15:00'), '10:00', PLAN, PLAN, true)).toBeNull();
    expect(offAt(slot('15:00'), '10:00', PLAN, PLAN, false)).toBe('stopped');
  });
});
