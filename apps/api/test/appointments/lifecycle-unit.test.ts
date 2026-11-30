// A-04 criteria 15, 34 (slice A-04-05 part 1; A-05 extends the table): the one table of allowed
// moves. Booked → confirmed, rescheduled or cancelled; confirmed → rescheduled or cancelled;
// cancelled → nothing (`appointment_cancelled`). Once its time has passed (a slot's start, a queue
// shift's end), an appointment may only be cancelled (`appointment_past`); confirming twice is a
// `conflict`.
import { describe, expect, it } from 'vitest';
import { allowedMoves, hasPassed, refusalOf } from '../../src/modules/appointments/lifecycle.ts';

const NOW = new Date('2026-12-10T10:00:00.000Z');

describe('refusalOf', () => {
  it('lets a booked appointment be confirmed, moved or cancelled', () => {
    for (const action of ['confirm', 'reschedule', 'cancel'] as const) {
      expect(refusalOf('booked', action, false)).toBeNull();
    }
  });

  it('lets a confirmed one be moved or cancelled, not confirmed again', () => {
    expect(refusalOf('confirmed', 'confirm', false)).toBe('conflict');
    expect(refusalOf('confirmed', 'reschedule', false)).toBeNull();
    expect(refusalOf('confirmed', 'cancel', false)).toBeNull();
  });

  it('refuses every move of a cancelled one', () => {
    for (const action of ['confirm', 'reschedule', 'cancel'] as const) {
      expect(refusalOf('cancelled', action, false)).toBe('appointment_cancelled');
      expect(refusalOf('cancelled', action, true)).toBe('appointment_cancelled');
    }
  });

  it('once passed, only a cancellation', () => {
    expect(refusalOf('booked', 'confirm', true)).toBe('appointment_past');
    expect(refusalOf('booked', 'reschedule', true)).toBe('appointment_past');
    expect(refusalOf('booked', 'cancel', true)).toBeNull();
    expect(refusalOf('confirmed', 'reschedule', true)).toBe('appointment_past');
    expect(refusalOf('confirmed', 'cancel', true)).toBeNull();
  });
});

describe('allowedMoves', () => {
  it('follows the table', () => {
    expect(allowedMoves('booked', false)).toEqual({
      confirm: true,
      reschedule: true,
      cancel: true,
    });
    expect(allowedMoves('confirmed', false)).toEqual({
      confirm: false,
      reschedule: true,
      cancel: true,
    });
    expect(allowedMoves('booked', true)).toEqual({
      confirm: false,
      reschedule: false,
      cancel: true,
    });
    expect(allowedMoves('cancelled', false)).toEqual({
      confirm: false,
      reschedule: false,
      cancel: false,
    });
  });
});

describe('hasPassed', () => {
  const start = new Date('2026-12-10T09:00:00.000Z');
  const end = new Date('2026-12-10T13:00:00.000Z');
  it('a slot has passed at its start', () => {
    expect(hasPassed({ startsAt: start, endsAt: end, queueNumber: null }, NOW)).toBe(true);
    expect(hasPassed({ startsAt: NOW, endsAt: end, queueNumber: null }, NOW)).toBe(true);
    const ahead = new Date(NOW.getTime() + 60_000);
    expect(hasPassed({ startsAt: ahead, endsAt: end, queueNumber: null }, NOW)).toBe(false);
  });

  it('a queue booking has passed when its shift has ended', () => {
    expect(hasPassed({ startsAt: start, endsAt: end, queueNumber: 4 }, NOW)).toBe(false);
    expect(hasPassed({ startsAt: start, endsAt: NOW, queueNumber: 4 }, NOW)).toBe(true);
  });
});
