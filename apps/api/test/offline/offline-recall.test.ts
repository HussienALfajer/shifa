// Backlog A-05-09 N3 (slice A-05-13): an offline recall keeps the 10 s gap between the device's own
// times, not the upload's. An outbox `[next, recall]` made 15 s apart on the device and uploaded in
// one request recalls (it would answer `recall_too_soon` by the server's clock, the two applied a
// millisecond apart); one made 5 s apart is still `recall_too_soon`; the gap after an online call
// is counted from that call's own device time.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { called, nextOf } from '../queue/call-support.ts';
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
import { cmd, deviceOf, sync } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let device = '';
let queueId = '';
const ids: string[] = [];
const id = (i: number) => ids[i] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_132);
  doctor = await w.doctor();
  for (const time of ['09:00', '09:10', '09:20', '09:30', '09:40']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  await moveTo(w, '09:00');
  for (let i = 0; i < 5; i += 1) await arrived(w, id(i));
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

/** The device's time `seconds` before the server's now. */
const ago = (seconds: number) => new Date(w.clock.now().getTime() - seconds * 1000).toISOString();
const card = async () => cardOf(await today(w), doctor.membershipId);

describe('an offline recall', () => {
  it('recalls when the device made it 15 s after its «التالي», uploaded together', async () => {
    await moveTo(w, '09:10');
    const next = cmd(
      w,
      'next',
      { queueId, appointmentId: id(0), doneAppointmentId: null },
      ago(60),
    );
    const recall = cmd(w, 'recall', { queueId }, ago(45));
    const [n, r] = await sync(w, w.desk.cookie, device, [next, recall]);
    expect(n?.outcome).toBe('applied');
    expect(r?.outcome, JSON.stringify(r)).toBe('applied');
    expect((await card()).inRoom?.recallCount).toBe(1);
  });

  it('is recall_too_soon when the device made it 5 s after its «التالي»', async () => {
    await moveTo(w, '09:20');
    const next = cmd(
      w,
      'next',
      { queueId, appointmentId: id(1), doneAppointmentId: id(0) },
      ago(30),
    );
    const recall = cmd(w, 'recall', { queueId }, ago(25));
    const [n, r] = await sync(w, w.desk.cookie, device, [next, recall]);
    expect(n?.outcome).toBe('applied');
    expect(r?.outcome).toBe('conflict');
    expect(r?.conflict?.code).toBe('recall_too_soon');
    expect((await card()).inRoom?.recallCount).toBe(0);
  });

  it('counts the gap after an online call from that call’s device time', async () => {
    await moveTo(w, '09:30');
    called(await nextOf(w, w.desk.cookie, queueId));
    const calledAt = w.clock.now().getTime();
    await moveTo(w, '09:31');
    // Made 5 s after the online call by the device's clock, uploaded a minute later.
    const soon = cmd(w, 'recall', { queueId }, new Date(calledAt + 5_000).toISOString());
    const [r] = await sync(w, w.desk.cookie, device, [soon]);
    expect(r?.outcome).toBe('conflict');
    expect(r?.conflict?.code).toBe('recall_too_soon');
    const later = cmd(w, 'recall', { queueId }, new Date(calledAt + 30_000).toISOString());
    const [again] = await sync(w, w.desk.cookie, device, [later]);
    expect(again?.outcome, JSON.stringify(again)).toBe('applied');
  });

  it('recalls when the device’s clock runs ahead of the server (review B2)', async () => {
    await moveTo(w, '09:40');
    // The device is two minutes fast: its «التالي» at +120 s, its recall 30 s later.
    const ahead = (seconds: number) =>
      new Date(w.clock.now().getTime() + seconds * 1000).toISOString();
    const next = cmd(
      w,
      'next',
      { queueId, appointmentId: id(3), doneAppointmentId: id(2) },
      ahead(120),
    );
    const recall = cmd(w, 'recall', { queueId }, ahead(150));
    const [n, r] = await sync(w, w.desk.cookie, device, [next, recall]);
    expect(n?.outcome).toBe('applied');
    expect(r?.outcome, JSON.stringify(r)).toBe('applied');
  });
});
