// Slice A-05-08 (spec A-05 criterion 21): the snapshot of a busy day stays small enough for a
// reception device on a slow link: three doctors with every slot of their morning booked (72
// appointments, a third arrived) download in under 200 KB (under 2.5 KB an appointment, cards and
// charts included) and answer within 3 s.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { arrived, type DayWorld, dayWorld, moveTo, slotAt } from '../queue/support.ts';
import { snapshot, snapshotOf } from './support.ts';

let w: DayWorld;
const SLOTS = Array.from({ length: 24 }, (_, i) => {
  const minutes = 9 * 60 + i * 10;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

beforeAll(async () => {
  w = await dayWorld(2026_12_83);
  const booked: string[] = [];
  for (let d = 0; d < 3; d += 1) {
    const doctor = await w.doctor();
    for (const time of SLOTS) booked.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  await moveTo(w, '09:20');
  for (const id of booked.filter((_, i) => i % 3 === 0)) await arrived(w, id);
}, 600_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('a busy day’s snapshot', () => {
  it('stays under 200 KB and answers within 3 s', async () => {
    const started = performance.now();
    const res = await snapshotOf(w, w.desk.cookie);
    const ms = performance.now() - started;
    expect(res.statusCode).toBe(200);
    const bytes = Buffer.byteLength(res.body);
    const snap = await snapshot(w);
    expect(snap.appointments).toHaveLength(72);
    expect(bytes).toBeLessThan(200_000);
    expect(bytes / snap.appointments.length).toBeLessThan(2_500);
    expect(ms).toBeLessThan(3_000);
  });
});
