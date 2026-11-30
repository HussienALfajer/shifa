// A-04 criteria 9, 13, 14, 20, 26, 31 and the edge case on a cancelled overbooking (slice
// A-04-04). A queue booking takes the next number of its occurrence with its expected time, no
// room, its start and end the occurrence's; a cancelled number is never given again. «حجز إضافي»
// (`appointments.overbook`, sensitive: owner and doctor by default, switchable per member) books
// over a taken slot or past capacity (the number after the last), marked and audited, within the
// doctor's cap per shift occurrence; without the key 403 `forbidden`. An overbook of a free slot
// books it normally. A cancelled overbooking frees nothing.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { createRoom, post } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  ahead,
  at,
  book,
  booked,
  bookingBody,
  cancelDirectly,
  chartId,
  createdAudit,
  errorOf,
  freeTime,
  freeTimeOf,
  memberWith,
  openPractitionerLimit,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let plain: string;
let day: string;
let patient: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_12);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock);
  patient = await chartId(world, clinic);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor(capacity = 30, overbookLimit = 2) {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId, { capacity, overbookLimit });
  return d;
}

const queueOf = (doctorId: string, extra: Record<string, unknown> = {}) => ({
  patientId: patient,
  branchId: clinic.branchId,
  doctorId,
  typeId: plain,
  queue: { date: day, shiftId: '17:00' },
  ...extra,
});

describe('queue numbers', () => {
  it('takes the next number with its expected time, no room, the occurrence as start and end', async () => {
    const { membershipId } = await newDoctor(30);
    const first = await booked(world.app, owner, queueOf(membershipId));
    expect(first).toMatchObject({
      start: at(day, '17:00'),
      end: at(day, '21:00'),
      room: null,
      queue: {
        number: 1,
        expectedAt: at(day, '17:00'),
        shiftStart: at(day, '17:00'),
        shiftEnd: at(day, '21:00'),
      },
    });
    const second = await booked(world.app, owner, queueOf(membershipId));
    expect(second.queue).toMatchObject({ number: 2, expectedAt: at(day, '17:08') });
  });

  it('lists each occurrence with capacity, numbers taken and the next one’s time', async () => {
    const { membershipId } = await newDoctor(30);
    for (let i = 0; i < 12; i += 1) await booked(world.app, owner, queueOf(membershipId));
    const free = await freeTime(world.app, owner, {
      branchId: clinic.branchId,
      doctorId: membershipId,
      typeId: plain,
      from: day,
    });
    expect(free.days[0]?.queues).toEqual([
      {
        shiftId: '17:00',
        date: day,
        start: '17:00',
        end: '21:00',
        capacity: 30,
        taken: 12,
        nextNumber: 13,
        nextExpectedAt: at(day, '18:36'),
      },
    ]);
  });

  it('never gives a cancelled number again', async () => {
    const { membershipId } = await newDoctor(30);
    await booked(world.app, owner, queueOf(membershipId));
    const two = await booked(world.app, owner, queueOf(membershipId));
    await cancelDirectly(clinic.clinicId, two.id);
    const three = await booked(world.app, owner, queueOf(membershipId));
    expect(three.queue?.number).toBe(3);
  });

  it('refuses a room for a queue booking and an occurrence the doctor does not work', async () => {
    const { membershipId } = await newDoctor(30);
    const other = await book(
      world.app,
      owner,
      bookingBody(queueOf(membershipId, { queue: { date: day, shiftId: '18:00' } })),
    );
    expect([other.statusCode, errorOf(other).code]).toEqual([409, 'outside_hours']);
    const room = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'غرفة الدور',
    });
    const withRoom = await book(
      world.app,
      owner,
      bookingBody(queueOf(membershipId, { roomId: room.id })),
    );
    expect(withRoom.statusCode, withRoom.body).toBe(400);
    expect(errorOf(withRoom).details?.map((d) => d.path)).toEqual(['body.roomId']);
  });

  it('an extra queue shift is bookable; a leave removes the occurrence', async () => {
    const { membershipId } = await newDoctor(30);
    const later = ahead(clock, 3);
    const extra = await post(
      world.app,
      '/scheduling/exceptions',
      {
        kind: 'extra',
        branchId: clinic.branchId,
        memberId: membershipId,
        from: later,
        to: later,
        startTime: '14:00',
        endTime: '16:00',
        mode: 'queue',
        stepMinutes: null,
        capacity: 10,
        reasonKey: null,
        reasonText: null,
      },
      owner,
    );
    expect(extra.statusCode, extra.body).toBe(201);
    const card = await booked(
      world.app,
      owner,
      queueOf(membershipId, { queue: { date: later, shiftId: '14:00' } }),
    );
    expect(card.queue).toMatchObject({ number: 1, shiftEnd: at(later, '16:00') });
    const leave = await post(
      world.app,
      '/scheduling/exceptions',
      {
        kind: 'leave',
        branchId: clinic.branchId,
        memberId: membershipId,
        from: day,
        to: day,
        startTime: null,
        endTime: null,
        mode: null,
        stepMinutes: null,
        capacity: null,
        reasonKey: 'travel',
        reasonText: null,
      },
      owner,
    );
    expect(leave.statusCode, leave.body).toBe(201);
    const refused = await book(world.app, owner, bookingBody(queueOf(membershipId)));
    expect([refused.statusCode, errorOf(refused).code]).toEqual([409, 'outside_hours']);
    const free = await freeTime(world.app, owner, {
      branchId: clinic.branchId,
      doctorId: membershipId,
      typeId: plain,
      from: day,
    });
    expect(free.days[0]?.queues).toEqual([]);
  });
});

