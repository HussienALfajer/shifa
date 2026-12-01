// A-04 criteria 13, 17, 20, 34 (slice A-04-05 part 1), beside lifecycle.test.ts: every write after
// someone else's change answers 409 `stale` naming who and when, and changes nothing; a cancelled
// queue number frees a place in the capacity, never its number (OD-161); a reschedule and a new
// booking racing for one slot: exactly one wins; one history row per change, codes only.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { cancel, confirm, detail, lifecycleAudit, ok, reschedule } from './lifecycle-support.ts';
import {
  ahead,
  at,
  book,
  booked,
  bookingBody,
  chartId,
  errorOf,
  freeTime,
  historyOf,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let desk: { cookie: string; membershipId: string };
let plain: string;
let day: string;
let later: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_23);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  desk = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
  plain = await typeId(world, owner);
  day = ahead(clock);
  later = ahead(clock, 3);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor(capacity = 30): Promise<string> {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId, { capacity });
  return d.membershipId;
}

const slotOf = async (doctorId: string, time: string, date = day) => ({
  patientId: await chartId(world, clinic),
  branchId: clinic.branchId,
  doctorId,
  typeId: plain,
  start: at(date, time),
});

const queueOf = async (doctorId: string) => ({
  patientId: await chartId(world, clinic),
  branchId: clinic.branchId,
  doctorId,
  typeId: plain,
  queue: { date: day, shiftId: '17:00' },
});

describe('stale (criterion 17)', () => {
  it('each write after someone else’s change answers 409 stale naming who and when', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    const first = ok(
      await confirm(world.app, desk.cookie, card.id, {
        channel: 'in_person',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    const old = card.updatedAt;
    const writes = [
      await cancel(world.app, owner, card.id, { reason: 'clinic', expectedUpdatedAt: old }),
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        start: at(later, '09:00'),
        expectedUpdatedAt: old,
      }),
    ];
    for (const res of writes) {
      expect([res.statusCode, errorOf(res).code]).toEqual([409, 'stale']);
      expect(res.json<{ error: { stale: unknown } }>().error.stale).toEqual({
        updatedAt: first.updatedAt,
        updatedByName: expect.any(String) as unknown,
      });
    }
    // Nothing changed.
    expect((await detail(world.app, owner, card.id)).updatedAt).toBe(first.updatedAt);
  });
});

describe('queue capacity counts active bookings (OD-161)', () => {
  it('a cancelled number frees a place; the next booking takes the number after the last', async () => {
    const doctorId = await newDoctor(2);
    const one = await booked(world.app, owner, await queueOf(doctorId));
    await booked(world.app, owner, await queueOf(doctorId));
    const full = await book(world.app, owner, bookingBody(await queueOf(doctorId)));
    expect([full.statusCode, errorOf(full).code]).toEqual([409, 'shift_full']);
    ok(
      await cancel(world.app, owner, one.id, {
        reason: 'clinic',
        expectedUpdatedAt: one.updatedAt,
      }),
    );
    const free = await freeTime(world.app, owner, {
      branchId: clinic.branchId,
      doctorId,
      typeId: plain,
      from: day,
    });
    expect(free.days[0]?.queues[0]).toMatchObject({ capacity: 2, taken: 1, nextNumber: 3 });
    const three = await booked(world.app, owner, await queueOf(doctorId));
    expect([three.queue?.number, three.overbooked]).toEqual([3, false]);
    const again = await book(world.app, owner, bookingBody(await queueOf(doctorId)));
    expect([again.statusCode, errorOf(again).code]).toEqual([409, 'shift_full']);
  });
});

describe('a reschedule and a booking racing for one slot', () => {
  it('exactly one wins; the other answers 409 slot_taken', async () => {
    const doctorId = await newDoctor();
    // 09:00 to 12:00: each start fits in the 09:00–13:00 shift.
    for (let round = 0; round < 4; round += 1) {
      const time = `${String(9 + round).padStart(2, '0')}:00`;
      const card = await booked(world.app, owner, await slotOf(doctorId, time, later));
      const body = bookingBody(await slotOf(doctorId, time));
      const [moved, fresh] = await Promise.all([
        reschedule(world.app, owner, card.id, {
          doctorId,
          typeId: plain,
          start: at(day, time),
          expectedUpdatedAt: card.updatedAt,
        }),
        book(world.app, desk.cookie, body),
      ]);
      const won = [moved.statusCode === 200, fresh.statusCode === 201];
      expect(won.filter(Boolean), `${moved.body} ${fresh.body}`).toHaveLength(1);
      const loser = moved.statusCode === 200 ? fresh : moved;
      expect([loser.statusCode, errorOf(loser).code]).toEqual([409, 'slot_taken']);
    }
  });
});

describe('history and audit hold codes only (criterion 20)', () => {
  it('writes one history row per change, without the note', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, {
      ...(await slotOf(doctorId, '09:00')),
      note: 'سرّي جدًا',
    });
    const c = ok(
      await confirm(world.app, owner, card.id, {
        channel: 'phone',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    const m = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        start: at(later, '09:00'),
        expectedUpdatedAt: c.updatedAt,
      }),
    );
    ok(
      await cancel(world.app, owner, card.id, { reason: 'other', expectedUpdatedAt: m.updatedAt }),
    );
    const rows = await historyOf(clinic.clinicId, card.id);
    expect(rows.map((r) => r.kind)).toEqual(['created', 'confirmed', 'rescheduled', 'cancelled']);
    const audit = await lifecycleAudit(clinic.clinicId, card.id);
    for (const text of [JSON.stringify(rows), JSON.stringify(audit)]) {
      expect(text.includes('سرّي')).toBe(false);
    }
    const d = await detail(world.app, owner, card.id);
    expect(d.history.map((h) => h.action)).toEqual([
      'cancelled',
      'rescheduled',
      'confirmed',
      'created',
    ]);
  });
});
