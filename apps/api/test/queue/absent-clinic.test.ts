// Bookings nobody moved, whose time went by while the clinic was the one absent (spec A-04 criteria
// 16, 36, spec A-05 criterion 4; audit SCH-06): under the doctor's leave (a day or some hours) or a
// closure of the branch they are no «لم يحضر» and stay in «مواعيد تحتاج نقلاً» until the reception
// cancels them; a booking outside the leave is still swept, and one whose leave is removed too.
import { scheduleException } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { cancel, detail, ok } from '../appointments/lifecycle-support.ts';
import { itemsOf, movingCount, needsMoving } from '../appointments/moving-support.ts';
import {
  addException,
  closure,
  leave,
  patchException,
  removeException,
} from '../scheduling/exception-support.ts';
import {
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  jumpTo,
  type Member,
  queueBooking,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let away: Member;
let partly: Member;
let third: Member;
let numbers: Member;
let evening: Member;
let ill: Member;

beforeAll(async () => {
  w = await dayWorld(2028_02_06);
  away = await w.doctor();
  partly = await w.doctor();
  third = await w.doctor();
  numbers = await w.doctor();
  evening = await w.doctor();
  ill = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const except = (body: Record<string, unknown>) => addException(w.world.app, w.owner, body);
const statusOf = async (id: string) => (await detail(w.world.app, w.desk.cookie, id)).status;
const listed = async (doctor: Member) =>
  itemsOf(
    await needsMoving(w.world.app, w.desk.cookie, { branchId: w.clinic.branchId }),
    doctor.membershipId,
  );

describe('a time that went by under a leave', () => {
  it('is no no-show and stays in the list until it is cancelled', async () => {
    const { branchId } = w.clinic;
    const slot = await slotAt(w, away.membershipId, '09:00');
    const number = await queueBooking(w, away.membershipId);
    const inside = await slotAt(w, partly.membershipId, '09:00');
    const outside = await slotAt(w, partly.membershipId, '11:00');
    await except(leave(branchId, away.membershipId, DAY));
    const hours = { startTime: '09:00', endTime: '10:00' };
    const part = await except(leave(branchId, partly.membershipId, DAY, hours));
    expect((await listed(away)).map((i) => [i.id, i.past])).toEqual([
      [slot.id, false],
      [number.id, false],
    ]);

    // An hour after the last shift of the day.
    await jumpTo(w, '22:05');
    await today(w);
    for (const { id } of [slot, number, inside]) expect(await statusOf(id)).toBe('booked');
    expect(await statusOf(outside.id)).toBe('no_show');

    const items = await listed(away);
    expect(items.map((i) => [i.id, i.cause, i.past, i.nearest])).toEqual([
      [number.id, 'doctor_leave', true, null],
      [slot.id, 'doctor_leave', true, null],
    ]);
    expect((await listed(partly)).map((i) => i.id)).toEqual([inside.id]);
    expect(await movingCount(w.world.app, w.desk.cookie, branchId)).toBe(3);
    const [first] = items;
    const body = { reason: 'doctor_leave', expectedUpdatedAt: first?.updatedAt ?? '' };
    ok(await cancel(w.world.app, w.desk.cookie, number.id, body));
    expect((await listed(away)).map((i) => i.id)).toEqual([slot.id]);

    // The leave was a mistake and removed: the patient is the one who did not come. In the database,
    // for the route refuses an ended leave, and at some hours this one has ended (the test branch's
    // zone follows the hour the tests run, a leave ends by the default zone).
    await superuserDb(workerDatabaseName())
      .update(scheduleException)
      .set({ removedAt: w.clock.now() })
      .where(eq(scheduleException.id, part.id));
    await today(w);
    expect(await statusOf(inside.id)).toBe('no_show');
    expect(await listed(partly)).toEqual([]);
  }, 60_000);
});

// Audit SCH-06: only the leave the patient would have met excuses them.
describe('a number under a leave of some hours', () => {
  it('is excused by the hour it was expected at, not by the whole shift', async () => {
    const { branchId } = w.clinic;
    const second = addDays(DAY, 2);
    const early = await queueBooking(w, numbers.membershipId, second);
    const late = await queueBooking(w, evening.membershipId, second);
    // Both are the first number of a shift from 17:00 to 21:00.
    const first = { startTime: '17:00', endTime: '18:00' };
    const last = { startTime: '20:00', endTime: '21:00' };
    await except(leave(branchId, numbers.membershipId, second, first));
    await except(leave(branchId, evening.membershipId, second, last));
    await jumpTo(w, '22:05', second);
    await today(w);
    expect(await statusOf(early.id)).toBe('booked');
    expect(await statusOf(late.id)).toBe('no_show');
    expect((await listed(numbers)).map((i) => [i.id, i.past])).toEqual([[early.id, true]]);
    expect(await listed(evening)).toEqual([]);
  }, 180_000);
});

describe('a leave under way', () => {
  it('still covers its past days once it is removed, and cannot start later', async () => {
    const { branchId } = w.clinic;
    const [from, middle, to] = [addDays(DAY, 3), addDays(DAY, 5), addDays(DAY, 7)];
    const past = await slotAt(w, ill.membershipId, '09:00', from);
    const back = await slotAt(w, ill.membershipId, '12:00', middle);
    const away = await except(leave(branchId, ill.membershipId, from, { to }));
    // Two days in: whatever the hour of the run, it began on an earlier day in the default zone too.
    await jumpTo(w, '06:30', middle);
    const later = await patchException(w.world.app, w.owner, away.id, {
      ...{ startTime: null, endTime: null, mode: null, stepMinutes: null, capacity: null },
      ...{ reasonKey: 'travel', reasonText: null, expectedUpdatedAt: away.updatedAt },
      from: addDays(DAY, 6),
      to,
    });
    expect([later.statusCode, errorOf(later).code]).toEqual([400, 'validation_failed']);
    expect(later.body).toContain('effective_date');
    // They came back early.
    ok(await removeException(w.world.app, w.owner, away.id, away.updatedAt));
    await jumpTo(w, '22:05', middle);
    await today(w);
    expect(await statusOf(past.id)).toBe('booked');
    expect((await listed(ill)).map((i) => [i.id, i.cause, i.past])).toEqual([
      [past.id, 'doctor_leave', true],
    ]);
    // Of the day it was removed, as of a leave made by mistake: nothing.
    expect(await statusOf(back.id)).toBe('no_show');
  }, 180_000);
});

describe('a time that went by while the clinic was closed', () => {
  it('is kept the same way, a slot and a number', async () => {
    const closed = addDays(DAY, 8);
    const slot = await slotAt(w, third.membershipId, '09:00', closed);
    const number = await queueBooking(w, third.membershipId, closed);
    await except(closure(w.clinic.branchId, closed));
    await jumpTo(w, '22:05', closed);
    await today(w);
    for (const { id } of [slot, number]) expect(await statusOf(id)).toBe('booked');
    expect((await listed(third)).map((i) => [i.id, i.cause, i.past])).toEqual([
      [number.id, 'branch_closure', true],
      [slot.id, 'branch_closure', true],
    ]);
  }, 180_000);
});
