// Spec A-05 edge case "after midnight" (slice A-05-09 part 2, plan step 7): the day of a command
// made offline is its device time, bounded by the server's clock. An arrival made at 21:50 (inside
// the evening shift's arrival window) and synced at 00:20 applies to yesterday's occurrence; one
// made at 00:20 for yesterday's booking is `not_today`. A device clock ahead of the server's is
// taken as the server's (an arrival stamped 23:30 at 21:30 still arrives); a device time older
// than 36 hours is `not_today` and changes nothing (audit SCH-02; older money: offline-old.test.ts).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, sessionCookie, signIn } from '../identity/support.ts';
import {
  activeMember,
  at,
  DAY,
  type DayWorld,
  dayWorld,
  eventsOf,
  type Member,
  NEXT_DAY,
  queueBooking,
} from '../queue/support.ts';
import { cmd, deviceOf, one, storedOf } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let desk: { cookie: string; phone: string };
let device = '';
const ids: string[] = [];
const id = (i: number) => ids[i] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_95);
  doctor = await w.doctor();
  desk = await activeMember(w.world, w.clinic, [{ role: 'receptionist', branchId: null }]);
  w.cookies.add(desk.cookie);
  for (let i = 0; i < 3; i += 1) ids.push((await queueBooking(w, doctor.membershipId)).id);
  device = await deviceOf(w, desk.cookie, 'استقبال-1');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

/**
 * The clock moved straight to `time` of `date` and the desk signed in again: sessions live 12
 * hours at most, and the evening is further than that from the morning these tests start in.
 */
async function signedInAt(date: string, time: string, label: string) {
  w.cookies.clear();
  w.clock.advanceBy(new Date(at(date, time)).getTime() - w.clock.now().getTime());
  const res = await signIn(w.world.app, desk.phone, PASSWORD);
  if (res.statusCode !== 200) throw new Error(`sign-in: ${String(res.statusCode)} ${res.body}`);
  const cookie = sessionCookie(res);
  return { cookie, device: await deviceOf(w, cookie, label) };
}

const arrivals = async (appointmentId: string) =>
  (await eventsOf(w.clinic.clinicId, appointmentId)).filter((e) => e.kind === 'arrived');

describe('a device time older than 36 hours', () => {
  it('is the conflict not_today for a queue change, stored, and changes nothing', async () => {
    const old = new Date(w.clock.now().getTime() - 37 * 3_600_000).toISOString();
    const c = cmd(w, 'arrive', { appointmentId: id(0) }, old);
    const r = await one(w, desk.cookie, device, c);
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('not_today');
    expect(await arrivals(id(0))).toHaveLength(0);
    const stored = (await storedOf(w.clinic.clinicId)).find((s) => s.id === c.commandId);
    expect(stored?.outcome).toBe('conflict');
  });
});

describe('a device clock ahead of the server’s', () => {
  it('is taken as the server’s clock', async () => {
    // At 21:30 the evening shift (17:00–21:00) still takes arrivals until 22:00; a device two
    // hours ahead stamps 23:30, which alone would be past the window.
    const evening = await signedInAt(DAY, '21:30', 'استقبال-2');
    const ahead = new Date(w.clock.now().getTime() + 2 * 3_600_000).toISOString();
    const c = cmd(w, 'arrive', { appointmentId: id(0) }, ahead);
    const r = await one(w, evening.cookie, evening.device, c);
    expect(r.outcome).toBe('applied');
    expect(await arrivals(id(0))).toHaveLength(1);
  });
});

describe('a command synced after midnight', () => {
  it('applies to the day it was made on; one made on the new day is not_today', async () => {
    const madeLate = cmd(w, 'arrive', { appointmentId: id(1) }, at(DAY, '21:50'));
    const { cookie, device: fresh } = await signedInAt(NEXT_DAY, '00:20', 'استقبال-3');
    const late = await one(w, cookie, fresh, madeLate);
    expect(late.outcome).toBe('applied');
    expect(await arrivals(id(1))).toHaveLength(1);
    const now = await one(w, cookie, fresh, cmd(w, 'arrive', { appointmentId: id(2) }));
    expect(now.outcome).toBe('conflict');
    expect(now.conflict?.code).toBe('not_today');
    expect(await arrivals(id(2))).toHaveLength(0);
  });
});
