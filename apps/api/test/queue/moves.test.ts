// Spec A-05 criteria 2–5 (slice A-05-02): the one table of an appointment's moves gains the day's
// moves, every allowed and refused pair: booked/confirmed → waiting (arrive) or no-show; waiting →
// in room (call) or no-show (left without being seen); in room → done (finish) or back to waiting;
// done → in room (reopen); no-show → waiting (arrive, the undo). Everything else answers `invalid_transition`; A-04's own moves keep
// their refusals. The day rules: arrival from the shift's day start to its end + 1 h, another
// day `not_today`; the automatic no-show is due at the end + 1 h; the queue id is stable per
// occurrence and differs between clinics and occurrences; the base order of the waiting.
import type { AppointmentStatus } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  QUEUE_ACTIONS,
  type QueueAction,
  queueRefusal,
  queueTarget,
  refusalOf,
} from '../../src/modules/appointments/lifecycle.ts';
import { dayRefusal, noShowDueAt } from '../../src/modules/queue/day-rules.ts';
import { waitingOrder } from '../../src/modules/queue/order.ts';
import { queueIdOf } from '../../src/modules/queue/queue-id.ts';

const STATUSES: readonly AppointmentStatus[] = [
  'booked',
  'confirmed',
  'waiting',
  'in_room',
  'done',
  'no_show',
  'cancelled',
];

/** The spec's table (criterion 2): from → action → to. */
const ALLOWED: Readonly<Partial<Record<AppointmentStatus, Partial<Record<QueueAction, string>>>>> =
  {
    booked: { arrive: 'waiting', no_show: 'no_show' },
    confirmed: { arrive: 'waiting', no_show: 'no_show' },
    waiting: { call: 'in_room', no_show: 'no_show' },
    in_room: { finish: 'done', back_to_waiting: 'waiting' },
    done: { reopen: 'in_room' },
    no_show: { arrive: 'waiting' },
  };

describe('the queue moves', () => {
  it('names the six moves', () => {
    expect([...QUEUE_ACTIONS].sort()).toEqual(
      ['arrive', 'back_to_waiting', 'call', 'finish', 'no_show', 'reopen'].sort(),
    );
  });

  for (const status of STATUSES) {
    for (const action of QUEUE_ACTIONS) {
      const to = ALLOWED[status]?.[action];
      it(`${status} → ${action}: ${to ?? 'refused'}`, () => {
        if (to === undefined) {
          expect(queueRefusal(status, action)).toBe('invalid_transition');
        } else {
          expect(queueRefusal(status, action)).toBeNull();
          expect(queueTarget(status, action)).toBe(to);
        }
      });
    }
  }

  it('keeps A-04’s refusals for its moves on the day’s states', () => {
    for (const status of ['waiting', 'in_room', 'done', 'no_show'] as const) {
      expect(refusalOf(status, 'confirm', false)).toBe('conflict');
      expect(refusalOf(status, 'reschedule', false)).toBe('conflict');
      expect(refusalOf(status, 'cancel', false)).toBe('conflict');
    }
    expect(refusalOf('booked', 'confirm', false)).toBeNull();
    expect(refusalOf('cancelled', 'cancel', false)).toBe('appointment_cancelled');
  });
});

describe('the day rules', () => {
  const end = new Date('2026-12-10T10:00:00.000Z');
  const today = '2026-12-10';
  const at = (iso: string) => new Date(iso);

  it('opens arrival from the day start to the end + 1 h', () => {
    const rule = { occurrenceDate: today, today, end };
    expect(
      dayRefusal({ ...rule, status: 'booked', action: 'arrive', now: at('2026-12-10T04:00:00Z') }),
    ).toBeNull();
    expect(
      dayRefusal({
        ...rule,
        status: 'confirmed',
        action: 'arrive',
        now: at('2026-12-10T11:00:00Z'),
      }),
    ).toBeNull();
    expect(
      dayRefusal({ ...rule, status: 'booked', action: 'arrive', now: at('2026-12-10T11:00:01Z') }),
    ).toBe('outside_arrival_window');
  });

  it('answers not_today for a booking of another day, whatever the move', () => {
    for (const action of ['arrive', 'no_show'] as const) {
      for (const status of ['booked', 'no_show'] as const) {
        expect(
          dayRefusal({
            occurrenceDate: '2026-12-11',
            today,
            end,
            status,
            action,
            now: at('2026-12-10T08:00:00Z'),
          }),
        ).toBe('not_today');
      }
    }
  });

  it('lets a no-show be undone, and a manual no-show be made, any time the same day', () => {
    const late = at('2026-12-10T20:00:00Z');
    const rule = { occurrenceDate: today, today, end, now: late };
    expect(dayRefusal({ ...rule, status: 'no_show', action: 'arrive' })).toBeNull();
    expect(dayRefusal({ ...rule, status: 'booked', action: 'no_show' })).toBeNull();
  });

  it('makes the automatic no-show due one hour after the end', () => {
    expect(noShowDueAt(end).toISOString()).toBe('2026-12-10T11:00:00.000Z');
  });
});

describe('the queue id', () => {
  const tenant = '0f4e8c1a-1b2c-4d3e-8f90-123456789abc';
  const other = '1f4e8c1a-1b2c-4d3e-8f90-123456789abc';
  const occurrence = {
    memberId: '2a4e8c1a-1b2c-4d3e-8f90-123456789abc',
    branchId: '3a4e8c1a-1b2c-4d3e-8f90-123456789abc',
    date: '2026-12-10',
    shiftStart: 540,
  };

  it('is a stable UUID per clinic and occurrence', () => {
    const id = queueIdOf(tenant, occurrence);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(queueIdOf(tenant, occurrence)).toBe(id);
    expect(queueIdOf(other, occurrence)).not.toBe(id);
    expect(queueIdOf(tenant, { ...occurrence, shiftStart: 1020 })).not.toBe(id);
    expect(queueIdOf(tenant, { ...occurrence, date: '2026-12-11' })).not.toBe(id);
  });
});

describe('the base order of the waiting', () => {
  const slot = (h: string) => new Date(`2026-12-10T${h}:00Z`);
  const entry = (id: string, ticket: number, slotAt: string | null, arrived: string) => ({
    id,
    ticketNumber: ticket,
    slotStart: slotAt === null ? null : slot(slotAt),
    arrivedAt: slot(arrived),
  });

  it('orders a slot shift by appointment time, a late arrival (> 10 min) by arrival', () => {
    const order = waitingOrder([
      entry('c', 3, '09:40', '09:30'),
      entry('a', 1, '09:00', '09:05'),
      // 20 minutes late: placed at 09:35, after b (09:20) and before c (09:40)
      entry('late', 4, '09:15', '09:35'),
      entry('b', 2, '09:20', '08:50'),
    ]);
    expect(order.map((e) => e.id)).toEqual(['a', 'b', 'late', 'c']);
    expect(order.find((e) => e.id === 'late')?.late).toBe(true);
    expect(order.find((e) => e.id === 'a')?.late).toBe(false);
  });

  it('orders a queue shift by number', () => {
    const order = waitingOrder([entry('b', 7, null, '09:00'), entry('a', 2, null, '09:30')]);
    expect(order.map((e) => e.id)).toEqual(['a', 'b']);
  });
});
