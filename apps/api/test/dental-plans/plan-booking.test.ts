// Spec B-02a criterion 23 (slice B-02-04): an appointment booked for accepted treatments of a plan, of
// a length of its own that a move keeps; what refuses it, and what frees the treatment again.
import { randomUUID } from 'node:crypto';
import { dentalItemBooking } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { cancel, ok as changed, detail, reschedule } from '../appointments/lifecycle-support.ts';
import { needsMoving } from '../appointments/moving-support.ts';
import { book, bookingBody, freeTime } from '../appointments/support.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { db } from '../patient-app/support.ts';
import { called, nextOf } from '../queue/call-support.ts';
import {
  arrived,
  at,
  cardOf,
  command,
  DAY,
  get,
  moved,
  moveTo,
  NEXT_DAY,
  noShowOf,
  post,
  today,
} from '../queue/support.ts';
import { addException, leave } from '../scheduling/exception-support.ts';
import { deskOf, offeredPlan, PULL, planAgain, ROOT } from './app-support.ts';
import { bookingOf, bookRaw } from './booking-support.ts';
import { figures, item, type PlanWorld, planWorld, refusal, said, stopRaw } from './support.ts';

let w: PlanWorld;
let me: string;
/** Added before the clock moves: a doctor with a pace, and one on leave. */
let paced: string;
let away: string;
beforeAll(async () => {
  w = await planWorld(2030_02_05);
  me = w.dentist.cookie;
  [paced, away] = [(await w.doctor()).membershipId, (await w.doctor()).membershipId];
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

/** Both treatments accepted. */
async function accepted() {
  const { plan, patientId } = await offeredPlan(w, [ROOT, PULL]);
  const [a, b] = [item(plan).id, item(plan, 1).id];
  const now = await said(w, me, plan, [
    [a, 'yes'],
    [b, 'yes'],
  ]);
  return { plan: now, patientId, a, b };
}
const bookings = (planId: string) =>
  db().select().from(dentalItemBooking).where(eq(dentalItemBooking.planId, planId));
const deskItem = async (patientId: string, id: string) => {
  const [plan] = await deskOf(w, w.desk.cookie, patientId);
  return plan?.items.find((i) => i.id === id);
};

describe('booking accepted treatments', () => {
  it('makes one appointment for them, of the length asked, and says so on the plan', async () => {
    const { plan, patientId, a, b } = await accepted();
    const card = await bookingOf(w, { patientId, itemIds: [a, b], time: '09:00', minutes: 70 });
    expect([card.start, card.end]).toEqual([at(DAY, '09:00'), at(DAY, '10:10')]);
    const standing = { id: card.id, startsAt: card.start };
    const now = await planAgain(w, { plan, patientId });
    expect(now.items.map((i) => i.appointment)).toEqual([standing, standing]);
    expect(await deskItem(patientId, a)).toMatchObject({ appointment: standing, missedAt: null });
    expect(await bookings(plan.id)).toMatchObject([
      { appointmentId: card.id, bookedBy: w.desk.userId },
      { appointmentId: card.id, bookedBy: w.desk.userId },
    ]);
    // Nobody else is booked in its time.
    const inside = await book(
      w.world.app,
      w.desk.cookie,
      bookingBody({
        ...{ patientId, branchId: w.clinic.branchId, doctorId: w.dentist.membershipId },
        ...{ typeId: w.typeId, start: at(DAY, '10:00') },
      }),
    );
    expect(refusal(inside)).toEqual([409, 'slot_taken']);
  });

  it('the same id and body again is the same appointment', async () => {
    const { plan, patientId, a } = await accepted();
    const id = randomUUID();
    const asked = { patientId, itemIds: [a], time: '10:30' };
    const card = await bookingOf(w, asked, { id });
    expect(await bookingOf(w, asked, { id })).toEqual(card);
    expect(await bookings(plan.id)).toHaveLength(1);
  });

  it('sent twice at one moment, it is one appointment for both', async () => {
    const { plan, patientId, a } = await accepted();
    const id = randomUUID();
    const asked = { patientId, itemIds: [a], time: '10:40' };
    const [one, two] = await Promise.all([
      bookingOf(w, asked, { id }),
      bookingOf(w, asked, { id }),
    ]);
    expect(two).toEqual(one);
    expect(await bookings(plan.id)).toHaveLength(1);
  });

  it('free times are of the length asked', async () => {
    const doctor = await w.doctor();
    const query = {
      ...{ branchId: w.clinic.branchId, doctorId: doctor.membershipId, typeId: w.typeId },
      from: NEXT_DAY,
    };
    const lastOf = (body: Awaited<ReturnType<typeof freeTime>>) =>
      body.days[0]?.slots.at(-1)?.start;
    expect(lastOf(await freeTime(w.world.app, w.desk.cookie, query))).toBe(at(NEXT_DAY, '12:50'));
    const params = new URLSearchParams({ ...query, to: NEXT_DAY, durationMinutes: '90' });
    const long = await get(
      w.world.app,
      `/scheduling/free-time?${params.toString()}`,
      w.desk.cookie,
    );
    expect(lastOf(okBody(long) as Awaited<ReturnType<typeof freeTime>>)).toBe(
      at(NEXT_DAY, '11:30'),
    );
  });

  it('a move keeps the length and the treatments', async () => {
    const { patientId, a } = await accepted();
    const card = await bookingOf(w, {
      ...{ patientId, itemIds: [a], time: '09:00', date: NEXT_DAY, minutes: 60 },
    });
    // Told with it, so that the times asked for to move it are of that length.
    expect(card.type.durationMinutes).toBe(60);
    const { updatedAt } = await detail(w.world.app, w.desk.cookie, card.id);
    const after = changed(
      await reschedule(w.world.app, w.desk.cookie, card.id, {
        ...{ doctorId: w.dentist.membershipId, typeId: w.typeId, expectedUpdatedAt: updatedAt },
        start: at(NEXT_DAY, '10:30'),
      }),
    );
    expect([after.start, after.end]).toEqual([at(NEXT_DAY, '10:30'), at(NEXT_DAY, '11:30')]);
    expect((await deskItem(patientId, a))?.appointment).toEqual({
      ...{ id: card.id, startsAt: at(NEXT_DAY, '10:30') },
    });
  });
});

describe('refused, and nothing is booked', () => {
  it('what is not accepted, booked already, or no longer to be done', async () => {
    const { plan, patientId } = await offeredPlan(w, [ROOT, PULL]);
    const [a, b] = [item(plan).id, item(plan, 1).id];
    const not = await bookRaw(w, { patientId, itemIds: [a, b], time: '11:00' });
    expect(refusal(not)).toEqual([409, 'item_not_accepted']);
    expect(figures(not)).toMatchObject({ itemIds: [a, b] });
    const yes = await said(w, me, plan, [
      [a, 'yes'],
      [b, 'yes'],
    ]);
    await bookingOf(w, { patientId, itemIds: [a], time: '11:00' });
    const twice = await bookRaw(w, { patientId, itemIds: [b, a], time: '11:10' });
    expect(refusal(twice)).toEqual([409, 'item_booked']);
    expect(figures(twice)).toMatchObject({ itemIds: [a] });
    await stopRaw(w, me, yes, { items: [b], reason: 'تجربة' });
    expect(refusal(await bookRaw(w, { patientId, itemIds: [b], time: '11:10' }))).toEqual([
      ...[409, 'item_not_accepted'],
    ]);
    expect(await bookings(plan.id)).toHaveLength(1);
  });

  it('two members at once book it once', async () => {
    const { plan, patientId, a } = await accepted();
    const both = await Promise.all(
      ['11:20', '11:30'].map((time) => bookRaw(w, { patientId, itemIds: [a], time })),
    );
    expect(both.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(await bookings(plan.id)).toHaveLength(1);
  });

  it('another patient’s treatment, one that is not there, and a length alone', async () => {
    const [one, other] = [await accepted(), await accepted()];
    const { patientId } = one;
    for (const id of [other.a, randomUUID()]) {
      const res = await bookRaw(w, { patientId, itemIds: [id], time: '11:40' });
      expect(refusal(res)).toEqual([400, 'validation_failed', 'plan_patient']);
    }
    const length = { planItemIds: undefined, durationMinutes: 30 };
    const alone = await bookRaw(w, { patientId, itemIds: [], time: '11:40' }, length);
    expect(refusal(alone).slice(0, 2)).toEqual([400, 'validation_failed']);
  });

  it('whoever does not see the plans books without them', async () => {
    const { patientId, a } = await accepted();
    const { cookie } = await w.member('assistant');
    const res = await bookRaw(w, { patientId, itemIds: [a], time: '11:50' }, { cookie });
    expect(refusal(res)).toEqual([403, 'forbidden']);
  });
});

describe('what frees a treatment', () => {
  it('a cancelled appointment', async () => {
    const { patientId, a } = await accepted();
    const card = await bookingOf(w, { patientId, itemIds: [a], time: '12:00' });
    const { updatedAt: expectedUpdatedAt } = await detail(w.world.app, w.desk.cookie, card.id);
    changed(
      await cancel(w.world.app, w.desk.cookie, card.id, { reason: 'clinic', expectedUpdatedAt }),
    );
    expect(await deskItem(patientId, a)).toMatchObject({ appointment: null, missedAt: null });
    await bookingOf(w, { patientId, itemIds: [a], time: '12:00' });
  });

  it('a missed one, said until it is booked again; one that ended without it done', async () => {
    const [missed, undone] = [await accepted(), await accepted()];
    const doctor = await w.doctor();
    const extra = { doctorId: doctor.membershipId };
    const first = await bookingOf(
      w,
      { patientId: missed.patientId, itemIds: [missed.a], time: '09:00' },
      extra,
    );
    const second = await bookingOf(
      w,
      { patientId: undone.patientId, itemIds: [undone.a], time: '09:10' },
      extra,
    );
    await moveTo(w, '09:05');
    await arrived(w, second.id);
    moved(await noShowOf(w.world.app, w.desk.cookie, first.id, command(w.clock)));
    expect(await deskItem(missed.patientId, missed.a)).toMatchObject({
      ...{ appointment: null, missedAt: first.start },
    });
    await bookingOf(w, {
      ...{ patientId: missed.patientId, itemIds: [missed.a], time: '12:20' },
    });
    expect(await deskItem(missed.patientId, missed.a)).toMatchObject({ missedAt: null });

    const { queueId } = cardOf(await today(w), doctor.membershipId);
    called(await nextOf(w, w.desk.cookie, queueId));
    expect((await deskItem(undone.patientId, undone.a))?.appointment?.id).toBe(second.id);
    // The next call ends the visit of who was in the room.
    const last = await bookingOf(
      w,
      { patientId: undone.patientId, itemIds: [undone.b], time: '09:20' },
      extra,
    );
    await moveTo(w, '09:20');
    await arrived(w, last.id);
    called(await nextOf(w, w.desk.cookie, queueId));
    expect(await deskItem(undone.patientId, undone.a)).toMatchObject({
      ...{ appointment: null, missedAt: null, state: 'accepted' },
    });
  }, 60_000);
});

describe('a length of its own', () => {
  it('counts for who waits behind it, whatever the doctor’s pace is', async () => {
    const [one, long, last] = [await accepted(), await accepted(), await accepted()];
    const extra = { doctorId: paced };
    const booked = async (of: typeof one, time: string, minutes?: number) =>
      bookingOf(
        w,
        { patientId: of.patientId, itemIds: [of.a], time, ...(minutes ? { minutes } : {}) },
        extra,
      );
    const cards = [
      await booked(one, '09:30'),
      await booked(long, '09:40', 60),
      await booked(last, '10:40'),
    ];
    await moveTo(w, '09:30');
    for (const { id } of cards) await arrived(w, id);
    const { queueId } = cardOf(await today(w), extra.doctorId);
    called(await nextOf(w, w.desk.cookie, queueId));
    await moveTo(w, '09:35');
    // The first ends after five minutes: that is the doctor's pace now.
    called(await nextOf(w, w.desk.cookie, queueId));
    const { waiting } = cardOf(await today(w), extra.doctorId);
    expect(waiting.map((e) => e.expectedAt)).toEqual([at(DAY, '10:35')]);
  });

  it('is what «يحتاج إلى نقل» looks for', async () => {
    const doctorId = away;
    const { branchId } = w.clinic;
    const { patientId, a } = await accepted();
    for (const time of ['10:00', '11:00', '12:00']) {
      const other = { patientId, itemIds: [], time };
      await bookingOf(w, other, { doctorId, planItemIds: undefined });
    }
    const asked = { patientId, itemIds: [a], time: '09:00', date: NEXT_DAY, minutes: 90 };
    const card = await bookingOf(w, asked, { doctorId });
    await addException(w.world.app, w.owner, leave(branchId, doctorId, NEXT_DAY));
    const { items } = await needsMoving(w.world.app, w.owner, { branchId, doctorId });
    expect(items.map((i) => [i.id, i.nearest?.start])).toEqual([
      // Ten minutes would fit today.
      [card.id, at(addDays(NEXT_DAY, 1), '09:00')],
    ]);
  });
});

describe('a booking that is not of a plan', () => {
  it('is as it was', async () => {
    const { patientId, a } = await accepted();
    const card = await bookingOf(
      w,
      { patientId, itemIds: [], time: '12:40' },
      { planItemIds: undefined },
    );
    expect(card.end).toBe(at(DAY, '12:50'));
    expect((await deskItem(patientId, a))?.appointment).toBeNull();
    expect((await post(w.world.app, '/appointments', {}, w.desk.cookie)).statusCode).toBe(400);
  });
});
