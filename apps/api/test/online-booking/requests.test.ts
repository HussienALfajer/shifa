// A clinic that answers first (spec A-11a criteria 22, 37, 39, 41, 59, 61, 64; slice A-11a-04): a
// booking and a move that wait hold their time, are accepted or declined by one member, or end by the
// clock when nobody answers.
import { randomUUID } from 'node:crypto';
import {
  AppointmentCard,
  BookingReview,
  MyAppointment,
  OnlineRequestsCount,
} from '@shifa/contracts';
import { appointment, notice } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RequestSweep } from '../../src/modules/online-booking/request-sweep.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { atOnce, deadlocks } from '../appointments/at-once.ts';
import { reschedule } from '../appointments/lifecycle-support.ts';
import { book, bookingBody, chartId } from '../appointments/support.ts';
import { db, get, online, post } from '../public-page/support.ts';
import { arriveOf, command, moveTo, slotAt } from '../queue/support.ts';
import {
  answerOf,
  at,
  booked,
  bookedFor,
  cancelOf,
  DAY,
  evening,
  held,
  holdOf,
  mineOf,
  moveOf,
  type OnlineWorld,
  ok,
  onlineWorld,
  type Patient,
  refused,
  requestsOf,
  said,
  slot,
  somebody,
} from './support.ts';

let w: OnlineWorld;
beforeAll(async () => {
  w = await onlineWorld(1107, { approval: true });
  // The tests sweep themselves and count: the app's own run, every 30 s, would end some before.
  await w.app.app.get(RequestSweep).beforeApplicationShutdown();
});
afterAll(async () => {
  await w.app.app.close();
});

const day = (n: number) => addDays(DAY, n);
const HOUR = 3_600_000;
const sweep = () => w.app.app.get(RequestSweep).run();
const requestOf = async (id: string) => {
  const found = (await requestsOf(w)).find((r) => r.appointmentId === id);
  if (!found) throw new Error('no such request');
  return found;
};
const countOf = async () =>
  OnlineRequestsCount.parse(
    ok(await get(w.app, `/booking/requests/count?branchId=${w.clinic.branchId}`, w.desk.cookie)),
  );
/** What the patient asked, as `[the appointment, its move]`. */
const asked = async (p: Patient, first: MyAppointment, to: string, id = randomUUID()) => ({
  view: MyAppointment.parse(ok(await moveOf(p, first, to, id))),
  id,
});
/** Booked, and accepted by reception. */
const accepted = async (p: Patient, time: string, date: string) => {
  const { id } = await booked(w, p, slot(time, date));
  ok(await answerOf(w, await requestOf(id), 'accept'));
  return mineOf(p, id);
};

