// Spec A-05 criteria 5, 6, 38 (slice A-05-03; contract row «مراجع بدون موعد» "Doctors in a shift
// now"): each doctor of the branch with a shift today, available only while it is live (else
// `before_shift` with its start, or `ended`); the waiting a walk-in would follow by the doctor's
// rule (after every 2 booked, or by arrival: everyone), how many wait before it, the next number
// and whether it is past a queue shift's capacity.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { saveDoctor, settingsOf } from './order-support.ts';
import {
  arrived,
  at,
  DAY,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  slotAt,
} from './support.ts';
import {
  added,
  morningDoctor,
  smallQueueDoctor,
  walkInBody,
  walkInOf,
  walkInOptions,
} from './walk-in-support.ts';

let w: DayWorld;
let everyTwo: Member;
let byArrival: Member;
let small: Member;
let morning: Member;
const names: Record<string, string[]> = { everyTwo: [], byArrival: [] };

beforeAll(async () => {
  w = await dayWorld(2026_12_54);
  everyTwo = await w.doctor();
  byArrival = await w.doctor();
  small = await smallQueueDoctor(w, 1);
  morning = await morningDoctor(w);
  const settings = await settingsOf(w.world.app, w.owner, w.clinic.branchId);
  const res = await saveDoctor(w.world.app, w.owner, w.clinic.branchId, byArrival.membershipId, {
    walkInRule: 'arrival',
    n: 2,
    defaultRoomId: null,
    expectedUpdatedAt: settings.json<{ updatedAt: string | null }>().updatedAt,
  });
  if (res.statusCode !== 200) throw new Error(`rule: ${res.body}`);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const doctorIn = async (memberId: string) => {
  const found = (await walkInOptions(w)).doctors.find((d) => d.memberId === memberId);
  if (!found) throw new Error('doctor not offered');
  return found;
};

describe('before the shift', () => {
  it('shows the doctor unavailable with the shift’s start', async () => {
    expect(await doctorIn(everyTwo.membershipId)).toMatchObject({
      available: false,
      reason: 'before_shift',
      startsAt: at(DAY, '09:00'),
      mode: 'slot',
      ahead: 0,
      placeAfter: [],
      nextNumber: 1,
      overCapacity: false,
      expectedAt: null,
      delayMinutes: null,
      rule: { rule: 'every_n', n: 2 },
    });
  });
});

describe('a live slot shift', () => {
  it('places the walk-in after two booked, or after everyone by arrival', async () => {
    const booked: Record<string, string[]> = { everyTwo: [], byArrival: [] };
    for (const time of ['09:00', '09:10', '09:20']) {
      booked['everyTwo']?.push((await slotAt(w, everyTwo.membershipId, time)).id);
      booked['byArrival']?.push((await slotAt(w, byArrival.membershipId, time)).id);
    }
    await moveTo(w, '08:50');
    for (const key of ['everyTwo', 'byArrival']) {
      for (const id of booked[key] ?? []) {
        names[key]?.push((await arrived(w, id)).entry.patient.displayName);
      }
    }
    await moveTo(w, '09:05');
    const two = await doctorIn(everyTwo.membershipId);
    expect(two).toMatchObject({
      available: true,
      reason: null,
      startsAt: null,
      ahead: 2,
      nextNumber: 4,
      rule: { rule: 'every_n', n: 2 },
    });
    expect(two.placeAfter).toEqual(names['everyTwo']?.slice(0, 2));
    const arrival = await doctorIn(byArrival.membershipId);
    expect(arrival).toMatchObject({ ahead: 3, rule: { rule: 'arrival', n: 2 } });
    expect(arrival.placeAfter).toEqual(names['byArrival']);
  });
});

describe('a live queue shift and an ended one', () => {
  it('names the next number, past the capacity, and the doctor whose day ended', async () => {
    await moveTo(w, '17:05');
    expect(await doctorIn(small.membershipId)).toMatchObject({
      available: true,
      mode: 'queue',
      nextNumber: 1,
      overCapacity: false,
    });
    added(await walkInOf(w, w.desk.cookie, walkInBody(w, small.membershipId)));
    expect(await doctorIn(small.membershipId)).toMatchObject({
      nextNumber: 2,
      overCapacity: true,
      ahead: 1,
    });
    expect(await doctorIn(morning.membershipId)).toMatchObject({
      available: false,
      reason: 'ended',
      startsAt: null,
    });
  });
});
