// Slice A-05-05 review B1: A-04's writes of today move the occurrence's version after their own
// commit, in a transaction that locks only the occurrence, so they never deadlock with queue
// writes (which lock the occurrence before the ticket counter and the appointment). Bookings of
// today's queue shift race walk-ins into it, and confirmations race arrivals: every request
// answers its own status (no 500), and each committed change left its signal.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { confirm } from '../appointments/lifecycle-support.ts';
import {
  arriveOf,
  command,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  queueBooking,
} from '../queue/support.ts';
import { walkInBody, walkInOf } from '../queue/walk-in-support.ts';
import { outboxOf } from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_05_11);
  doctor = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('A-04 writes of today beside queue writes', () => {
  it('never deadlock: bookings race walk-ins, confirmations race arrivals', async () => {
    const waiting = [];
    for (let i = 0; i < 6; i++) waiting.push(await queueBooking(w, doctor.membershipId));
    await moveTo(w, '17:05');
    const before = (await outboxOf(w.clinic.clinicId)).length;
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const row = waiting[i];
      if (!row) throw new Error('no booking');
      const results = await Promise.all([
        queueBooking(w, doctor.membershipId).then(
          () => 201,
          () => 500,
        ),
        walkInOf(w, w.desk.cookie, walkInBody(w, doctor.membershipId)).then((r) => r.statusCode),
        confirm(w.world.app, w.owner, row.id, {
          channel: 'phone',
          expectedUpdatedAt: row.updatedAt,
        }).then((r) => r.statusCode),
        arriveOf(w.world.app, w.desk.cookie, row.id, command(w.clock)).then((r) => r.statusCode),
      ]);
      statuses.push(...results);
    }
    expect(statuses.filter((s) => s >= 500)).toEqual([]);
    // Bookings and walk-ins all succeed; a confirmation may lose to its arrival (409), not fail.
    expect(statuses.filter((_, i) => i % 4 < 2).every((s) => s === 201)).toBe(true);
    const after = (await outboxOf(w.clinic.clinicId)).length;
    expect(after - before).toBeGreaterThanOrEqual(6 * 3);
  }, 300_000);
});
