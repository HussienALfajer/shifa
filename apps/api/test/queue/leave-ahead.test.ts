// Spec A-05 criterion 1 (audit C-1; OD-319): a leave known before the queue was written in, or moved
// since, leaves the shift one queue too. What was written of the queue then holds only the hours
// before the leave; the shift as it was planned says that the hours after it are of the same queue.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EVERY_DAY } from '../appointments/support.ts';
import { cmd, deviceOf, provisionalToken, sync } from '../offline/commands-support.ts';
import { chartInput } from '../patients/support.ts';
import {
  addException,
  type ExceptionBody,
  extraShift,
  leave,
  removeException,
} from '../scheduling/exception-support.ts';
import { readWeek, setWeek, slot } from '../scheduling/schedule-support.ts';
import {
  arrived,
  at,
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  slotAt,
  today,
} from './support.ts';
import { added, walkInBody, walkInOf } from './walk-in-support.ts';

let w: DayWorld;
/** A leave saved before anybody came. */
let ahead: Member;
/** The same, and the first to arrive is booked after the leave. */
let late: Member;
/** A leave moved to a later hour during the shift. */
let moved: Member;
let movedLeave: ExceptionBody;
/** A shift made longer, then a leave in it. */
let longer: Member;
/** A leave, and an extra shift that begins when the shift ends. */
let extra: Member;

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
const awayFor = (doctor: Member, startTime: string, endTime: string) =>
  addException(
    w.world.app,
    w.owner,
    leave(w.clinic.branchId, doctor.membershipId, DAY, { startTime, endTime }),
  );
const walkIn = async (doctor: Member) =>
  added(await walkInOf(w, w.desk.cookie, walkInBody(w, doctor.membershipId)));
const board = async (doctor: Member) => cardOf(await today(w), doctor.membershipId);
const waiting = async (doctor: Member) =>
  (await board(doctor)).waiting.map((e) => e.ticketNumber ?? 0).sort((a, b) => a - b);

beforeAll(async () => {
  w = await dayWorld(2026_12_72);
  ahead = await w.doctor();
  late = await w.doctor();
  moved = await w.doctor();
  longer = await w.member('doctor');
  await week(longer, '09:00', '10:00');
  extra = await w.member('doctor');
  await week(extra, '09:00', '11:00');

  await awayFor(ahead, '11:00', '11:30');
  await awayFor(late, '11:00', '11:30');
  movedLeave = await awayFor(moved, '11:00', '11:30');
  await awayFor(extra, '10:00', '10:20');
  await addException(
    w.world.app,
    w.owner,
    extraShift(w.clinic.branchId, extra.membershipId, DAY, '11:00', '13:00', { stepMinutes: 10 }),
  );
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

// The day's clock only goes forward: what each doctor's queue holds at 09:10 is written here.
const first = new Map<Member, string>();

describe('one queue of a shift with a leave in it', () => {
  it('whoever comes first is number 1, before the leave or booked after it', async () => {
    const before = await slotAt(w, late.membershipId, '09:30');
    const after = await slotAt(w, late.membershipId, '12:00');
    await moveTo(w, '09:10');
    for (const doctor of [ahead, moved, longer, extra]) {
      const { entry, card } = await walkIn(doctor);
      expect(entry.ticketNumber).toBe(1);
      first.set(doctor, card.queueId);
    }
    const early = await arrived(w, after.id);
    expect(early.entry.ticketNumber).toBe(1);
    const next = await arrived(w, before.id);
    expect(next.entry.ticketNumber).toBe(2);
    expect(next.card.queueId).toBe(early.card.queueId);
    expect(await waiting(late)).toEqual([1, 2]);
  });

  it('a leave is moved to a later hour while the queue runs', async () => {
    // Before the clock goes on: a leave holds in every branch, so it ends with the day in Damascus,
    // which comes in the middle of this shift when the run starts in the evening.
    const { id, updatedAt } = movedLeave;
    const removed = await removeException(w.world.app, w.owner, id, updatedAt);
    expect(removed.statusCode, removed.body).toBeLessThan(300);
    await awayFor(moved, '12:00', '12:30');
  });

  it('a shift made longer, then a leave: the numbers go on after it', async () => {
    await week(longer, '09:00', '13:00');
    await awayFor(longer, '09:50', '10:20');
    await moveTo(w, '10:50');
    const next = await walkIn(longer);
    expect(next.entry.ticketNumber).toBe(2);
    expect(next.card.queueId).toBe(first.get(longer));
    expect(await waiting(longer)).toEqual([1, 2]);
  });

  it('a leave saved before anybody came: the numbers go on after it', async () => {
    await moveTo(w, '11:35');
    const next = await walkIn(ahead);
    expect(next.entry.ticketNumber).toBe(2);
    expect(next.card.queueId).toBe(first.get(ahead));
    expect(await waiting(ahead)).toEqual([1, 2]);
    expect(await board(ahead)).toMatchObject({
      state: 'live',
      occurrence: { start: at(DAY, '09:00'), end: at(DAY, '13:00') },
    });
  });

  it('a walk-in a device without internet took during that leave is kept', async () => {
    const at1110 = at(DAY, '11:10');
    const device = await deviceOf(w, w.desk.cookie, 'استقبال الإجازة');
    const file = { patient: chartInput(w.world.phone()), provisionalFileNumber: 9000 };
    const register = cmd(w, 'register_patient', file, at1110);
    const add = cmd(
      w,
      'add_walk_in',
      {
        branchId: w.clinic.branchId,
        doctorMemberId: ahead.membershipId,
        typeId: w.typeId,
        patientRef: register.commandId,
        provisionalTicketNumber: 2,
        provisionalToken: provisionalToken(DAY),
      },
      at1110,
    );
    const results = await sync(w, w.desk.cookie, device, [register, add]);
    expect(results.map((r) => r.outcome)).toEqual(['applied', 'applied']);
    // Number 2 was given at reception meanwhile.
    expect(results[1]?.remaps.ticketNumber).toEqual({ from: 2, to: 3 });
  });

  it('an extra shift that begins when the shift ends is still a queue of its own', async () => {
    const next = await walkIn(extra);
    expect(next.entry.ticketNumber).toBe(1);
    expect(next.card.queueId).not.toBe(first.get(extra));
  });

  it('the numbers go on after the leave that was moved', async () => {
    const before = await waiting(moved);
    await moveTo(w, '12:35');
    const next = await walkIn(moved);
    expect(next.entry.ticketNumber).toBe(before.length + 1);
    expect(next.card.queueId).toBe(first.get(moved));
    expect(await waiting(moved)).toEqual([...before, before.length + 1]);
  });
});
