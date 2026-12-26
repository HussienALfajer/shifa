// Spec A-05 criterion 1 (audit C-1; OD-319): today's hours changed while a shift is on. A leave inside
// the shift, or an earlier start, leaves the doctor one queue: whoever comes after it takes the next
// number, on the same card, and nobody who waits disappears from it. The numbers booked for the hours
// after the leave go on from the same counter, and a reception device keeps one queue too. While the
// doctor is away no walk-in is added, and the card says when they are back. An extra shift right after
// a shift has a queue of its own (OD-319).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bookingBody, chartId, EVERY_DAY, freeTime } from '../appointments/support.ts';
import { cmd, deviceOf, provisionalToken, sync } from '../offline/commands-support.ts';
import { snapshot } from '../offline/support.ts';
import { chartInput } from '../patients/support.ts';
import { addException, extraShift, leave } from '../scheduling/exception-support.ts';
import { readWeek, setWeek, slot } from '../scheduling/schedule-support.ts';
import {
  arrived,
  at,
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moveTo,
  post,
  queueBooking,
  slotAt,
  today,
} from './support.ts';
import { added, walkInBody, walkInOf, walkInOptions } from './walk-in-support.ts';

let w: DayWorld;
let away: Member;
let early: Member;
let numbers: Member;
let longer: Member;

/** The doctor's week from now on: the same slots every day. */
const week = async ({ membershipId }: Member, start: string, end: string) => {
  const { branchId } = w.clinic;
  const saved = await readWeek(w.world.app, w.owner, membershipId, branchId);
  await setWeek(w.world.app, w.owner, membershipId, {
    branchId,
    stepMinutes: 10,
    shifts: EVERY_DAY.map((day) => slot(day, start, end)),
    expectedUpdatedAt: saved.updatedAt,
  });
};
const walkIn = async (doctor: Member) =>
  added(await walkInOf(w, w.desk.cookie, walkInBody(w, doctor.membershipId)));
const board = async (doctor: Member) => cardOf(await today(w), doctor.membershipId);
const waiting = async (doctor: Member) =>
  (await board(doctor)).waiting.map((e) => e.ticketNumber ?? 0).sort((a, b) => a - b);
const awayFor = (doctor: Member, startTime: string, endTime: string) =>
  addException(
    w.world.app,
    w.owner,
    leave(w.clinic.branchId, doctor.membershipId, DAY, { startTime, endTime }),
  );

