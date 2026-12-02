// Spec A-05 criteria 10, 11, 12, 33, 34, 43 (slice A-05-04; contract rows Delay, Room for the
// day, «دوري»): a delay of 5–180 minutes with a reason key moves every expected time and says how
// many it moved; «بدأ» counts from now; DELETE clears it; out-of-range or mixed bodies 400. The
// room of a call is the appointment's, else the doctor's room for the day, else their default room
// in the branch, else none (the call names the doctor); another branch's room 404. A doctor sets
// their own delay and reads their own queue in «دوري»; another doctor's queue 404, the accountant
// 403. Audit rows carry ids, minutes and keys only.
import { QueueWalkInOptions } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { booked, chartId, typeId as createTypeId } from '../appointments/support.ts';
import { createRoom } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import {
  called,
  carded,
  clearDelayOf,
  delayed,
  delayOf,
  delaysOf,
  mine,
  mineOf,
  nextOf,
  roomOf,
} from './call-support.ts';
import { saveDoctor } from './order-support.ts';
import {
  arrived,
  at,
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  get,
  type Member,
  moveTo,
  queueAudit,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let samer: Member;
let accountant: Member;
let queueId = '';
const ids: Record<string, string> & Record<'a' | 'b' | 'c' | 'd', string> = {
  a: '',
  b: '',
  c: '',
  d: '',
};
const rooms = { def: '', day: '', appt: '', elsewhere: '' };
const ROOM_NAMES = { def: 'غرفة 1', day: 'غرفة 2', appt: 'غرفة الأشعة' };

beforeAll(async () => {
  w = await dayWorld(2026_12_63);
  doctor = await w.doctor();
  samer = await w.doctor();
  accountant = await w.member('accountant');
  const branchId = w.clinic.branchId;
  const other = await addBranch(w.clinic.clinicId, 'فرع الشهباء');
  const make = async (b: string, name: string) =>
    (await createRoom(w.world.app, w.owner, { branchId: b, name })).id;
  rooms.def = await make(branchId, ROOM_NAMES.def);
  rooms.day = await make(branchId, ROOM_NAMES.day);
  rooms.appt = await make(branchId, ROOM_NAMES.appt);
  rooms.elsewhere = await make(other, 'غرفة الفرع الآخر');
  const withRoom = await createTypeId(w.world, w.owner, {
    name: 'صورة',
    durationMinutes: 10,
    bufferMinutes: 0,
    roomIds: [rooms.appt],
  });
  ids.a = (await slotAt(w, doctor.membershipId, '09:00')).id;
  ids.b = (await slotAt(w, doctor.membershipId, '09:10')).id;
  ids.c = (
    await booked(w.world.app, w.owner, {
      patientId: await chartId(w.world, w.clinic),
      branchId,
      doctorId: doctor.membershipId,
      typeId: withRoom,
      start: at(DAY, '09:20'),
      roomId: rooms.appt,
    })
  ).id;
  ids.d = (await slotAt(w, doctor.membershipId, '09:30')).id;
  await moveTo(w, '08:40');
  for (const key of ['a', 'b', 'c', 'd']) await arrived(w, ids[key] ?? '');
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const id = (key: string) => ids[key] ?? '';
const card = async () => cardOf(await today(w), doctor.membershipId);
const firstExpected = async () => (await card()).waiting[0]?.expectedAt ?? null;

describe('the delay', () => {
  it('refuses minutes out of 5–180 and bodies with both or neither (400)', async () => {
    for (const body of [
      { minutes: 4 },
      { minutes: 181 },
      { minutes: 30, started: true },
      { reason: 'other' },
    ]) {
      const res = await delayOf(w, w.desk.cookie, queueId, body);
      expect(res.statusCode).toBe(400);
      expect(errorOf(res).code).toBe('validation_failed');
    }
  });

  it('counts from the start before the shift', async () => {
    expect(await firstExpected()).toBe(at(DAY, '09:00'));
  });

  it('moves every expected time by the minutes and says how many', async () => {
    const res = delayed(
      await delayOf(w, w.desk.cookie, queueId, { minutes: 30, reason: 'late_start' }),
    );
    expect(res.affectedCount).toBe(4);
    expect(res.card.delay).toMatchObject({ minutes: 30, started: false, reason: 'late_start' });
    expect(res.card.delay?.recordedByName).not.toBeNull();
    expect(res.card.waiting[0]?.expectedAt).toBe(at(DAY, '09:30'));
    const options = await get(
      w.world.app,
      `/queue/walk-in-options?branchId=${w.clinic.branchId}`,
      w.desk.cookie,
    );
    const row = QueueWalkInOptions.parse(options.json()).doctors.find(
      (d) => d.memberId === doctor.membershipId,
    );
    expect(row?.delayMinutes).toBe(30);
  });

  it('counts from now once the doctor started («بدأ»)', async () => {
    const res = delayed(await delayOf(w, doctor.cookie, queueId, { started: true }));
    expect(res.card.delay).toMatchObject({ minutes: null, started: true });
    expect(res.card.waiting[0]?.expectedAt).toBe(w.clock.now().toISOString());
  });

  it('clears the delay', async () => {
    const res = delayed(await clearDelayOf(w, w.desk.cookie, queueId));
    expect(res.card.delay).toBeNull();
    expect(res.card.waiting[0]?.expectedAt).toBe(at(DAY, '09:00'));
  });

  it('keeps each delay and audits ids, minutes and keys only', async () => {
    expect((await delaysOf(queueId)).map((d) => d.kind)).toEqual(['minutes', 'started', 'cleared']);
    const audit = (await queueAudit(w.clinic.clinicId)).filter((r) =>
      ['queue.delay', 'queue.delay_cleared'].includes(r.event),
    );
    expect(audit).toHaveLength(3);
    expect(audit[0]?.data).toEqual({ minutes: 30, reason: 'late_start', started: false });
  });

  it('hides another doctor’s queue (404) and refuses the accountant (403)', async () => {
    expect((await delayOf(w, samer.cookie, queueId, { minutes: 10 })).statusCode).toBe(404);
    expect((await delayOf(w, accountant.cookie, queueId, { minutes: 10 })).statusCode).toBe(403);
  });
});

describe('the room of a call', () => {
  it('has no room without one, and the default room once saved', async () => {
    expect((await card()).room).toBeNull();
    const res = await saveDoctor(w.world.app, w.owner, w.clinic.branchId, doctor.membershipId, {
      walkInRule: 'every_n',
      n: 2,
      defaultRoomId: rooms.def,
      expectedUpdatedAt: null,
    });
    expect(res.statusCode).toBe(200);
    expect((await card()).room).toEqual({ id: rooms.def, name: ROOM_NAMES.def, source: 'default' });
  });

  it('takes the room for the day over the default, and refuses another branch’s (404)', async () => {
    const res = carded(await roomOf(w, w.desk.cookie, queueId, rooms.day));
    expect(res.card.room).toEqual({ id: rooms.day, name: ROOM_NAMES.day, source: 'day' });
    expect((await roomOf(w, w.desk.cookie, queueId, rooms.elsewhere)).statusCode).toBe(404);
    const audit = (await queueAudit(w.clinic.clinicId)).filter((r) => r.event === 'queue.room_set');
    expect(audit).toHaveLength(1);
  });

  it('calls into the room for the day', async () => {
    const res = called(await nextOf(w, w.desk.cookie, queueId));
    expect(res.call?.label).toBe(ROOM_NAMES.day);
  });

  it('falls back to the default room when the day’s is cleared', async () => {
    const res = carded(await roomOf(w, w.desk.cookie, queueId, null));
    expect(res.card.room?.source).toBe('default');
    const next = called(await nextOf(w, w.desk.cookie, queueId));
    expect(next.call?.label).toBe(ROOM_NAMES.def);
  });

  it('calls a patient whose appointment has a room into that room', async () => {
    const res = called(await nextOf(w, w.desk.cookie, queueId));
    expect(res.card.inRoom?.appointmentId).toBe(id('c'));
    expect(res.call?.label).toBe(ROOM_NAMES.appt);
    expect(res.card.room).toEqual({ id: rooms.appt, name: ROOM_NAMES.appt, source: 'appointment' });
  });
});

describe('«دوري»', () => {
  it('shows the doctor their own card and next shift', async () => {
    const body = mine(await mineOf(w, doctor.cookie, w.clinic.branchId));
    expect(body.card?.queueId).toBe(queueId);
    expect(body.card?.inRoom?.appointmentId).toBe(id('c'));
    expect(body.nextOccurrence?.start).toBe(at(DAY, '17:00'));
    const plain = mine(await mineOf(w, doctor.cookie));
    expect(plain.card?.queueId).toBe(queueId);
  });

  it('shows another doctor only their own card, and nobody’s to reception', async () => {
    const other = mine(await mineOf(w, samer.cookie, w.clinic.branchId));
    expect(other.card?.doctor.memberId).toBe(samer.membershipId);
    expect(other.card?.queueId).not.toBe(queueId);
    const desk = mine(await mineOf(w, w.desk.cookie, w.clinic.branchId));
    expect(desk.card).toBeNull();
  });

  it('refuses the accountant (403)', async () => {
    expect((await mineOf(w, accountant.cookie, w.clinic.branchId)).statusCode).toBe(403);
  });
});
