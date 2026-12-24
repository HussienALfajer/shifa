// Spec A-09 criteria 2, 3, 8, 19 (slice A-09-03; ADR-0036): when a message may leave, by a fixed
// clock: the quiet hours' edges in another zone and over a change of the clocks, the reminder that
// goes the evening before, the booking made too late for one, and the gap between two sends.
import { describe, expect, it } from 'vitest';
import {
  gapMs,
  installmentWindow,
  isQuiet,
  newsWindow,
  outOfQuiet,
  postponed,
  quietEnd,
  reminderWindow,
} from '../../src/modules/messaging/engine/timing.ts';
import { wallClockOf } from '../../src/modules/scheduling/index.ts';

const ZONE = 'Asia/Damascus';
const KEY = 'reminder:a';
/** Damascus is three hours ahead all year. */
const at = (day: number, time: string) => new Date(`2026-12-${String(day)}T${time}:00+03:00`);
const local = (d: Date | undefined, zone = ZONE) => {
  if (d === undefined) return null;
  const { date, time } = wallClockOf(d, zone);
  return `${date.slice(8)} ${time}`;
};

describe('the quiet hours', () => {
  it('begin at 21:00 and end at 08:00 on the branch’s own clock', () => {
    expect(
      ['20:59', '21:00', '00:00', '07:59', '08:00'].map((t) => isQuiet(at(23, t), ZONE)),
    ).toEqual([false, true, true, true, false]);
    // 18:30 in Damascus is 22:30 in Bangkok.
    expect(isQuiet(at(23, '18:30'), 'Asia/Bangkok')).toBe(true);
    expect(local(quietEnd(at(23, '21:00'), ZONE))).toBe('24 08:00');
    expect(local(quietEnd(at(24, '03:00'), ZONE))).toBe('24 08:00');
    expect(quietEnd(at(24, '12:00'), ZONE)).toEqual(at(24, '12:00'));
  });

  it('end at 08:00 of the clock on the night it changes', () => {
    // Berlin goes from 02:00 to 03:00 on 29 March 2026.
    const night = new Date('2026-03-28T23:00:00+01:00');
    expect(quietEnd(night, 'Europe/Berlin')).toEqual(new Date('2026-03-29T08:00:00+02:00'));
  });

  it('spread what waited over the half hour after them, always alike for one message', () => {
    const times = Array.from({ length: 200 }, (_, i) =>
      outOfQuiet(at(23, '23:00'), ZONE, `m${String(i)}`).getTime(),
    );
    expect(Math.min(...times)).toBeGreaterThanOrEqual(at(24, '08:00').getTime());
    expect(Math.max(...times)).toBeLessThan(at(24, '08:30').getTime());
    expect(new Set(times).size).toBeGreaterThan(150);
    expect(outOfQuiet(at(23, '23:00'), ZONE, 'm7').getTime()).toBe(times[7]);
  });
});

describe('a booking, a move or a cancellation', () => {
  it('leaves at once, or in the morning; not at all after the time it is of', () => {
    const news = (now: Date, by: Date) => newsWindow({ now, by, zone: ZONE, key: KEY });
    expect(news(at(23, '12:00'), at(25, '10:00'))).toEqual({
      dueAt: at(23, '12:00'),
      latestAt: at(23, '18:00'),
    });
    expect(news(at(23, '12:00'), at(23, '14:00'))?.latestAt).toEqual(at(23, '14:00'));
    expect(news(at(23, '22:00'), at(25, '10:00'))?.dueAt.getTime()).toBeGreaterThanOrEqual(
      at(24, '08:00').getTime(),
    );
    expect(news(at(23, '22:00'), at(24, '08:00'))).toBeNull();
  });
});

describe('the reminders', () => {
  const reminder = (
    startsAt: Date,
    of: { now?: Date; madeAt?: Date; event?: 'reminder' | 'reminder_soon' } = {},
  ) => {
    const now = of.now ?? at(20, '12:00');
    const { event = 'reminder', madeAt = now } = of;
    return reminderWindow({ event, now, madeAt, startsAt, zone: ZONE, key: KEY });
  };

  it('go a day before, and two hours before', () => {
    expect(reminder(at(24, '10:15'))?.dueAt).toEqual(at(23, '10:15'));
    expect(reminder(at(24, '10:15'), { event: 'reminder_soon' })?.dueAt).toEqual(at(24, '08:15'));
  });

  it('go the evening before when their hour is quiet', () => {
    const early = reminder(at(24, '07:30'))?.dueAt;
    expect(early?.getTime()).toBeGreaterThanOrEqual(at(22, '20:00').getTime());
    expect(early?.getTime()).toBeLessThan(at(22, '21:00').getTime());
    expect(local(reminder(at(24, '21:30'))?.dueAt)).toMatch(/^23 20:/);
    // Two hours before 09:00 is 07:00: the evening of the day before.
    expect(local(reminder(at(24, '09:00'), { event: 'reminder_soon' })?.dueAt)).toMatch(/^23 20:/);
  });

  it('are left out for an appointment made less than 24 hours ahead', () => {
    const startsAt = at(24, '10:00');
    expect(reminder(startsAt, { now: at(23, '10:01') })).toBeNull();
    expect(reminder(startsAt, { now: at(23, '10:00') })).not.toBeNull();
    // Switched on late: the booking is old enough, so the reminder still goes.
    const late = reminder(startsAt, { now: at(23, '15:00'), madeAt: at(20, '12:00') });
    expect(late).toEqual({ dueAt: at(23, '15:00'), latestAt: at(24, '03:00') });
  });

  it('are not sent when no allowed hour is left before the appointment', () => {
    const of = { now: at(24, '07:00'), madeAt: at(20, '12:00') };
    expect(reminder(at(24, '08:20'), of)).toBeNull();
  });

  it('of an installment go on the day before it from 10:00 to noon, and never after that day', () => {
    const of = (now: Date) =>
      installmentWindow({ now, dueDay: '2026-12-24', zone: ZONE, key: KEY });
    const usual = of(at(22, '12:00'));
    expect(usual?.dueAt.getTime()).toBeGreaterThanOrEqual(at(23, '10:00').getTime());
    expect(usual?.dueAt.getTime()).toBeLessThan(at(23, '12:00').getTime());
    expect(usual?.latestAt).toEqual(at(23, '21:00'));
    expect(of(at(23, '16:00'))?.dueAt).toEqual(at(23, '16:00'));
    expect(of(at(23, '21:00'))).toBeNull();
  });
});

describe('what still waits when the quiet hours begin', () => {
  it('goes on in the morning, but not past its use, and an installment’s not at all', () => {
    const row = { event: 'moved', key: KEY, latestAt: at(23, '21:30'), endsAt: at(24, '12:00') };
    const next = postponed(row, at(23, '21:05'), ZONE);
    expect(local(next?.dueAt)).toMatch(/^24 08:/);
    expect(next?.latestAt.getTime()).toBeGreaterThan(at(24, '10:00').getTime() - 1);
    expect(postponed({ ...row, endsAt: at(24, '08:00') }, at(23, '21:05'), ZONE)).toBeNull();
    expect(postponed({ ...row, event: 'installment' }, at(23, '21:05'), ZONE)).toBeNull();
  });
});

describe('the gap between two sends', () => {
  it('is from 20 to 60 seconds', () => {
    expect([gapMs(0), gapMs(0.5), gapMs(1)]).toEqual([20_000, 40_000, 60_000]);
  });
});
