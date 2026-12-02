// Spec A-05 criteria 11, 12 (slice A-05-04): the expected time of each waiting patient is now (or
// the occurrence's start, if later) plus what is left of the visit in the room plus the lengths of
// those ahead, each the doctor's pace (the average room time of their last 20 visits done in 30
// days) or, without one, the patient's type duration; plus the delay in minutes; «بدأ» counts
// from now even before the start. Never stored: computed on every read.
import { describe, expect, it } from 'vitest';
import { expectedTimes, paceMinutes, visitMinutes } from '../../src/modules/queue/expected.ts';

const T = (time: string) => new Date(`2026-12-05T${time}:00Z`);
const MIN = 60_000;
const iso = (m: Map<string, Date>) =>
  Object.fromEntries([...m].map(([k, v]) => [k, v.toISOString()]));

const visit = (start: string, minutes: number) => ({
  inRoomSince: T(start),
  doneAt: new Date(T(start).getTime() + minutes * MIN),
});

describe('paceMinutes', () => {
  it('is null without a visit done', () => {
    expect(paceMinutes([], T('10:00'))).toBeNull();
  });

  it('is the average room time of the visits', () => {
    expect(
      paceMinutes([visit('08:00', 10), visit('08:30', 20), visit('09:00', 30)], T('10:00')),
    ).toBe(20);
  });

  it('takes the last 20 visits only', () => {
    const old = Array.from({ length: 5 }, (_, i) => visit(`0${String(i)}:00`, 50));
    const recent = Array.from({ length: 20 }, (_, i) =>
      visit(`${String(10 + Math.floor(i / 2))}:${i % 2 === 0 ? '00' : '30'}`, 10),
    );
    expect(paceMinutes([...old, ...recent], T('23:00'))).toBe(10);
  });

  it('leaves out visits done more than 30 days ago', () => {
    const long = {
      inRoomSince: new Date(T('09:00').getTime() - 31 * 24 * 60 * MIN),
      doneAt: new Date(T('09:00').getTime() - 31 * 24 * 60 * MIN + 60 * MIN),
    };
    expect(paceMinutes([long, visit('09:00', 12)], T('10:00'))).toBe(12);
    expect(paceMinutes([long], T('10:00'))).toBeNull();
  });
});

describe('visitMinutes', () => {
  it('is the pace, else the type duration', () => {
    expect(visitMinutes(14, 20)).toBe(14);
    expect(visitMinutes(null, 20)).toBe(20);
  });
});

describe('expectedTimes', () => {
  const waiting = [
    { id: 'a', minutes: 10 },
    { id: 'b', minutes: 15 },
    { id: 'c', minutes: 10 },
  ];

  it('counts from now when the shift is live and nobody is in the room', () => {
    const out = expectedTimes({
      now: T('09:30'),
      start: T('09:00'),
      delay: null,
      inRoom: null,
      waiting,
    });
    expect(iso(out)).toEqual({
      a: T('09:30').toISOString(),
      b: T('09:40').toISOString(),
      c: T('09:55').toISOString(),
    });
  });

  it('counts from the start before the shift', () => {
    const out = expectedTimes({
      now: T('08:40'),
      start: T('09:00'),
      delay: null,
      inRoom: null,
      waiting,
    });
    expect(out.get('a')?.toISOString()).toBe(T('09:00').toISOString());
    expect(out.get('c')?.toISOString()).toBe(T('09:25').toISOString());
  });

  it('adds what is left of the visit in the room', () => {
    const out = expectedTimes({
      now: T('10:05'),
      start: T('09:00'),
      delay: null,
      inRoom: { since: T('10:00'), minutes: 20 },
      waiting,
    });
    expect(out.get('a')?.toISOString()).toBe(T('10:20').toISOString());
    expect(out.get('b')?.toISOString()).toBe(T('10:30').toISOString());
  });

  it('counts from now when the visit in the room runs over', () => {
    const out = expectedTimes({
      now: T('10:05'),
      start: T('09:00'),
      delay: null,
      inRoom: { since: T('09:00'), minutes: 20 },
      waiting,
    });
    expect(out.get('a')?.toISOString()).toBe(T('10:05').toISOString());
  });

  it('adds the delay in minutes', () => {
    const out = expectedTimes({
      now: T('08:40'),
      start: T('09:00'),
      delay: { minutes: 15, started: false },
      inRoom: null,
      waiting,
    });
    expect(out.get('a')?.toISOString()).toBe(T('09:15').toISOString());
    expect(out.get('b')?.toISOString()).toBe(T('09:25').toISOString());
  });

  it('counts from now once the doctor started («بدأ»), even before the start', () => {
    const out = expectedTimes({
      now: T('08:40'),
      start: T('09:00'),
      delay: { minutes: null, started: true },
      inRoom: null,
      waiting,
    });
    expect(out.get('a')?.toISOString()).toBe(T('08:40').toISOString());
    expect(out.get('b')?.toISOString()).toBe(T('08:50').toISOString());
  });

  it('gives nothing for an empty waiting list', () => {
    expect(
      expectedTimes({ now: T('09:00'), start: T('09:00'), delay: null, inRoom: null, waiting: [] })
        .size,
    ).toBe(0);
  });
});
