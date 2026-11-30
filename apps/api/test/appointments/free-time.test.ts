// A-04 criteria 8, 9, 12, 32 and the edge cases on buffers and long types (slice A-04-04): the pure
// free-time functions. Starts at the step from each slot shift's start, where start + duration +
// buffer fits in the shift; none overlapping the doctor's busy ranges; with a type that lists
// rooms, at least one listed room free (in the rooms' order); past starts dropped. A booking's
// start is checked on the same grid (`slotShiftAt`). A queue number's expected time is the shift
// start + (number − 1) × shift length ÷ capacity. 2026-12-05 is a Saturday (weekday 0, OD-61);
// Damascus is UTC+3.
import { describe, expect, it } from 'vitest';
import {
  type Busy,
  expectedAt,
  type SlotInput,
  slotShiftAt,
  slotStarts,
} from '../../src/modules/appointments/free-time.ts';
import {
  type ResolverException,
  type ResolverShift,
  resolveShifts,
} from '../../src/modules/scheduling/resolve.ts';

const DAMASCUS = 'Asia/Damascus';
const H = (h: number, m = 0) => h * 60 + m;
const SAT = '2026-12-05';
const slot = (weekday: number, start: number, end: number): ResolverShift => ({
  weekday,
  start,
  end,
  mode: 'slot',
  capacity: null,
});

function shiftsOf(
  shifts: ResolverShift[],
  { step = 15, exceptions = [] as ResolverException[], dates = [SAT] } = {},
) {
  return resolveShifts({
    weeks: [{ from: '2026-11-01', until: null, shifts }],
    stepMinutes: step,
    exceptions,
    zone: DAMASCUS,
    dates,
  });
}

/** Damascus wall clock of a date as an instant. */
const at = (date: string, time: string) => new Date(`${date}T${time}:00+03:00`);
const LONG_AGO = new Date('2026-01-01T00:00:00Z');

function starts(input: Partial<SlotInput> & Pick<SlotInput, 'shifts'>, freeOnly = true) {
  return slotStarts({
    durationMinutes: 20,
    bufferMinutes: 0,
    roomIds: [],
    doctorBusy: [],
    roomBusy: new Map(),
    now: LONG_AGO,
    ...input,
  })
    .filter((s) => !freeOnly || s.free)
    .map((s) => s.start.toISOString());
}

const iso = (date: string, time: string) => at(date, time).toISOString();

