// Spec A-05 edge case "two devices" (OD-176; slice A-05-09 review B1): an offline «التالي» names the
// patient the device called and the one it finished. It applies only while the server's room still
// holds the patient the device finished: when someone else was called there since, it is a
// conflict `already_called` with that call; when the room emptied, `stale`. Either way nobody is
// finished or called, so a patient called online is never marked done unseen.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { backOf, callEntryOf, called, carded, nextOf } from '../queue/call-support.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { cmd, deviceOf, one } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let device = '';
let queueId = '';
const ids: string[] = [];
const id = (i: number) => ids[i] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_97);
  doctor = await w.doctor();
  for (const time of ['09:00', '09:10', '09:20', '09:30']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  await moveTo(w, '09:00');
  for (let i = 0; i < 4; i += 1) await arrived(w, id(i));
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
  called(await nextOf(w, w.owner, queueId));
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const card = async () => cardOf(await today(w), doctor.membershipId);
const next = (named: string | null, done: string | null) =>
  one(
    w,
    w.desk.cookie,
    device,
    cmd(w, 'next', { queueId, appointmentId: named, doneAppointmentId: done }),
  );

describe('an offline «التالي» whose room changed online', () => {
  it('is already_called when another patient was called in since; nobody is finished', async () => {
    // a is in the room; the device finishes a and calls b, while online c was called (a done).
    expect((await card()).inRoom?.appointmentId).toBe(id(0));
    const offline = cmd(w, 'next', { queueId, appointmentId: id(1), doneAppointmentId: id(0) });
    called(await callEntryOf(w, w.owner, id(2), (await card()).version));
    const r = await one(w, w.desk.cookie, device, offline);
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('already_called');
    const now = await card();
    expect(now.inRoom?.appointmentId).toBe(id(2));
    expect(now.waiting.map((e) => e.appointmentId)).toContain(id(1));
  });

  it('only ending the visit: already_called, and the patient in the room stays', async () => {
    // c is in the room; the device ends c's visit while online «التالي» finished c and called b.
    const offline = cmd(w, 'next', { queueId, appointmentId: null, doneAppointmentId: id(2) });
    called(await nextOf(w, w.owner, queueId));
    const inRoom = (await card()).inRoom?.appointmentId;
    expect(inRoom).not.toBe(id(2));
    const r = await one(w, w.desk.cookie, device, offline);
    expect(r.conflict?.code).toBe('already_called');
    expect((await card()).inRoom?.appointmentId).toBe(inRoom);
  });

  it('is stale when the room emptied; with the room as the device saw it, it applies', async () => {
    const inRoom = (await card()).inRoom?.appointmentId ?? '';
    carded(await backOf(w, w.owner, inRoom));
    const waiting = (await card()).waiting.map((e) => e.appointmentId);
    const named = waiting.find((a) => a !== inRoom) ?? '';
    const stale = await next(named, inRoom);
    expect(stale.conflict?.code).toBe('stale');
    expect((await card()).inRoom).toBeNull();
    const ok = await next(named, null);
    expect(ok.outcome).toBe('applied');
    expect((await card()).inRoom?.appointmentId).toBe(named);
  });
});
