// Holding a time (spec A-11a criteria 17, 25, 33, 60; slice A-11a-04): five minutes, five more, fifteen in
// all, one a device, without a cookie up to the cap; and reception, who books over it.
import { BookedAppointment, CalendarDay, FreeTime, PublicFreeTime } from '@shifa/contracts';
import { bookingHold } from '@shifa/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UNPROVEN_PER_DAY } from '../../src/modules/online-booking/hold-store.ts';
import { db, get } from '../public-page/support.ts';
import { queueBooking, slotAt } from '../queue/support.ts';
import {
  at,
  type Browser,
  confirmBody,
  confirmOf,
  DAY,
  evening,
  held,
  holdOf,
  NEXT_DAY,
  type OnlineWorld,
  ok,
  onlineWorld,
  readHold,
  refused,
  said,
  signedIn,
  slot,
} from './support.ts';

let w: OnlineWorld;
beforeAll(async () => {
  w = await onlineWorld(1104);
});
afterAll(async () => {
  await w.app.app.close();
});

const MINUTE = 60_000;

describe('a hold (criteria 17, 33)', () => {
  it('keeps the time for one device, and offers another the nearest', async () => {
    const [mine, theirs] = [w.browser(), w.browser()];
    const hold = await held(w, mine, slot('09:00'));
    expect(hold).toMatchObject({
      state: 'held',
      kind: 'slot',
      startsAt: at(DAY, '09:00'),
      number: null,
      extendable: true,
      nearest: [],
    });
    expect(new Date(hold.until).getTime() - w.clock.now().getTime()).toBe(5 * MINUTE);
    const taken = refused(await holdOf(w, theirs, slot('09:00')));
    expect(taken).toMatchObject({ status: 409, code: 'slot_taken' });
    expect(taken.nearest).toHaveLength(3);
    expect(taken.nearest?.map((n) => n.startsAt)).not.toContain(at(DAY, '09:00'));
    // Nobody but the device reads it, lengthens it or leaves it.
    for (const [method, rest] of [
      ['GET', ''],
      ['POST', '/extend'],
      ['DELETE', ''],
    ] as const) {
      const res = await theirs.call(method, `/public/holds/${hold.id}${rest}`);
      expect(said(res)).toEqual([404, 'not_found']);
    }
    expect((await readHold(mine, hold.id)).state).toBe('held');
  });

  it('a device has one: a new one frees the last, and the same time again is its own', async () => {
    const [mine, theirs] = [w.browser(), w.browser()];
    const first = await held(w, mine, slot('09:10'));
    await held(w, mine, slot('09:10'));
    await held(w, mine, slot('09:20'));
    expect((await readHold(mine, first.id)).state).toBe('ended');
    await held(w, theirs, slot('09:10'));
    // Left by hand: free at once.
    const left = await held(w, mine, slot('09:30'));
    expect((await mine.call('DELETE', `/public/holds/${left.id}`)).statusCode).toBe(204);
    await held(w, w.browser(), slot('09:30'));
  });

  it('leaves its time free to its own device alone, which may go back to it', async () => {
    const [mine, theirs] = [w.browser(), w.browser()];
    await held(w, mine, slot('09:50'));
    const path = `/public/clinics/${w.address}/doctors/${w.slug}/free-time`;
    const times = async (browser: Browser) => {
      const res = await browser.call('GET', `${path}?typeId=${w.typeId}&from=${DAY}&days=1`);
      return PublicFreeTime.parse(ok(res)).days[0]?.times;
    };
    expect(await times(mine)).toContain(at(DAY, '09:50'));
    expect(await times(theirs)).not.toContain(at(DAY, '09:50'));
  });

  it('lasts five minutes, five more when asked, fifteen in all', async () => {
    const [mine, theirs] = [w.browser(), w.browser()];
    const { id } = await held(w, mine, slot('09:40'));
    const extend = () => mine.call('POST', `/public/holds/${id}/extend`);
    w.clock.advanceBy(4 * MINUTE);
    expect(ok(await extend())).toMatchObject({ state: 'held', extendable: true });
    w.clock.advanceBy(5 * MINUTE);
    expect(ok(await extend())).toMatchObject({ state: 'held', extendable: false });
    expect(said(await extend())).toEqual([409, 'hold_ended']);
    w.clock.advanceBy(6 * MINUTE - 1);
    expect(refused(await holdOf(w, theirs, slot('09:40'))).code).toBe('slot_taken');
    w.clock.advanceBy(1);
    expect(await readHold(mine, id)).toMatchObject({ state: 'ended', extendable: false });
    await held(w, theirs, slot('09:40'));
  });

  it('is of a number too, an estimate that others’ holds move on', async () => {
    const [mine, theirs] = [w.browser(), w.browser()];
    const first = await held(w, mine, evening());
    expect(first).toMatchObject({ kind: 'queue', number: 1, startsAt: null });
    expect(first.expectedAt).toBe(at(DAY, '17:00'));
    expect(await held(w, theirs, evening())).toMatchObject({ number: 2 });
  });

  it('is refused for a type, a day or a clinic that is not offered', async () => {
    const past = refused(await holdOf(w, w.browser(), slot('05:00')));
    expect(past.code).toBe('slot_taken');
    const nowhere = await holdOf({ ...w, address: 'no-such' }, w.browser(), slot('10:00'));
    expect(said(nowhere)).toEqual([404, 'not_found']);
    const type = { ...w, typeId: '01960000-0000-4000-8000-00000000ffff' };
    expect((await holdOf(type, w.browser(), slot('10:00'))).statusCode).toBe(400);
  });
});

