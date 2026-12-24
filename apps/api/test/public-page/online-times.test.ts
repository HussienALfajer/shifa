// Spec A-11a criteria 9, 14, 15, 64 (slice A-11a-02): each online rule at its edges, in the branch's
// zone. Pure: one doctor in Damascus (UTC+3), times 09:00 to 10:00 and a queue 17:00 to 21:00.
import { describe, expect, it } from 'vitest';
import type { FreeTimeFacts } from '../../src/modules/appointments/index.ts';
import {
  freeDay,
  hasPlace,
  mergedFacts,
  nearestOf,
  nearness,
  type OnlineLimits,
  offerOf,
} from '../../src/modules/public-page/online-times.ts';
import { openNow } from '../../src/modules/public-page/times.service.ts';
import type { ResolvedShift } from '../../src/modules/scheduling/index.ts';

const ZONE = 'Asia/Damascus';
const D1 = '2026-12-24';
const D2 = '2026-12-25';
const at = (date: string, time: string) => new Date(`${date}T${time}:00+03:00`);
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const rule = (changed: Partial<OnlineLimits> = {}): OnlineLimits => ({
  daysAhead: 30,
  noticeHours: 0,
  approval: false,
  ...changed,
});

const shift = (
  date: string,
  from: string,
  to: string,
  mode: 'slot' | 'queue' = 'slot',
): ResolvedShift => ({
  date,
  startMinute: minutes(from),
  endMinute: minutes(to),
  start: at(date, from),
  end: at(date, to),
  mode,
  stepMinutes: mode === 'slot' ? 30 : null,
  capacity: mode === 'queue' ? 8 : null,
  source: 'week',
});
const starts = (date: string, ...times: string[]) =>
  times.map((time) => ({
    start: at(date, time),
    date,
    shiftStartMinute: 540,
    freeRoomIds: [],
    free: true,
  }));
const factsOf = (part: Partial<FreeTimeFacts>): FreeTimeFacts => ({
  shifts: [],
  slots: [],
  counters: new Map(),
  places: new Map(),
  ...part,
});
const slots = factsOf({
  shifts: [shift(D1, '09:00', '10:00'), shift(D2, '09:00', '10:00')],
  slots: [...starts(D1, '09:00', '09:30'), ...starts(D2, '09:00', '09:30')],
});
const timesAt = (
  now: Date,
  facts: FreeTimeFacts,
  limits = rule(),
  numberNow: number | null = null,
) => ({ offer: offerOf(limits, ZONE, now), facts, numberNow: () => numberNow });
const iso = (date: string, time: string) => at(date, time).toISOString();

describe('the least notice (criteria 14, 64)', () => {
  it('offers a time from the notice on, the edge included', () => {
    const day = (now: string, limits: OnlineLimits) =>
      freeDay(timesAt(at(D1, now), slots, limits), D1).times;
    expect(day('07:00', rule({ noticeHours: 2 }))).toEqual([iso(D1, '09:00'), iso(D1, '09:30')]);
    expect(day('07:01', rule({ noticeHours: 2 }))).toEqual([iso(D1, '09:30')]);
    expect(day('07:31', rule({ noticeHours: 2 }))).toEqual([]);
  });

  it('with approval leaves three hours, whatever a shorter notice says', () => {
    const day = (now: string, noticeHours: number) =>
      freeDay(timesAt(at(D1, now), slots, rule({ noticeHours, approval: true })), D1).times.length;
    expect(day('06:00', 0)).toBe(2);
    expect(day('06:01', 0)).toBe(1);
    expect(day('06:31', 2)).toBe(0);
    // A longer notice stands.
    expect(day('05:00', 4)).toBe(2);
    expect(day('05:01', 4)).toBe(1);
  });
});

describe('how far ahead (criterion 14)', () => {
  it('counts days in the branch’s zone, the last one included', () => {
    // 23:30 in Damascus: still the 24th there, and in UTC; at 00:30 the 25th there alone.
    expect(offerOf(rule({ daysAhead: 1 }), ZONE, at(D1, '23:30'))).toMatchObject({
      today: D1,
      until: D2,
    });
    expect(offerOf(rule({ daysAhead: 1 }), ZONE, at(D2, '00:30'))).toMatchObject({
      today: D2,
      until: '2026-12-26',
    });
  });

  it('offers nothing past it', () => {
    const later = factsOf({
      shifts: [shift('2026-12-26', '09:00', '10:00')],
      slots: starts('2026-12-26', '09:00'),
    });
    const now = at(D1, '12:00');
    expect(nearestOf(timesAt(now, later, rule({ daysAhead: 1 })))).toEqual({
      kind: 'none',
      searchedUntil: D2,
    });
    expect(nearestOf(timesAt(now, later, rule({ daysAhead: 2 })))).toMatchObject({
      kind: 'slot',
      date: '2026-12-26',
    });
  });
});

