// A-04 criterion 1 and the edge case on daylight saving (slice A-04-04 review N4): free time in a
// zone with a clock change. A shift's instants come from the day resolver (zone.ts rules); starts
// step in real minutes from the shift's first instant, so a 01:00–04:00 shift on the night Berlin
// skips 02:00–03:00 lasts two real hours and offers starts on its real timeline; a booking's start
// is checked on the same timeline.
import { describe, expect, it } from 'vitest';
import { expectedAt, slotShiftAt, slotStarts } from '../../src/modules/appointments/free-time.ts';
import { resolveShifts } from '../../src/modules/scheduling/resolve.ts';

/** 2027-03-28 is a Sunday (weekday 1, OD-61); Berlin moves from UTC+1 to UTC+2 at 02:00. */
const DATE = '2027-03-28';
const shifts = resolveShifts({
  weeks: [
    {
      from: '2027-01-01',
      until: null,
      shifts: [{ weekday: 1, start: 60, end: 240, mode: 'slot', capacity: null }],
    },
  ],
  stepMinutes: 30,
  exceptions: [],
  zone: 'Europe/Berlin',
  dates: [DATE],
});

describe('free time across a spring-forward night', () => {
  it('offers starts on the shift’s real two hours', () => {
    const starts = slotStarts({
      shifts,
      durationMinutes: 20,
      bufferMinutes: 0,
      roomIds: [],
      doctorBusy: [],
      roomBusy: new Map(),
      now: new Date('2027-01-01T00:00:00Z'),
    }).map((s) => s.start.toISOString());
    expect(starts).toEqual([
      '2027-03-28T00:00:00.000Z',
      '2027-03-28T00:30:00.000Z',
      '2027-03-28T01:00:00.000Z',
      '2027-03-28T01:30:00.000Z',
    ]);
  });

  it('accepts a booking on that timeline and refuses one past the shift’s end', () => {
    expect(slotShiftAt(shifts, new Date('2027-03-28T01:00:00Z'), 20, 0)).not.toBeNull();
    expect(slotShiftAt(shifts, new Date('2027-03-28T01:50:00Z'), 20, 0)).toBeNull();
  });

  it('spreads queue numbers over the real length', () => {
    const [shift] = shifts;
    if (!shift) throw new Error('no shift');
    expect(expectedAt(shift, 4, 3).toISOString()).toBe('2027-03-28T01:00:00.000Z');
  });
});