describe('overbooking', () => {
  const slotOf = (doctorId: string, time: string, extra: Record<string, unknown> = {}) => ({
    patientId: patient,
    branchId: clinic.branchId,
    doctorId,
    typeId: plain,
    start: at(day, time),
    ...extra,
  });

  it('the owner books over a taken slot: marked, audited, counted in the shift', async () => {
    const { membershipId } = await newDoctor(30, 3);
    await booked(world.app, owner, slotOf(membershipId, '10:15'));
    const over = await booked(world.app, owner, slotOf(membershipId, '10:15', { overbook: true }));
    expect(over.overbooked).toBe(true);
    expect((await createdAudit(clinic.clinicId, over.id)).map((r) => r.data)).toEqual([
      { overbooked: true, source: 'phone' },
    ]);
    const free = await freeTime(world.app, owner, {
      branchId: clinic.branchId,
      doctorId: membershipId,
      typeId: plain,
      from: day,
      includeTaken: true,
    });
    const morning = free.days[0]?.shifts.find((s) => s.shiftId === '09:00');
    expect(morning).toMatchObject({ mode: 'slot', overbookUsed: 1, overbookLimit: 3 });
    const taken = free.days[0]?.slots.find((s) => s.start === at(day, '10:15'));
    expect(taken?.taken).toBe(true);
  });

  it('an overbook of a free slot books it normally', async () => {
    const { membershipId } = await newDoctor();
    const card = await booked(world.app, owner, slotOf(membershipId, '09:30', { overbook: true }));
    expect(card.overbooked).toBe(false);
  });

  it('a doctor overbooks their own calendar; a receptionist only with the switch on', async () => {
    const doctor = await newDoctor(30, 5);
    await booked(world.app, owner, slotOf(doctor.membershipId, '11:00'));
    const own = await booked(
      world.app,
      doctor.cookie,
      slotOf(doctor.membershipId, '11:00', { overbook: true }),
    );
    expect(own.overbooked).toBe(true);
    const desk = await memberWith(world, clinic, 'receptionist', []);
    const refused = await book(
      world.app,
      desk.cookie,
      bookingBody(slotOf(doctor.membershipId, '11:00', { overbook: true })),
    );
    expect([refused.statusCode, errorOf(refused).code]).toEqual([403, 'forbidden']);
    const allowed = await memberWith(world, clinic, 'receptionist', [
      { key: 'appointments.overbook', granted: true },
    ]);
    const card = await booked(
      world.app,
      allowed.cookie,
      slotOf(doctor.membershipId, '11:00', { overbook: true }),
    );
    expect(card.overbooked).toBe(true);
  });

  it('past capacity takes the number after the last, then the cap answers overbook_limit', async () => {
    const { membershipId } = await newDoctor(2, 1);
    await booked(world.app, owner, queueOf(membershipId));
    await booked(world.app, owner, queueOf(membershipId));
    const full = await book(world.app, owner, bookingBody(queueOf(membershipId)));
    expect([full.statusCode, errorOf(full).code]).toEqual([409, 'shift_full']);
    const over = await booked(world.app, owner, queueOf(membershipId, { overbook: true }));
    expect(over).toMatchObject({ overbooked: true, queue: { number: 3 } });
    const capped = await book(
      world.app,
      owner,
      bookingBody(queueOf(membershipId, { overbook: true })),
    );
    expect([capped.statusCode, errorOf(capped).code]).toEqual([409, 'overbook_limit']);
  });

  it('a cap of 0 allows no overbooking', async () => {
    const { membershipId } = await newDoctor(30, 0);
    await booked(world.app, owner, slotOf(membershipId, '12:00'));
    const res = await book(
      world.app,
      owner,
      bookingBody(slotOf(membershipId, '12:00', { overbook: true })),
    );
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'overbook_limit']);
  });

  it('a cancelled overbooking frees nothing: the slot stays taken', async () => {
    const { membershipId } = await newDoctor();
    await booked(world.app, owner, slotOf(membershipId, '12:30'));
    const over = await booked(world.app, owner, slotOf(membershipId, '12:30', { overbook: true }));
    await cancelDirectly(clinic.clinicId, over.id);
    const res = await book(world.app, owner, bookingBody(slotOf(membershipId, '12:30')));
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'slot_taken']);
  });

  it('taken starts need the overbook key', async () => {
    const { membershipId } = await newDoctor();
    const desk = await memberWith(world, clinic, 'receptionist', []);
    const res = await freeTimeOf(world.app, desk.cookie, {
      branchId: clinic.branchId,
      doctorId: membershipId,
      typeId: plain,
      from: day,
      includeTaken: true,
    });
    expect(res.statusCode).toBe(403);
  });
});