describe('slot starts', () => {
  it('steps from each shift’s start on a day of several shifts', () => {
    const shifts = shiftsOf([slot(0, H(9), H(10)), slot(0, H(17), H(18))]);
    expect(starts({ shifts })).toEqual([
      iso(SAT, '09:00'),
      iso(SAT, '09:15'),
      iso(SAT, '09:30'),
      iso(SAT, '17:00'),
      iso(SAT, '17:15'),
      iso(SAT, '17:30'),
    ]);
  });

  it('keeps start + duration + buffer inside the shift', () => {
    const shifts = shiftsOf([slot(0, H(9), H(10))]);
    // 20 + 10 = 30 minutes: 09:30 is the last start that ends by 10:00.
    expect(starts({ shifts, bufferMinutes: 10 })).toEqual([
      iso(SAT, '09:00'),
      iso(SAT, '09:15'),
      iso(SAT, '09:30'),
    ]);
  });

  it('never offers a type longer than the shift', () => {
    const shifts = shiftsOf([slot(0, H(9), H(9, 30))]);
    expect(starts({ shifts, durationMinutes: 45 })).toEqual([]);
  });

  it.each([5, 10, 15, 20, 30])('uses the schedule’s step of %i minutes', (step) => {
    const shifts = shiftsOf([slot(0, H(9), H(10))], { step });
    const got = starts({ shifts, durationMinutes: 5 });
    expect(got[0]).toBe(iso(SAT, '09:00'));
    expect(got[1]).toBe(new Date(at(SAT, '09:00').getTime() + step * 60_000).toISOString());
    expect(got).toHaveLength(Math.floor((60 - 5) / step) + 1);
  });

  it('drops the time a leave or a closure takes away', () => {
    const leave: ResolverException = {
      kind: 'leave',
      from: SAT,
      to: SAT,
      start: H(9, 30),
      end: H(12),
    };
    const shifts = shiftsOf([slot(0, H(9), H(13))], { exceptions: [leave] });
    expect(starts({ shifts })).toEqual([
      iso(SAT, '09:00'),
      iso(SAT, '12:00'),
      iso(SAT, '12:15'),
      iso(SAT, '12:30'),
    ]);
    const closure: ResolverException = { kind: 'closure', from: SAT, to: SAT };
    expect(starts({ shifts: shiftsOf([slot(0, H(9), H(13))], { exceptions: [closure] }) })).toEqual(
      [],
    );
  });

  it('leaves out starts overlapping the doctor’s busy ranges (end + buffer included)', () => {
    const shifts = shiftsOf([slot(0, H(9), H(10))]);
    const busy: Busy[] = [{ start: at(SAT, '09:10'), end: at(SAT, '09:35') }];
    expect(starts({ shifts })).toHaveLength(3);
    // 09:00–09:20 and 09:15–09:35 meet the busy range; 09:35 is not on the step.
    expect(starts({ shifts, doctorBusy: busy })).toEqual([]);
    const touching: Busy[] = [{ start: at(SAT, '09:20'), end: at(SAT, '09:30') }];
    // 09:00–09:20 touches the range without overlapping it; 09:30–09:50 is after it.
    expect(starts({ shifts, doctorBusy: touching })).toEqual([
      iso(SAT, '09:00'),
      iso(SAT, '09:30'),
    ]);
  });

  it('needs one of the type’s rooms free, listing the free ones in the rooms’ order', () => {
    const shifts = shiftsOf([slot(0, H(9), H(9, 40))]);
    const roomBusy = new Map<string, Busy[]>([
      ['r1', [{ start: at(SAT, '09:00'), end: at(SAT, '09:15') }]],
      ['r2', [{ start: at(SAT, '09:00'), end: at(SAT, '09:40') }]],
    ]);
    const got = slotStarts({
      shifts,
      durationMinutes: 20,
      bufferMinutes: 0,
      roomIds: ['r2', 'r1'],
      doctorBusy: [],
      roomBusy,
      now: LONG_AGO,
    });
    expect(got.map((s) => [s.start.toISOString(), s.free, s.freeRoomIds])).toEqual([
      [iso(SAT, '09:00'), false, []],
      [iso(SAT, '09:15'), true, ['r1']],
    ]);
    // A type without rooms ignores the rooms' bookings.
    expect(starts({ shifts, roomBusy })).toHaveLength(2);
  });

  it('never offers a past start, taken or free (the injected now)', () => {
    const shifts = shiftsOf([slot(0, H(9), H(10))]);
    expect(starts({ shifts, now: at(SAT, '09:20') }, false)).toEqual([iso(SAT, '09:30')]);
    // A start equal to now has passed.
    expect(starts({ shifts, now: at(SAT, '09:15') })).toEqual([iso(SAT, '09:30')]);
  });

  it('marks taken starts (for an overbook) and keeps their date and shift', () => {
    const shifts = shiftsOf([slot(0, H(9), H(9, 30))]);
    const got = slotStarts({
      shifts,
      durationMinutes: 15,
      bufferMinutes: 0,
      roomIds: [],
      doctorBusy: [{ start: at(SAT, '09:00'), end: at(SAT, '09:15') }],
      roomBusy: new Map(),
      now: LONG_AGO,
    });
    expect(got.map((s) => [s.date, s.shiftStartMinute, s.free])).toEqual([
      [SAT, H(9), false],
      [SAT, H(9), true],
    ]);
  });

  it('ignores queue shifts', () => {
    const shifts = shiftsOf([
      { weekday: 0, start: H(17), end: H(21), mode: 'queue', capacity: 30 },
    ]);
    expect(starts({ shifts })).toEqual([]);
  });
});

describe('a booking’s start', () => {
  const shifts = shiftsOf([slot(0, H(9), H(10)), slot(0, H(17), H(18))]);

  it('is on a slot shift’s step and fits with its buffer', () => {
    expect(slotShiftAt(shifts, at(SAT, '09:15'), 20, 10)?.startMinute).toBe(H(9));
    expect(slotShiftAt(shifts, at(SAT, '17:30'), 20, 10)?.startMinute).toBe(H(17));
  });

  it('is outside the hours off the step, past the end or between shifts', () => {
    expect(slotShiftAt(shifts, at(SAT, '09:05'), 20, 0)).toBeNull();
    expect(slotShiftAt(shifts, at(SAT, '09:45'), 20, 0)).toBeNull();
    expect(slotShiftAt(shifts, at(SAT, '09:30'), 20, 15)).toBeNull();
    expect(slotShiftAt(shifts, at(SAT, '13:00'), 20, 0)).toBeNull();
    expect(slotShiftAt(shifts, at('2026-12-06', '09:00'), 20, 0)).toBeNull();
  });
});

describe('a queue number’s expected time', () => {
  it('is start + (number − 1) × length ÷ capacity', () => {
    const shift = { start: at(SAT, '17:00'), end: at(SAT, '21:00') };
    expect(expectedAt(shift, 30, 1).toISOString()).toBe(iso(SAT, '17:00'));
    // The story's «الرقم 13» of 30 in 17:00–21:00: 12 × 8 min = 18:36.
    expect(expectedAt(shift, 30, 13).toISOString()).toBe(iso(SAT, '18:36'));
    expect(expectedAt(shift, 30, 30).toISOString()).toBe(iso(SAT, '20:52'));
  });

  it('rounds to the whole minute', () => {
    const shift = { start: at(SAT, '09:00'), end: at(SAT, '10:00') };
    expect(expectedAt(shift, 7, 2).toISOString()).toBe(iso(SAT, '09:09'));
  });
});