describe('reception books over it (criteria 17, 33, 60)', () => {
  it('a time: the device hears that it was just taken, with the nearest', async () => {
    const mine = w.browser();
    const { id } = await held(w, mine, slot('10:00'));
    const branch = `branchId=${w.clinic.branchId}&date=${DAY}`;
    const day = ok(await get(w.app, `/scheduling/calendar/day?${branch}`, w.owner));
    const calendar = CalendarDay.parse(day);
    expect(calendar.holds.map((h) => h.startsAt)).toContain(at(DAY, '10:00'));
    const query = `branchId=${w.clinic.branchId}&doctorId=${w.dentist.membershipId}&typeId=${w.typeId}&from=${DAY}&to=${DAY}`;
    const free = FreeTime.parse(ok(await get(w.app, `/scheduling/free-time?${query}`, w.owner)));
    expect(free.holds.map((h) => h.startsAt)).toContain(at(DAY, '10:00'));
    expect(free.days[0]?.slots.map((s) => s.start)).toContain(at(DAY, '10:00'));

    await slotAt(w, w.dentist.membershipId, '10:00');
    const now = await readHold(mine, id);
    expect(now).toMatchObject({ state: 'taken_by_clinic', extendable: false });
    expect(now.nearest).toHaveLength(3);
    expect(now.nearest.map((n) => n.startsAt)).not.toContain(at(DAY, '10:00'));
    expect(said(await mine.call('POST', `/public/holds/${id}/extend`))).toEqual([
      409,
      'hold_ended',
    ]);
  });

  it('a number: the clinic takes the next, and the hold moves on by one', async () => {
    const mine = w.browser();
    const hold = await held(w, mine, evening(NEXT_DAY));
    expect(hold.number).toBe(1);
    await queueBooking(w, w.dentist.membershipId, NEXT_DAY);
    expect(await readHold(mine, hold.id)).toMatchObject({ state: 'held' });
    const patient = await signedIn(w, mine);
    const { queue } = BookedAppointment.parse(ok(await confirmOf(patient, confirmBody(hold.id))));
    expect(queue).toMatchObject({ number: 2, shiftId: '17:00' });
  });
});

describe('without a proven phone (criterion 25)', () => {
  it('holds of one doctor’s day stop at the cap, and proven devices pass', async () => {
    await db().delete(bookingHold);
    for (let i = 0; i < UNPROVEN_PER_DAY; i += 1) {
      await held(w, w.browser(), slot(`1${String(1 + Math.floor(i / 6))}:${String(i % 6)}0`));
    }
    expect(said(await holdOf(w, w.browser(), slot('12:30')))).toEqual([409, 'busy']);
    // Another day is another count.
    await held(w, w.browser(), slot('12:30', NEXT_DAY));
    const patient = await w.patient();
    await held(w, patient.browser, slot('12:30'));
    expect(await db().$count(bookingHold)).toBe(UNPROVEN_PER_DAY + 2);
  });
});

// Last: the minutes that pass here end the staff's sessions.
describe('chosen again while it stands (criteria 17, 33)', () => {
  it.each([
    ['a time', () => slot('12:50')],
    ['a number', () => evening()],
  ])('%s goes on: fifteen minutes in all', async (_, when) => {
    await db().delete(bookingHold);
    const mine = w.browser();
    const from = w.clock.now().getTime();
    const minutes = ({ until }: { until: string }) => (new Date(until).getTime() - from) / MINUTE;
    expect(minutes(await held(w, mine, when()))).toBe(5);
    w.clock.advanceBy(4 * MINUTE);
    expect(minutes(await held(w, mine, when()))).toBe(9);
    w.clock.advanceBy(4 * MINUTE);
    const third = await held(w, mine, when());
    expect(minutes(third)).toBe(13);
    // What was given is not taken back by choosing it again.
    ok(await mine.call('POST', `/public/holds/${third.id}/extend`));
    const last = await held(w, mine, when());
    expect(last).toMatchObject({ state: 'held', extendable: false });
    expect(minutes(last)).toBe(15);
    w.clock.advanceBy(7 * MINUTE);
    // Its end is everybody's chance, and then it begins anew.
    expect((await readHold(mine, last.id)).state).toBe('ended');
    const again = await held(w, mine, when());
    expect(minutes(again)).toBe(20);
    // Let go of, it was free for others: it begins anew too.
    w.clock.advanceBy(3 * MINUTE);
    expect((await mine.call('DELETE', `/public/holds/${again.id}`)).statusCode).toBe(204);
    expect(minutes(await held(w, mine, when()))).toBe(23);
  });
});
