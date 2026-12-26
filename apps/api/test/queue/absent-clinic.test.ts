// Bookings nobody moved, whose time went by while the clinic was the one absent (spec A-04 criteria
// 16, 36, spec A-05 criterion 4; audit SCH-06): under the doctor's leave (a day or some hours) or a
// closure of the branch they are no «لم يحضر» and stay in «مواعيد تحتاج نقلاً» until the reception
// cancels them; a booking outside the leave is still swept, and one whose leave is removed too.
import { scheduleException } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cancel, detail, ok } from '../appointments/lifecycle-support.ts';
import { itemsOf, movingCount, needsMoving } from '../appointments/moving-support.ts';
import { addException, closure, leave } from '../scheduling/exception-support.ts';
import {
  DAY,
  type DayWorld,
  dayWorld,
  jumpTo,
  type Member,
  NEXT_DAY,
  queueBooking,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let away: Member;
let partly: Member;
let third: Member;

beforeAll(async () => {
  w = await dayWorld(2028_02_06);
  away = await w.doctor();
  partly = await w.doctor();
  third = await w.doctor();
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

describe('a time that went by while the clinic was closed', () => {
  it('is kept the same way, a slot and a number', async () => {
    const slot = await slotAt(w, third.membershipId, '09:00', NEXT_DAY);
    const number = await queueBooking(w, third.membershipId, NEXT_DAY);
    await except(closure(w.clinic.branchId, NEXT_DAY));
    await jumpTo(w, '22:05', NEXT_DAY);
    await today(w);
    for (const { id } of [slot, number]) expect(await statusOf(id)).toBe('booked');
    expect((await listed(third)).map((i) => [i.id, i.cause, i.past])).toEqual([
      [number.id, 'branch_closure', true],
      [slot.id, 'branch_closure', true],
    ]);
  }, 180_000);
});
