// Spec A-05 criteria 5, 6, 8, 36, 44 (slice A-05-03): the order of an occurrence's waiting
// patients. Emergencies first by their time; then slot shifts by time (a patient more than 10
// minutes late by arrival), queue shifts by number (a number passed while absent right after the
// next waiting patient, OD-172); walk-ins by the doctor's rule (after every N booked of those
// waiting when the walk-in arrived, a later booked arrival behind it, OD-175; or everyone by
// arrival); then places by hand, each following its anchor, an anchor that left waiting handing
// its place on, kept until the patient leaves waiting. The rule of an occurrence is the one in
// force at its start (a rule saved mid-shift waits for the next occurrence, G16).
import { describe, expect, it } from 'vitest';
import {
  arrivalPlace,
  NIL_ANCHOR,
  orderQueue,
  type QueueItem,
  ruleAt,
  type WalkInRule,
} from '../../src/modules/queue/order.ts';

const T = (hm: string) => new Date(`2026-12-10T${hm}:00Z`);
const EVERY_2: WalkInRule = { rule: 'every_n', n: 2 };

function item(id: string, over: Partial<QueueItem> = {}): QueueItem {
  return {
    id,
    waiting: true,
    ticketNumber: null,
    slotStart: null,
    arrivedAt: T('09:00'),
    walkIn: false,
    emergencyAt: null,
    placedAfter: null,
    manualAfter: null,
    manualAt: null,
    ...over,
  };
}

/** A booked slot patient at `slot`, arrived at `arrived` (default: on time). */
const slot = (id: string, at: string, arrived = at, ticket = 1) =>
  item(id, { slotStart: T(at), arrivedAt: T(arrived), ticketNumber: ticket });

/** A queue-shift patient with number `n`, arrived at `arrived`. */
const numbered = (id: string, n: number, arrived = '09:00') =>
  item(id, { ticketNumber: n, arrivedAt: T(arrived) });

const ids = (items: readonly QueueItem[], rule: WalkInRule = EVERY_2) =>
  orderQueue(items, rule).map((e) => e.id);

/** Adds a walk-in arriving at `arrived` to `items`, placed by `rule` as at its arrival. */
function withWalkIn(items: QueueItem[], id: string, arrived: string, rule: WalkInRule = EVERY_2) {
  const walkIn = item(id, { walkIn: true, arrivedAt: T(arrived), ticketNumber: 90 });
  const placedAfter = arrivalPlace(items, walkIn, rule, false);
  return [...items, { ...walkIn, placedAfter }];
}

