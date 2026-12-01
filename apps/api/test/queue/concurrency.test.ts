// Spec A-05 criterion 7 (slice A-05-02): slot arrivals take their ticket numbers from the
// occurrence's counter in the arrival's transaction, so 20 arrivals at once in one occurrence get
// 1 to 20, each once, without a gap; the same command sent twice at once acts once.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  arriveOf,
  command,
  type DayWorld,
  dayWorld,
  entriesOf,
  eventsOf,
  moved,
  moveTo,
  slotAt,
} from './support.ts';

let w: DayWorld;

beforeAll(async () => {
  w = await dayWorld(2026_12_42);
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const TIMES = Array.from({ length: 20 }, (_, i) => {
  const minutes = 9 * 60 + i * 10;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

describe('ticket numbers under parallel arrivals', () => {
  it('gives 1 to 20 without a gap to 20 arrivals at once', async () => {
    const doctor = await w.doctor(10);
    const ids: string[] = [];
    for (const time of TIMES) ids.push((await slotAt(w, doctor.membershipId, time)).id);
    await moveTo(w, '08:30');
    const answers = await Promise.all(
      ids.map((id) => arriveOf(w.world.app, w.desk.cookie, id, command(w.clock))),
    );
    const numbers = answers.map((res) => moved(res).entry.ticketNumber);
    expect([...numbers].sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    const rows = (await entriesOf(w.clinic.clinicId)).filter((r) => ids.includes(r.appointmentId));
    expect(new Set(rows.map((r) => r.ticketNumber)).size).toBe(20);
  });

  it('acts once on the same command sent twice at once', async () => {
    const doctor = await w.doctor(10);
    const appt = await slotAt(w, doctor.membershipId, '11:00');
    const body = command(w.clock);
    const [a, b] = await Promise.all([
      arriveOf(w.world.app, w.desk.cookie, appt.id, body),
      arriveOf(w.world.app, w.desk.cookie, appt.id, body),
    ]);
    expect([a.statusCode, b.statusCode]).toEqual([200, 200]);
    expect(moved(a).entry.ticketNumber).toBe(1);
    expect(moved(b).entry.ticketNumber).toBe(1);
    const arrivals = (await eventsOf(w.clinic.clinicId, appt.id)).filter(
      (e) => e.kind === 'arrived',
    );
    expect(arrivals).toHaveLength(1);
  });
});
