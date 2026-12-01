// Time on the A-04 screens (slice A-04-07 part 1; spec A-04 criterion 1; OD-61, OD-62): instants
// drawn in the branch's zone, never the device's; a day across a daylight-saving change; midnight;
// the week's Saturday; the pressed time rounded to the doctor's step; the hours a grid covers.
// Damascus is +03:00 all year since 2022, so the change is proved on Asia/Beirut, which still moves.
import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dayIn,
  fullDate,
  hoursToCover,
  instantOf,
  minutesOf,
  partOfDay,
  roundToStep,
  timeOf,
  todayIn,
  wallClock,
  weekdayOf,
  weekStart,
} from '../src/appointments/time.ts';

const DAMASCUS = 'Asia/Damascus';
const BEIRUT = 'Asia/Beirut';

describe('instants in the branch zone', () => {
  it('draws an instant in the zone, never the device’s', () => {
    expect(wallClock('2026-12-03T07:15:00.000Z', DAMASCUS)).toBe('10:15');
    expect(wallClock('2026-12-03T07:15:00.000Z', 'UTC')).toBe('07:15');
    expect(dayIn('2026-12-03T22:30:00.000Z', DAMASCUS)).toBe('2026-12-04');
  });

  it('turns a wall-clock time of a date into its instant and back', () => {
    const at = instantOf('2026-12-03', '10:15', DAMASCUS);
    expect(at).toBe('2026-12-03T07:15:00.000Z');
    expect(wallClock(at, DAMASCUS)).toBe('10:15');
  });

  it('crosses midnight on the zone’s date, not UTC’s', () => {
    const at = instantOf('2026-12-04', '00:30', DAMASCUS);
    expect(at).toBe('2026-12-03T21:30:00.000Z');
    expect(dayIn(at, DAMASCUS)).toBe('2026-12-04');
    expect(todayIn(DAMASCUS, Date.parse('2026-12-03T21:30:00.000Z'))).toBe('2026-12-04');
  });

  it('keeps the wall clock across a daylight-saving change', () => {
    // Beirut moves from +02:00 to +03:00 on the last Sunday of March (2026-03-29).
    expect(instantOf('2026-03-28', '09:00', BEIRUT)).toBe('2026-03-28T07:00:00.000Z');
    expect(instantOf('2026-03-29', '09:00', BEIRUT)).toBe('2026-03-29T06:00:00.000Z');
    expect(wallClock(instantOf('2026-03-29', '09:00', BEIRUT), BEIRUT)).toBe('09:00');
    // A skipped time lands after the gap.
    expect(wallClock(instantOf('2026-03-29', '00:30', BEIRUT), BEIRUT)).toBe('01:30');
  });
});

describe('the week from Saturday (OD-61)', () => {
  it('finds the Saturday on or before a date', () => {
    expect(weekdayOf('2026-12-05')).toBe(0); // a Saturday
    expect(weekdayOf('2026-12-11')).toBe(6); // a Friday
    expect(weekStart('2026-12-05')).toBe('2026-12-05');
    expect(weekStart('2026-12-11')).toBe('2026-12-05');
    expect(weekStart('2026-12-03')).toBe('2026-11-28');
  });

  it('moves dates and months across their ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});

describe('wall-clock times', () => {
  it('writes HH:mm in Western digits and dates as dd/mm/yyyy', () => {
    expect(timeOf(9 * 60 + 5)).toBe('09:05');
    expect(minutesOf('24:00')).toBe(1440);
    expect(fullDate('2026-12-03')).toBe('03/12/2026');
  });

  it('rounds a pressed time down to the doctor’s step from the shift start (improvement 2)', () => {
    expect(roundToStep('10:22', '09:00', 15)).toBe('10:15');
    expect(roundToStep('10:22', '09:10', 20)).toBe('10:10');
    expect(roundToStep('08:40', '09:00', 15)).toBe('09:00');
  });

  it('names the part of the day for the SlotPicker groups', () => {
    expect(partOfDay('11:45')).toBe('morning');
    expect(partOfDay('12:00')).toBe('afternoon');
    expect(partOfDay('17:00')).toBe('evening');
  });

  it('covers every band and booking of the day in whole hours (backlog A-04-06 N2)', () => {
    expect(
      hoursToCover([
        { from: '09:00', to: '13:00' },
        { from: '17:00', to: '20:30' },
        { from: '07:45', to: '08:15' },
      ]),
    ).toEqual({ from: 7, to: 21 });
    expect(hoursToCover([{ from: '00:00', to: '24:00' }])).toEqual({ from: 0, to: 24 });
    expect(hoursToCover([])).toEqual({ from: 8, to: 14 });
  });
});
