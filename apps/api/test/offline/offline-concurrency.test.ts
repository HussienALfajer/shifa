// Spec A-05 criteria 23, 24 (slice A-05-09; OD-176): the device's row is the lock of its uploads.
// Two uploads of the same batch at once (two tabs, a retry racing the first) apply each command
// once and answer the same results (one `applied`, the other `replayed`). Two devices that both
// pressed «التالي» offline for the same waiting patient: one is applied, the other is a conflict
// `already_called` naming the device, member and time of the call that won; nobody else is called.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { callsOf } from '../queue/call-support.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  dayWorld,
  eventsOf,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { cmd, deviceOf, sameAs, sync, uploaded, uploadOf } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let second: Member;
let deskDevice = '';
let secondDevice = '';
let queueId = '';
const ids: string[] = [];

beforeAll(async () => {
  w = await dayWorld(2026_12_92);
  doctor = await w.doctor();
  second = await w.member('receptionist');
  for (const time of ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  deskDevice = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  secondDevice = await deviceOf(w, second.cookie, 'استقبال-2');
  await moveTo(w, '08:40');
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const id = (i: number) => ids[i] ?? '';

describe('two uploads of one batch at once', () => {
  it('apply every command once and answer the same results', async () => {
    const batch = [0, 1, 2, 3].map((i) => cmd(w, 'arrive', { appointmentId: id(i) }));
    const [a, b] = await Promise.all([
      uploadOf(w, w.desk.cookie, deskDevice, batch),
      uploadOf(w, w.desk.cookie, deskDevice, batch),
    ]);
    const first = uploaded(a).results;
    const other = uploaded(b).results;
    expect(first.map(sameAs)).toEqual(other.map(sameAs));
    for (const [i, r] of first.entries()) {
      const pair = [r.outcome, other[i]?.outcome].sort();
      expect(pair).toEqual(['applied', 'replayed']);
    }
    for (const i of [0, 1, 2, 3]) {
      const arrivals = (await eventsOf(w.clinic.clinicId, id(i))).filter(
        (e) => e.kind === 'arrived',
      );
      expect(arrivals).toHaveLength(1);
    }
    const card = cardOf(await today(w), doctor.membershipId);
    expect(card.waiting.map((e) => e.ticketNumber)).toEqual([1, 2, 3, 4]);
  });
});

describe('two devices call the same patient offline', () => {
  it('applies the first and answers the other already_called with the call that won', async () => {
    await arrived(w, id(4));
    const named = { queueId, appointmentId: id(0), doneAppointmentId: null };
    const mine = cmd(w, 'next', named);
    const theirs = cmd(w, 'next', named);
    const [won] = await sync(w, second.cookie, secondDevice, [theirs]);
    expect(won?.outcome).toBe('applied');
    const [lost] = await sync(w, w.desk.cookie, deskDevice, [mine]);
    expect(lost?.outcome).toBe('conflict');
    expect(lost?.conflict?.code).toBe('already_called');
    expect(lost?.conflict?.detail).toMatchObject({ deviceLabel: 'استقبال-2' });
    expect(lost?.conflict?.detail.byName).toEqual(expect.any(String));
    expect(lost?.conflict?.detail.at).not.toBeNull();
    // Nobody else was called: one call, the patient named; the rest still waiting.
    const calls = await callsOf(queueId);
    expect(calls.map((c) => c.appointmentId)).toEqual([id(0)]);
    const card = cardOf(await today(w), doctor.membershipId);
    expect(card.inRoom?.appointmentId).toBe(id(0));
    expect(card.waiting).toHaveLength(4);
  });

  it('rejects a patient who never arrived (not_found); the device’s next call applies', async () => {
    const c = cmd(w, 'next', { queueId, appointmentId: id(5), doneAppointmentId: null });
    expect((await sync(w, w.desk.cookie, deskDevice, [c]))[0]?.rejected?.code).toBe('not_found');
    const named = cmd(w, 'next', { queueId, appointmentId: id(1), doneAppointmentId: id(0) });
    expect((await sync(w, w.desk.cookie, deskDevice, [named]))[0]?.outcome).toBe('applied');
  });
});