describe('a queue shift (criterion 15)', () => {
  const evening = (taken: number, counter = taken) =>
    factsOf({
      shifts: [shift(D1, '17:00', '21:00', 'queue'), shift(D2, '17:00', '21:00', 'queue')],
      counters: new Map([[`${D1} 1020`, counter]]),
      places: new Map([[`${D1} 1020`, taken]]),
    });

  it('gives the next number and its hour; the notice does not hold it back', () => {
    const times = timesAt(at(D1, '16:59'), evening(3, 5), rule({ noticeHours: 48 }));
    expect(freeDay(times, D1).queues).toEqual([
      {
        date: D1,
        shiftId: '17:00',
        now: null,
        // Numbers given and cancelled are not given again; the hour follows the places taken.
        nextNumber: 6,
        expectedAt: iso(D1, '18:30'),
        openUntil: iso(D1, '21:00'),
        full: null,
      },
    ]);
  });

  it('is open until the shift ends, and never promises an hour that has passed', () => {
    const late = timesAt(at(D1, '20:59'), evening(3), rule(), 3);
    expect(freeDay(late, D1).queues[0]).toMatchObject({
      now: 3,
      nextNumber: 4,
      expectedAt: iso(D1, '20:59'),
    });
    expect(freeDay(timesAt(at(D1, '21:00'), evening(3)), D1)).toMatchObject({
      queues: [],
      closed: false,
    });
  });

  it('says it is full and when the next opens, not how many or who', () => {
    const full = timesAt(at(D1, '18:00'), evening(8), rule(), 2);
    expect(freeDay(full, D1).queues[0]).toMatchObject({
      nextNumber: null,
      expectedAt: null,
      full: { opensAt: iso(D2, '17:00') },
    });
    expect(nearestOf(full)).toEqual({ kind: 'full', date: D1, opensAt: iso(D2, '17:00') });
    // Overbooked reads the same as full.
    expect(freeDay(timesAt(at(D1, '18:00'), evening(11), rule(), 2), D1)).toEqual(
      freeDay(full, D1),
    );
    expect(nearestOf(timesAt(at(D1, '18:00'), evening(8), rule({ daysAhead: 1 }), 2)).kind).toBe(
      'full',
    );
  });

  it('shows the number in the room on its own day only', () => {
    const days = timesAt(at(D1, '18:00'), evening(3), rule(), 2);
    expect(freeDay(days, D2).queues[0]?.now).toBeNull();
  });
});

describe('the nearest and the days', () => {
  it('takes the queue that is open before a later time, and a sooner time before it', () => {
    const both = factsOf({
      shifts: [...slots.shifts, shift(D1, '17:00', '21:00', 'queue')],
      slots: slots.slots,
    });
    expect(nearestOf(timesAt(at(D1, '08:00'), both)).kind).toBe('slot');
    expect(nearestOf(timesAt(at(D1, '12:00'), both))).toMatchObject({
      kind: 'queue',
      nextNumber: 1,
      startsAt: iso(D1, '17:00'),
    });
  });

  it('leaves out a taken time without saying why, and tells a closed day', () => {
    const taken = factsOf({
      ...slots,
      slots: slots.slots.map((s, i) => ({ ...s, free: i !== 0 })),
    });
    const times = timesAt(at(D1, '08:00'), taken);
    expect(freeDay(times, D1)).toEqual({
      date: D1,
      times: [iso(D1, '09:30')],
      queues: [],
      closed: false,
    });
    expect(freeDay(times, '2026-12-27')).toMatchObject({ times: [], closed: true });
    expect(hasPlace(freeDay(times, '2026-12-27'))).toBe(false);
  });

  it('orders doctors: a time, then full until one opens, then nothing, then off', () => {
    const order = [
      nearness({ kind: 'slot', startsAt: iso(D1, '09:00') }),
      nearness({ kind: 'queue', expectedAt: iso(D1, '18:00') }),
      nearness({ kind: 'full', opensAt: iso(D2, '17:00') }),
      nearness({ kind: 'none', searchedUntil: D2 }),
      nearness(null),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(5);
  });

  it('joins several types: free for any of them', () => {
    const one = factsOf({ shifts: slots.shifts, slots: starts(D1, '09:30') });
    const two = factsOf({ shifts: slots.shifts, slots: starts(D1, '09:00', '09:30') });
    expect(mergedFacts([one, two])?.slots.map((s) => s.start.toISOString())).toEqual([
      iso(D1, '09:00'),
      iso(D1, '09:30'),
    ]);
    expect(mergedFacts([])).toBeNull();
  });
});

describe('open now', () => {
  it('until the doctors at work have all finished, joined shifts as one', () => {
    const today = [
      shift(D1, '09:00', '11:00'),
      shift(D1, '10:00', '13:00'),
      shift(D1, '17:00', '21:00', 'queue'),
    ];
    expect(openNow(today, at(D1, '08:59'))).toBeNull();
    expect(openNow(today, at(D1, '09:00'))).toEqual(at(D1, '13:00'));
    expect(openNow(today, at(D1, '13:00'))).toBeNull();
    expect(openNow(today, at(D1, '20:00'))).toEqual(at(D1, '21:00'));
  });
});