describe('a booking that waits (criteria 22, 39, 61)', () => {
  it('holds its time, is no booking yet, and stands once accepted', async () => {
    const p = await w.patient();
    const hold = await held(w, p.browser, slot('09:00', day(2)));
    const review = BookingReview.parse(
      ok(
        await p.browser.call('POST', '/patient/bookings/review', {
          holdId: hold.id,
          person: somebody(),
        }),
      ),
    );
    const by = new Date(w.clock.now().getTime() + 24 * HOUR).toISOString();
    expect(review).toMatchObject({ needsApproval: true, decideBy: by });
    const before = await countOf();
    expect(before.show).toBe(true);
    const mine = await booked(w, p, slot('09:00', day(2)));
    expect(mine).toMatchObject({ state: 'waiting_approval', decideBy: by, allowed: ['cancel'] });
    expect((await countOf()).count).toBe(before.count + 1);
    expect(refused(await holdOf(w, w.browser(), slot('09:00', day(2)))).code).toBe('slot_taken');
    const request = await requestOf(mine.id);
    expect(request).toMatchObject({
      kind: 'new',
      from: null,
      source: 'web',
      noShows: null,
      similar: null,
      decideBy: by,
      person: { name: 'ليلى سعيد التجريبي', sex: 'female' },
    });
    expect((await turnRefused(p, mine.id)).code).toBe('not_today');

    const card = AppointmentCard.parse(ok(await answerOf(w, request, 'accept')));
    expect(card).toMatchObject({ id: mine.id, status: 'booked', approval: null });
    expect(await mineOf(p, mine.id)).toMatchObject({
      state: 'confirmed',
      decideBy: null,
      allowed: ['move', 'cancel', 'confirm'],
    });
    const told = await db().select().from(notice).where(eq(notice.appointmentId, mine.id));
    expect(told.map((n) => n.kind)).toEqual(['booking_request']);
  });

  it('is declined with one of four reasons, which the patient reads with the nearest', async () => {
    for (const reason of ['doctor_unavailable', 'other_doctor', 'call_us', 'day_full']) {
      const p = await w.patient();
      const { id } = await booked(w, p, slot('09:10', day(2)));
      ok(await answerOf(w, await requestOf(id), { decline: reason }));
      const mine = await mineOf(p, id);
      expect(mine).toMatchObject({
        state: 'declined',
        endedBy: 'clinic',
        reason,
        allowed: ['rebook', 'call'],
      });
      expect(mine.nearest).toHaveLength(3);
    }
    const p = await w.patient();
    const { id } = await booked(w, p, slot('09:10', day(2)));
    const other = await answerOf(w, await requestOf(id), { decline: 'rude' });
    expect(other.statusCode).toBe(400);
  });

  it('one answer counts, and the second hears whose it was', async () => {
    const p = await w.patient();
    const { id } = await booked(w, p, slot('09:20', day(2)));
    const request = await requestOf(id);
    const commandId = randomUUID();
    const both = await Promise.all([
      answerOf(w, request, 'accept', { commandId }),
      answerOf(w, request, { decline: 'day_full' }, { cookie: w.owner }),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const late = both.find((r) => r.statusCode === 409);
    if (!late) throw new Error('both answered');
    const { requestHandled, code } = refused(late);
    expect(code).toBe('request_handled');
    expect(requestHandled?.byName).toBeTruthy();
    const row = await mineOf(p, id);
    expect(requestHandled?.outcome).toBe(row.state === 'confirmed' ? 'accepted' : 'declined');
    // The same answer again is the same answer.
    if (row.state === 'confirmed') ok(await answerOf(w, request, 'accept', { commandId }));
  });

  it('is taken back by its patient, and is then no request', async () => {
    const p = await w.patient();
    const mine = await booked(w, p, slot('09:30', day(2)));
    const request = await requestOf(mine.id);
    // Neither while it waits nor after does the clinic say it was a booking.
    const tell = (event: string) =>
      post(
        w.app,
        `/appointments/${mine.id}/messages`,
        { event, commandId: randomUUID() },
        w.desk.cookie,
      );
    expect(said(await tell('reminder'))).toEqual([409, 'not_true_now']);
    ok(await cancelOf(p, mine));
    expect(said(await tell('cancelled'))).toEqual([409, 'not_true_now']);
    const late = refused(await answerOf(w, request, 'accept'));
    expect(late).toMatchObject({
      code: 'request_handled',
      requestHandled: { outcome: 'cancelled' },
    });
    expect((await requestsOf(w)).map((r) => r.appointmentId)).not.toContain(mine.id);
  });

  it('is answered by who may, of a branch they hold', async () => {
    const p = await w.patient();
    const { id } = await booked(w, p, slot('09:40', day(2)));
    const request = await requestOf(id);
    const accountant = await w.member('accountant');
    expect((await answerOf(w, request, 'accept', { cookie: accountant.cookie })).statusCode).toBe(
      403,
    );
    const elsewhere = await w.world.clinic();
    const res = await answerOf(w, request, 'accept', { cookie: elsewhere.owner.cookie });
    expect(res.statusCode).toBe(404);
    // What no patient asked is no request.
    const none = { appointmentId: randomUUID(), updatedAt: request.updatedAt };
    expect((await answerOf(w, none, 'accept')).statusCode).toBe(404);
  });
});

const turnRefused = async (p: Patient, id: string) =>
  refused(await p.browser.call('GET', `/patient/appointments/${id}/turn`));

describe('a move that waits (criteria 37, 38)', () => {
  it('keeps the old time until it is accepted, and then frees it', async () => {
    const p = await w.patient();
    const first = await accepted(p, '10:00', day(2));
    const { view, id } = await asked(p, first, at(day(2), '10:30'));
    expect(view).toMatchObject({
      state: 'confirmed',
      startsAt: at(day(2), '10:00'),
      movesLeft: 3,
      allowed: ['cancel', 'confirm'],
      move: { state: 'waiting', startsAt: at(day(2), '10:30'), reason: null },
    });
    for (const time of ['10:00', '10:30']) {
      expect(refused(await holdOf(w, w.browser(), slot(time, day(2)))).code).toBe('slot_taken');
    }
    expect(said(await moveOf(p, view, at(day(2), '10:50')))).toEqual([409, 'move_waiting']);
    const request = await requestOf(id);
    expect(request).toMatchObject({
      kind: 'move',
      from: at(day(2), '10:00'),
      startsAt: at(day(2), '10:30'),
    });
    // The move itself is nobody's appointment.
    expect((await p.browser.call('GET', `/patient/appointments/${id}`)).statusCode).toBe(404);
    const commandId = randomUUID();
    const card = AppointmentCard.parse(ok(await answerOf(w, request, 'accept', { commandId })));
    expect(card).toMatchObject({ id: first.id, start: at(day(2), '10:30') });
    const again = await answerOf(w, request, 'accept', { commandId });
    expect(AppointmentCard.parse(ok(again)).id).toBe(first.id);
    expect(await mineOf(p, first.id)).toMatchObject({
      state: 'confirmed',
      startsAt: at(day(2), '10:30'),
      movesLeft: 2,
      move: null,
    });
    await held(w, w.browser(), slot('10:00', day(2)));
  });

  it.each([
    ['accepted', 6],
    ['moved there by reception', 7],
  ] as const)(
    'its time, wanted by a booking at that instant, is the appointment’s: %s',
    async (how, ahead) => {
      const { membershipId: doctorId } = w.dentist;
      const where = { doctorId, branchId: w.clinic.branchId, typeId: w.typeId };
      const other = await chartId(w.world, w.clinic);
      const before = await deadlocks();
      for (const [from, to] of [
        ['09:00', '11:00'],
        ['09:30', '11:30'],
        ['10:00', '12:00'],
      ] as const) {
        const start = at(day(ahead), to);
        const p = await w.patient();
        const first = await accepted(p, from, day(ahead));
        const { id } = await asked(p, first, start);
        const request = await requestOf(id);
        const { updatedAt } = await mineOf(p, first.id);
        const input = { ...where, start, expectedUpdatedAt: updatedAt };
        const answers = await atOnce(2, () =>
          Promise.all([
            how === 'accepted'
              ? answerOf(w, request, 'accept')
              : reschedule(w.app, w.desk.cookie, first.id, input),
            book(w.app, w.desk.cookie, bookingBody({ patientId: other, ...where, start })),
          ]),
        );
        expect(answers.map((r) => r.statusCode)).toEqual([200, 409]);
        expect(answers.slice(1).map(said)).toEqual([[409, 'slot_taken']]);
        expect((await mineOf(p, first.id)).startsAt).toBe(start);
      }
      // Neither waited for the other until the database ended one of them.
      expect((await deadlocks()) - before).toBe(0);
    },
  );

  it('declined, the appointment stays as it was and says why', async () => {
    const p = await w.patient();
    const first = await accepted(p, '11:00', day(2));
    const { id } = await asked(p, first, at(day(2), '11:30'));
    ok(await answerOf(w, await requestOf(id), { decline: 'day_full' }));
    const mine = await mineOf(p, first.id);
    expect(mine).toMatchObject({
      state: 'confirmed',
      startsAt: at(day(2), '11:00'),
      movesLeft: 3,
      allowed: ['move', 'cancel', 'confirm'],
      move: { state: 'declined', reason: 'day_full' },
    });
    expect(mine.nearest).toHaveLength(3);
    await held(w, w.browser(), slot('11:30', day(2)));
  });

  it('ends with its appointment, cancelled by the patient or by the clinic', async () => {
    const p = await w.patient();
    const first = await accepted(p, '12:00', day(2));
    const { view, id } = await asked(p, first, at(day(2), '12:30'));
    const request = await requestOf(id);
    ok(await cancelOf(p, view));
    expect(said(await answerOf(w, request, 'accept'))).toEqual([409, 'original_closed']);
    const [row] = await db().select().from(appointment).where(eq(appointment.id, id));
    expect(row).toMatchObject({ status: 'cancelled', cancelReason: 'move_ended' });
    await held(w, w.browser(), slot('12:30', day(2)));
    await held(w, w.browser(), slot('12:00', day(2)));
    expect((await mineOf(p, first.id)).move).toBeNull();
  });
});

describe('nobody answers (criteria 22, 59, 64)', () => {
  it('ends to the minute, two hours before, and a number has half an hour at least', async () => {
    const p = await w.patient();
    const noon = await booked(w, p, slot('12:00'));
    expect(noon.decideBy).toBe(at(DAY, '10:00'));
    const stays = await accepted(await w.patient(), '12:50', DAY);
    const number = await bookedFor(w, p, evening(), 1);
    expect(number).toMatchObject({ state: 'waiting_approval', decideBy: at(DAY, '15:00') });
    const mover = await w.patient();
    const kept = await accepted(mover, '12:40', DAY);
    const { id: move } = await asked(mover, kept, at(day(3), '12:00'));
    // What waits is not received at the desk.
    const early = await arriveOf(w.app, w.desk.cookie, noon.id, command(w.clock));
    expect(early.statusCode).toBe(409);

    await moveTo(w, '09:59');
    expect(await sweep()).toBe(0);
    const request = await requestOf(noon.id);
    await moveTo(w, '10:00');
    expect(said(await answerOf(w, request, 'accept'))).toEqual([409, 'request_expired']);
    expect(await sweep()).toBe(1);
    expect(await sweep()).toBe(0);
    expect(said(await answerOf(w, request, 'accept'))).toEqual([409, 'request_expired']);
    const over = await mineOf(p, noon.id);
    expect(over).toMatchObject({ state: 'unanswered', endedBy: 'system', allowed: ['rebook'] });
    expect(over.nearest).toHaveLength(3);
    // The time is free again; a request needs three hours, so now it is reception's only.
    expect(refused(await holdOf(w, w.browser(), slot('12:00'))).code).toBe('slot_taken');
    await slotAt(w, w.dentist.membershipId, '12:00');

    // A move is answered while the time it keeps can still be kept.
    await moveTo(w, '10:40');
    expect(await sweep()).toBe(1);
    expect(await mineOf(mover, kept.id)).toMatchObject({
      state: 'confirmed',
      startsAt: at(DAY, '12:40'),
      move: { state: 'unanswered' },
    });
    expect((await requestsOf(w)).map((r) => r.appointmentId)).not.toContain(move);
    expect(stays.state).toBe('confirmed');

    await moveTo(w, '14:50');
    const late = await booked(w, await w.patient(), evening());
    expect(late.decideBy).toBe(at(DAY, '15:20'));
    // The doctor stopped asking first, and what waits still shows (criterion 41).
    await online(w, w.dentist, { approval: false });
    expect((await requestOf(late.id)).number).toBe(2);
    expect((await countOf()).show).toBe(true);
  });
});
