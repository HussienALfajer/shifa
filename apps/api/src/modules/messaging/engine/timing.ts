// When a message may leave (spec A-09 criteria 2, 3, 19; slice A-09-03; ADR-0036), as pure functions
// of the clock and the branch's zone. Nothing leaves by itself from 21:00 to 08:00 on the branch's
// clock. A reminder that falls into those hours goes the evening before; anything else waits for the
// morning, spread after 08:00 so that a clinic's number does not open the day with a burst.
import { createHash } from 'node:crypto';
import { MESSAGE_RULES } from '@shifa/contracts';
import { addDays, instantOf, wallClockOf } from '../../scheduling/index.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** The first sends of a day leave over this long. */
const MORNING_SPREAD = 30 * MINUTE;
const EVENING = '20:00';
const EVENING_SPREAD = 50 * MINUTE;

export interface Window {
  /** Not before. */
  dueAt: Date;
  /** Not by itself after: then a member sends it, or nobody does. */
  latestAt: Date;
}

const plus = (at: Date, ms: number) => new Date(at.getTime() + ms);
const earliest = (...times: Date[]) => new Date(Math.min(...times.map((t) => t.getTime())));

/** Always the same place in a spread for the same message: from 0 up to 1. */
export function placeOf(key: string): number {
  return createHash('sha256').update(key).digest().readUInt32BE(0) / 2 ** 32;
}

export function isQuiet(at: Date, zone: string): boolean {
  const { time } = wallClockOf(at, zone);
  return time >= MESSAGE_RULES.quietFrom || time < MESSAGE_RULES.quietTo;
}

/** `at`, or the end of the quiet hours it lies in. */
export function quietEnd(at: Date, zone: string): Date {
  if (!isQuiet(at, zone)) return at;
  const { date, time } = wallClockOf(at, zone);
  const day = time >= MESSAGE_RULES.quietFrom ? addDays(date, 1) : date;
  return instantOf(day, MESSAGE_RULES.quietTo, zone);
}

/** `at`, or in the quiet hours the morning after them with the message's place in the spread. */
export function outOfQuiet(at: Date, zone: string, key: string): Date {
  if (!isQuiet(at, zone)) return at;
  return plus(quietEnd(at, zone), placeOf(key) * MORNING_SPREAD);
}

/** Still waiting when the quiet hours begin: the morning after; null when that is no use. */
export function postponed(
  row: { event: string; key: string; latestAt: Date; endsAt: Date },
  now: Date,
  zone: string,
): Window | null {
  // An installment's reminder belongs to the day before it (criterion 8).
  if (row.event === 'installment') return null;
  const dueAt = outOfQuiet(now, zone, row.key);
  if (dueAt >= row.endsAt) return null;
  const later = earliest(plus(dueAt, 2 * HOUR), row.endsAt);
  return { dueAt, latestAt: row.latestAt > later ? row.latestAt : later };
}

/** The evening that ended before the quiet hours `at` lies in. */
function eveningBefore(at: Date, zone: string, key: string): Date {
  const { date, time } = wallClockOf(at, zone);
  const day = time >= MESSAGE_RULES.quietFrom ? date : addDays(date, -1);
  return plus(instantOf(day, EVENING, zone), placeOf(key) * EVENING_SPREAD);
}

/**
 * A booking, move or cancellation: now, or in the morning. `by` is when the patient must know: the
 * appointment's time, and of a move the old one too. Null when the morning is already too late.
 */
export function newsWindow(of: { now: Date; by: Date; zone: string; key: string }): Window | null {
  const dueAt = outOfQuiet(of.now, of.zone, of.key);
  if (dueAt >= of.by) return null;
  return { dueAt, latestAt: earliest(of.by, plus(dueAt, 6 * HOUR)) };
}

/**
 * The reminder a day (`reminder`) or two hours (`reminder_soon`) before; null for an appointment
 * made less than 24 hours ahead, whose confirmation is enough (criterion 2), and when no allowed
 * hour is left before it.
 */
export function reminderWindow(of: {
  event: 'reminder' | 'reminder_soon';
  now: Date;
  /** When the appointment got this time. */
  madeAt: Date;
  startsAt: Date;
  zone: string;
  key: string;
}): Window | null {
  const { now, madeAt, startsAt, zone, key } = of;
  if (startsAt.getTime() - madeAt.getTime() < DAY) return null;
  const soon = of.event === 'reminder_soon';
  const usual = plus(startsAt, soon ? -2 * HOUR : -DAY);
  let dueAt = isQuiet(usual, zone) ? eveningBefore(usual, zone, key) : usual;
  // That evening is over already: the next morning, while it is still before the appointment.
  if (dueAt <= now) dueAt = outOfQuiet(now, zone, key);
  const latestAt = earliest(
    plus(startsAt, soon ? -30 * MINUTE : -HOUR),
    plus(dueAt, soon ? 2 * HOUR : 12 * HOUR),
  );
  return dueAt < latestAt ? { dueAt, latestAt } : null;
}

/** An installment's reminder: the day before it, from 10:00 to noon; null once that day is over. */
export function installmentWindow(of: {
  now: Date;
  dueDay: string;
  zone: string;
  key: string;
}): Window | null {
  const day = addDays(of.dueDay, -1);
  const usual = plus(instantOf(day, '10:00', of.zone), placeOf(of.key) * 2 * HOUR);
  const dueAt = usual < of.now ? of.now : usual;
  const latestAt = instantOf(day, MESSAGE_RULES.quietFrom, of.zone);
  return dueAt < latestAt ? { dueAt, latestAt } : null;
}

/** Between two messages of one clinic (ADR-0036). `random` is from 0 up to 1. */
export const gapMs = (random: number): number => Math.round((20 + random * 40) * 1000);

/** Messages a clinic's number sends in any 60 minutes (ADR-0036; a platform value, OD-12). */
export const HOURLY_CAP = 30;

/** Of these, to one phone (OD-283): a family's bookings fit, a member moving one back and forth not. */
export const PHONE_CAP = 6;
