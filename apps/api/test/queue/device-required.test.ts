// OD-180 (slice A-05-13; closes backlog A-05-02 N5): every reception write needs a registered
// device bound to the session. A session with none is refused 403 `device_required` on each queue
// write (`queue.manage`, `queue.call`): arrival, no-show and its undo, walk-in, «التالي», a named
// call, recall, the call's undo, back to waiting, reopen, emergency, move, delay, clearing it and
// the room for the day. Nothing is written. A doctor acting on their own queue («دوري») is exempt;
// once the session binds a device, the same member's write goes through.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  backOf,
  callEntryOf,
  called,
  clearDelayOf,
  delayOf,
  nextOf,
  recallOf,
  reopenOf,
  roomOf,
  undoOf,
} from './call-support.ts';
import { emergencyOf, moveOf } from './order-support.ts';
import {
  arrived,
  arriveOf,
  bareMember,
  cardOf,
  command,
  type DayWorld,
  dayWorld,
  entriesOf,
  errorOf,
  type Member,
  moveTo,
  noShowOf,
  registered,
  slotAt,
  today,
} from './support.ts';
import { walkInBody, walkInOf } from './walk-in-support.ts';

let w: DayWorld;
let doctor: Member;
let bare: Member;
let queueId = '';
let callId = '';
const ids: string[] = [];
const id = (i: number) => ids[i] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_131);
  doctor = await w.doctor();
  bare = await bareMember(w, 'receptionist');
  for (const time of ['09:00', '09:10', '09:20', '09:30']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  await moveTo(w, '09:00');
  for (let i = 0; i < 3; i += 1) await arrived(w, id(i));
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
  callId = called(await nextOf(w, w.desk.cookie, queueId)).call?.callId ?? '';
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const refused = (res: { statusCode: number; body: string }) => {
  expect(res.statusCode, res.body).toBe(403);
  expect(errorOf(res as never).code).toBe('device_required');
};

describe('a reception write from a session without a device', () => {
  it('refuses every write with 403 device_required and writes nothing', async () => {
    const before = (await entriesOf(w.clinic.clinicId)).length;
    const cookie = bare.cookie;
    const version = cardOf(await today(w), doctor.membershipId).version;
    const writes = [
      arriveOf(w.world.app, cookie, id(3), command(w.clock)),
      noShowOf(w.world.app, cookie, id(3), command(w.clock)),
      walkInOf(w, cookie, walkInBody(w, doctor.membershipId)),
      nextOf(w, cookie, queueId),
      callEntryOf(w, cookie, id(2), version),
      recallOf(w, cookie, queueId),
      undoOf(w, cookie, callId),
      backOf(w, cookie, id(0)),
      reopenOf(w, cookie, id(0)),
      emergencyOf(w, cookie, id(1), 'pain'),
      moveOf(w, cookie, id(2), { to: 'up', expectVersion: version }),
      delayOf(w, cookie, queueId, { minutes: 15, reason: 'late_start' }),
      clearDelayOf(w, cookie, queueId),
      roomOf(w, cookie, queueId, null),
    ];
    for (const res of await Promise.all(writes)) refused(res);
    expect((await entriesOf(w.clinic.clinicId)).length).toBe(before);
    const card = cardOf(await today(w), doctor.membershipId);
    expect(card.version).toBe(version);
    expect(card.delay).toBeNull();
  });

  it('lets the same member write once the session binds a device', async () => {
    await registered(w.world.app, bare.cookie, 'استقبال-بلا-جهاز');
    const res = await arriveOf(w.world.app, bare.cookie, id(3), command(w.clock));
    expect(res.statusCode, res.body).toBe(200);
  });
});

describe('a doctor on their own queue («دوري»)', () => {
  it('calls and recalls without a device', async () => {
    const res = await nextOf(w, doctor.cookie, queueId);
    expect(res.statusCode, res.body).toBe(200);
    await moveTo(w, '09:05');
    const again = await recallOf(w, doctor.cookie, queueId);
    expect(again.statusCode, again.body).toBe(200);
  });

  it('records their own delay without a device', async () => {
    const res = await delayOf(w, doctor.cookie, queueId, { minutes: 10, reason: 'late_start' });
    expect(res.statusCode, res.body).toBe(200);
  });
});