beforeAll(async () => {
  w = await dayWorld(2026_12_71);
  away = await w.doctor();
  numbers = await w.doctor();
  early = await w.member('doctor');
  await week(early, '10:00', '13:00');
  longer = await w.member('doctor');
  await week(longer, '09:00', '10:00');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('numbers booked for a shift with a leave in it', () => {
  it('go on from the queue somebody is in already', async () => {
    const first = await queueBooking(w, numbers.membershipId);
    const { card } = await arrived(w, first.id);
    await awayFor(numbers, '18:00', '18:30');
    const day = await freeTime(w.world.app, w.owner, {
      doctorId: numbers.membershipId,
      branchId: w.clinic.branchId,
      typeId: w.typeId,
      from: DAY,
      to: DAY,
    });
    const offered = day.days[0]?.queues.map((q) => [q.shiftId, q.nextNumber]);
    expect(offered).toEqual([
      ['17:00', 2],
      ['18:30', 2],
    ]);
    const res = await post(
      w.world.app,
      '/appointments',
      bookingBody({
        patientId: await chartId(w.world, w.clinic),
        branchId: w.clinic.branchId,
        doctorId: numbers.membershipId,
        typeId: w.typeId,
        queue: { date: DAY, shiftId: '18:30' },
      }),
      w.owner,
    );
    expect(res.statusCode, res.body).toBe(201);
    const second = await arrived(w, res.json<{ id: string }>().id);
    expect(second.entry.ticketNumber).toBe(2);
    expect(second.card.queueId).toBe(card.queueId);
    expect(await waiting(numbers)).toEqual([1, 2]);
  });
});

describe('an earlier start', () => {
  it('keeps the queue of whoever came before it', async () => {
    const appt = await slotAt(w, early.membershipId, '10:30');
    await moveTo(w, '09:20');
    const { card } = await arrived(w, appt.id);
    await week(early, '09:00', '13:00');
    const next = await walkIn(early);
    expect(next.entry.ticketNumber).toBe(2);
    expect(next.card.queueId).toBe(card.queueId);
    expect(await waiting(early)).toEqual([1, 2]);
    expect((await board(early)).occurrence).toMatchObject({
      start: at(DAY, '09:00'),
      end: at(DAY, '13:00'),
    });
  });
});

describe('a leave inside a shift', () => {
  it('leaves one queue: the next arrival and the next walk-in go on with its numbers', async () => {
    const before = await slotAt(w, away.membershipId, '09:30');
    const after = await slotAt(w, away.membershipId, '12:00');
    const { card } = await arrived(w, before.id);
    expect((await walkIn(away)).entry.ticketNumber).toBe(2);
    expect((await walkIn(longer)).entry.ticketNumber).toBe(1);
    await week(longer, '09:00', '13:00');
    expect((await walkIn(longer)).entry.ticketNumber).toBe(2);
    await awayFor(longer, '09:50', '10:20');
    await moveTo(w, '10:30');
    await awayFor(away, '11:00', '11:30');

    await moveTo(w, '11:10');
    const refused = await walkInOf(w, w.desk.cookie, walkInBody(w, away.membershipId));
    expect([refused.statusCode, errorOf(refused).code]).toEqual([409, 'no_shift_now']);
    const option = (await walkInOptions(w)).doctors.find((d) => d.memberId === away.membershipId);
    expect(option).toMatchObject({
      queueId: card.queueId,
      available: false,
      reason: 'before_shift',
      startsAt: at(DAY, '11:30'),
      nextNumber: 3,
    });
    expect(await board(away)).toMatchObject({
      queueId: card.queueId,
      state: 'before',
      occurrence: { start: at(DAY, '11:30'), end: at(DAY, '13:00') },
    });

    await moveTo(w, '11:35');
    const third = await arrived(w, after.id);
    expect(third.entry.ticketNumber).toBe(3);
    expect(third.card.queueId).toBe(card.queueId);
    const fourth = await walkIn(away);
    expect(fourth.entry.ticketNumber).toBe(4);
    expect(fourth.card.queueId).toBe(card.queueId);
    expect(await waiting(away)).toEqual([1, 2, 3, 4]);
    expect(await board(away)).toMatchObject({
      state: 'live',
      occurrence: { start: at(DAY, '09:00'), end: at(DAY, '13:00') },
    });
  });

  it('leaves a reception device one queue to number from', async () => {
    const day = await snapshot(w);
    const mine = day.counters.filter((c) => c.memberId === away.membershipId);
    const { queueId } = await board(away);
    expect(mine.map((c) => [c.queueId === queueId, c.nextTicketNumber])).toEqual([
      [true, 5],
      // The evening shift.
      [false, 1],
    ]);
    const cards = day.cards.filter((c) => c.doctor.memberId === away.membershipId);
    expect(cards.map((c) => c.queueId)).toEqual(mine.map((c) => c.queueId));
  });

  it('keeps the walk-in a device without internet took during it', async () => {
    const chart = chartInput(w.world.phone());
    const at1110 = at(DAY, '11:10');
    const device = await deviceOf(w, w.desk.cookie, 'استقبال الإجازة');
    const file = { patient: chart, provisionalFileNumber: 9000 };
    const register = cmd(w, 'register_patient', file, at1110);
    const add = cmd(
      w,
      'add_walk_in',
      {
        branchId: w.clinic.branchId,
        doctorMemberId: away.membershipId,
        typeId: w.typeId,
        patientRef: register.commandId,
        provisionalTicketNumber: 3,
        provisionalToken: provisionalToken(DAY),
      },
      at1110,
    );
    const results = await sync(w, w.desk.cookie, device, [register, add]);
    expect(results.map((r) => r.outcome)).toEqual(['applied', 'applied']);
    expect(results[1]?.remaps.ticketNumber).toEqual({ from: 3, to: 5 });
  });

  it('leaves one queue of a shift made longer before it too', async () => {
    const next = await walkIn(longer);
    expect(next.entry.ticketNumber).toBe(3);
    expect(await waiting(longer)).toEqual([1, 2, 3]);
  });
});

describe('an extra shift right after a shift (OD-319)', () => {
  it('has a queue of its own, numbered from 1', async () => {
    const first = (await board(early)).queueId;
    await addException(
      w.world.app,
      w.owner,
      extraShift(w.clinic.branchId, early.membershipId, DAY, '13:00', '14:00', { stepMinutes: 10 }),
    );
    await moveTo(w, '13:05');
    const next = await walkIn(early);
    expect(next.entry.ticketNumber).toBe(1);
    expect(next.card.queueId).not.toBe(first);
  });
});