describe('the base order', () => {
  it('orders a slot shift by time; 9 minutes late keeps the slot, 11 goes by arrival', () => {
    const order = orderQueue(
      [
        slot('c', '09:40'),
        slot('a', '09:00'),
        slot('nine', '09:10', '09:19'),
        slot('eleven', '09:15', '09:26'),
        slot('b', '09:20', '08:50'),
      ],
      EVERY_2,
    );
    expect(order.map((e) => e.id)).toEqual(['a', 'nine', 'b', 'eleven', 'c']);
    expect(order.find((e) => e.id === 'eleven')?.late).toBe(true);
    expect(order.find((e) => e.id === 'nine')?.late).toBe(false);
  });

  it('orders a queue shift by number', () => {
    expect(ids([numbered('b', 7), numbered('a', 2, '09:30'), numbered('c', 9)])).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('places a number passed while absent right after the next waiting patient', () => {
    const waiting = [numbered('n6', 6), numbered('n7', 7), numbered('n8', 8)];
    const late = numbered('n3', 3, '10:00');
    const placedAfter = arrivalPlace(waiting, late, EVERY_2, true);
    expect(placedAfter).toBe('n6');
    const order = orderQueue([...waiting, { ...late, placedAfter }], EVERY_2);
    expect(order.map((e) => e.id)).toEqual(['n6', 'n3', 'n7', 'n8']);
    expect(order.find((e) => e.id === 'n3')?.passedNumber).toBe(true);
    expect(order.find((e) => e.id === 'n6')?.passedNumber).toBe(false);
  });

  it('lets a number not yet passed, or one with nobody waiting, take its own place', () => {
    const waiting = [numbered('n6', 6)];
    expect(arrivalPlace(waiting, numbered('n3', 3), EVERY_2, false)).toBeNull();
    expect(arrivalPlace([], numbered('n3', 3), EVERY_2, true)).toBeNull();
  });
});

describe('walk-ins by the rule', () => {
  // All five arrived early, before the walk-ins.
  const booked = () => [
    slot('b1', '09:00', '08:50'),
    slot('b2', '09:10', '08:50'),
    slot('b3', '09:20', '08:50'),
    slot('b4', '09:30', '08:50'),
    slot('b5', '09:40', '08:50'),
  ];

  it('N = 1: one walk-in after every booked patient', () => {
    const rule: WalkInRule = { rule: 'every_n', n: 1 };
    let items = withWalkIn(booked(), 'w1', '09:05', rule);
    items = withWalkIn(items, 'w2', '09:06', rule);
    expect(ids(items, rule)).toEqual(['b1', 'w1', 'b2', 'w2', 'b3', 'b4', 'b5']);
  });

  it('N = 2: after every two booked patients', () => {
    let items = withWalkIn(booked(), 'w1', '09:05');
    items = withWalkIn(items, 'w2', '09:06');
    expect(ids(items)).toEqual(['b1', 'b2', 'w1', 'b3', 'b4', 'w2', 'b5']);
    expect(orderQueue(items, EVERY_2).find((e) => e.id === 'w1')?.passedNumber).toBe(false);
  });

  it('N = 10: after the last booked patient when fewer than ten wait', () => {
    const rule: WalkInRule = { rule: 'every_n', n: 10 };
    const items = withWalkIn(booked(), 'w1', '09:05', rule);
    expect(ids(items, rule)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'w1']);
  });

  it('puts a walk-in first when nobody waits', () => {
    const items = withWalkIn([], 'w1', '09:05');
    expect(items[0]?.placedAfter).toBe(NIL_ANCHOR);
    expect(ids(items)).toEqual(['w1']);
  });

  it('keeps the walk-in’s place: a booked patient arriving after it goes behind it (OD-175)', () => {
    let items = withWalkIn([slot('b1', '09:00'), slot('b2', '09:10')], 'w1', '09:12');
    // b0's slot (09:05) is before b2's and it is only 9 minutes late, but it arrives after the
    // walk-in's ticket was printed
    items = [...items, slot('b0', '09:05', '09:14'), slot('b3', '09:30', '09:15')];
    expect(ids(items)).toEqual(['b1', 'b2', 'w1', 'b0', 'b3']);
  });

  it('«حسب الوصول»: everyone by arrival', () => {
    const rule: WalkInRule = { rule: 'arrival', n: 2 };
    let items = [slot('b1', '09:00', '08:58'), slot('b2', '09:10', '09:20')];
    items = withWalkIn(items, 'w1', '09:05', rule);
    expect(items.find((e) => e.id === 'w1')?.placedAfter).toBeNull();
    expect(ids(items, rule)).toEqual(['b1', 'w1', 'b2']);
  });
});

describe('emergencies and places by hand', () => {
  const base = () => [
    slot('a', '09:00'),
    slot('b', '09:10'),
    slot('c', '09:20'),
    slot('d', '09:30'),
  ];

  it('puts two emergencies first, by their time', () => {
    const items = base().map((e) =>
      e.id === 'c'
        ? { ...e, emergencyAt: T('09:40') }
        : e.id === 'd'
          ? { ...e, emergencyAt: T('09:35') }
          : e,
    );
    expect(ids(items)).toEqual(['d', 'c', 'a', 'b']);
  });

  it('moves up, down, after a patient and skips, each marked manual_order', () => {
    const up = base().map((e) =>
      e.id === 'c' ? { ...e, manualAfter: 'a', manualAt: T('09:40') } : e,
    );
    expect(ids(up)).toEqual(['a', 'c', 'b', 'd']);
    expect(orderQueue(up, EVERY_2).find((e) => e.id === 'c')?.manualOrder).toBe(true);
    const top = base().map((e) =>
      e.id === 'b' ? { ...e, manualAfter: NIL_ANCHOR, manualAt: T('09:40') } : e,
    );
    expect(ids(top)).toEqual(['b', 'a', 'c', 'd']);
    // skip and down: after the next waiting patient
    const skip = base().map((e) =>
      e.id === 'a' ? { ...e, manualAfter: 'b', manualAt: T('09:40') } : e,
    );
    expect(ids(skip)).toEqual(['b', 'a', 'c', 'd']);
    const after = base().map((e) =>
      e.id === 'a' ? { ...e, manualAfter: 'd', manualAt: T('09:40') } : e,
    );
    expect(ids(after)).toEqual(['b', 'c', 'd', 'a']);
  });

  it('keeps a manual place when a new patient arrives', () => {
    const moved = base().map((e) =>
      e.id === 'd' ? { ...e, manualAfter: 'a', manualAt: T('09:40') } : e,
    );
    const items = [...moved, slot('early', '08:30', '09:41')];
    // early is 71 minutes late: by arrival, at the end; d stays right after a
    expect(ids(items)).toEqual(['a', 'd', 'b', 'c', 'early']);
  });

  it('hands an anchor’s place on when it is called away (the entry moves up)', () => {
    const items = base().map((e) =>
      e.id === 'd'
        ? { ...e, manualAfter: 'b', manualAt: T('09:40') }
        : e.id === 'b'
          ? { ...e, waiting: false }
          : e,
    );
    expect(ids(items)).toEqual(['a', 'd', 'c']);
  });

  it('applies later moves over earlier ones', () => {
    const items = base().map((e) =>
      e.id === 'd'
        ? { ...e, manualAfter: NIL_ANCHOR, manualAt: T('09:40') }
        : e.id === 'c'
          ? { ...e, manualAfter: NIL_ANCHOR, manualAt: T('09:41') }
          : e,
    );
    expect(ids(items)).toEqual(['c', 'd', 'a', 'b']);
  });

  it('leaves out every patient who is not waiting', () => {
    const items = base().map((e) => (e.id === 'a' ? { ...e, waiting: false } : e));
    expect(ids(items)).toEqual(['b', 'c', 'd']);
  });
});

describe('the rule of an occurrence', () => {
  const rows = [
    { walkInRule: 'every_n' as const, n: 3, appliesFrom: T('06:00') },
    // saved at 10:00 during the 09:00–13:00 shift: from the next occurrence at 17:00
    { walkInRule: 'arrival' as const, n: 2, appliesFrom: T('17:00') },
  ];

  it('is the one in force at the occurrence’s start', () => {
    expect(ruleAt(rows, T('09:00'))).toEqual({ rule: 'every_n', n: 3 });
    expect(ruleAt(rows, T('17:00'))).toEqual({ rule: 'arrival', n: 2 });
  });

  it('is every two by default', () => {
    expect(ruleAt([], T('09:00'))).toEqual({ rule: 'every_n', n: 2 });
    expect(ruleAt(rows.slice(1), T('09:00'))).toEqual({ rule: 'every_n', n: 2 });
  });
});
