// Spec A-05 criteria 9, 35 (slice A-05-04): «التالي» runs in one transaction under the
// occurrence's lock, so 20 presses at once (offline commands, without `expectVersion`) call each
// of 20 waiting patients exactly once, in order, none skipped, and finish every one but the last;
// 10 presses at once decided on one card call one patient, the others answer 409
// `already_called` with that call.
import { QueueCall } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { callsOf, nextOf } from './call-support.ts';
import { order } from './order-support.ts';
import {
  arriveOf,
  cardOf,
  command,
  type DayWorld,
  dayWorld,
  moved,
  moveTo,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;

beforeAll(async () => {
  w = await dayWorld(2026_12_62);
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const times = (n: number, from = 9 * 60) =>
  Array.from({ length: n }, (_, i) => {
    const minutes = from + i * 10;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  });

async function arrivedAll(doctorId: string, count: number) {
  const ids: string[] = [];
  for (const time of times(count)) ids.push((await slotAt(w, doctorId, time)).id);
  return ids;
}

describe('«التالي» under parallel presses', () => {
  it('calls 20 waiting patients once each, in order, none skipped', async () => {
    const doctor = await w.doctor(10);
    const ids = await arrivedAll(doctor.membershipId, 20);
    await moveTo(w, '08:30');
    for (const id of ids) moved(await arriveOf(w.world.app, w.desk.cookie, id, command(w.clock)));
    const card = cardOf(await today(w), doctor.membershipId);
    const expected = order(card);
    const answers = await Promise.all(ids.map(() => nextOf(w, w.desk.cookie, card.queueId)));
    expect(answers.map((r) => r.statusCode)).toEqual(ids.map(() => 200));
    const calls = (await callsOf(card.queueId)).filter((c) => c.kind === 'call');
    expect(calls).toHaveLength(20);
    expect(calls.map((c) => c.appointmentId)).toEqual(expected);
    const after = cardOf(await today(w), doctor.membershipId);
    expect(after.waiting).toHaveLength(0);
    expect(after.inRoom?.appointmentId).toBe(expected.at(-1));
    expect(after.counts.done).toBe(19);
  });

  it('calls one patient for 10 presses decided on one card', async () => {
    const doctor = await w.doctor(10);
    const ids = await arrivedAll(doctor.membershipId, 5);
    for (const id of ids) moved(await arriveOf(w.world.app, w.desk.cookie, id, command(w.clock)));
    const card = cardOf(await today(w), doctor.membershipId);
    const answers = await Promise.all(
      Array.from({ length: 10 }, () =>
        nextOf(w, w.desk.cookie, card.queueId, { expectVersion: card.version }),
      ),
    );
    const codes = answers.map((r) => r.statusCode).sort();
    expect(codes).toEqual([200, ...Array.from({ length: 9 }, () => 409)]);
    const winner = answers.find((r) => r.statusCode === 200);
    const callId = winner?.json<{ call: { callId: string } }>().call.callId;
    for (const res of answers.filter((r) => r.statusCode === 409)) {
      const error = res.json<{ error: { code: string; call: unknown } }>().error;
      expect(error.code).toBe('already_called');
      expect(QueueCall.parse(error.call).callId).toBe(callId);
    }
    expect((await callsOf(card.queueId)).filter((c) => c.kind === 'call')).toHaveLength(1);
  });
});
