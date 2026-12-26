// Cancelling and moving one's own booking (spec A-11a criteria 14, 24, 28, 36, 38, 45, 53; slice
// A-11a-04), where the clinic answers nothing: the deadline to the minute, three moves, and what a
// patient reads after the clinic changed it.
import { randomUUID } from 'node:crypto';
import { MyAppointment, MyTurn } from '@shifa/contracts';
import { appointment, notice, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { wholeAccount } from '../../src/access/index.ts';
import { MyChanges } from '../../src/modules/online-booking/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { db, get, online, post } from '../public-page/support.ts';
import { arrived, moveTo, queueBooking } from '../queue/support.ts';
import {
  at,
  booked,
  bookedFor,
  cancelOf,
  DAY,
  evening,
  held,
  listOf,
  mineOf,
  moveOf,
  type OnlineWorld,
  ok,
  onlineWorld,
  type Patient,
  refused,
  said,
  sameAs,
  slot,
  tryBook,
} from './support.ts';

let w: OnlineWorld;
beforeAll(async () => {
  w = await onlineWorld(1106);
});
afterAll(async () => {
  await w.app.app.close();
});

const day = (n: number) => addDays(DAY, n);
const mine = (res: Awaited<ReturnType<typeof cancelOf>>) => MyAppointment.parse(ok(res));
const turnOf = (p: Patient, id: string) =>
  p.browser.call('GET', `/patient/appointments/${id}/turn`);
const staffRow = async (id: string) =>
  ok(await get(w.app, `/appointments/${id}`, w.desk.cookie)) as { updatedAt: string };

describe('a move (criteria 24, 36, 38)', () => {
  it('takes the new time and frees the old at once, three times', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('09:00', day(1)));
    const id = randomUUID();
    const next = mine(await moveOf(p, first, at(day(1), '10:00'), id));
    expect(next).toMatchObject({
      id: first.id,
      state: 'confirmed',
      startsAt: at(day(1), '10:00'),
      movesLeft: 2,
      move: null,
    });
    // The answer was lost: the same again moves nothing more.
    expect(mine(await moveOf(p, first, at(day(1), '10:00'), id))).toEqual(next);
    await held(w, w.browser(), slot('09:00', day(1)));
    expect(said(await moveOf(p, first, at(day(1), '10:10')))).toEqual([409, 'stale']);
    const second = mine(await moveOf(p, next, at(day(2), '10:00')));
    const third = mine(await moveOf(p, second, at(day(2), '10:10')));
    expect(third).toMatchObject({ movesLeft: 0, allowed: ['cancel', 'confirm'] });
    expect(said(await moveOf(p, third, at(day(2), '10:20')))).toEqual([409, 'moves_used']);
    const told = await db().select().from(notice).where(eq(notice.appointmentId, first.id));
    expect(told.map((n) => n.kind).sort()).toEqual([
      'online_booking',
      'online_move',
      'online_move',
      'online_move',
    ]);
  });

  it('is refused for its own time, a taken one, one not offered, and a day of its person', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('09:10', day(1)));
    const other = await booked(w, p, slot('09:10', day(2)), sameAs(first));
    await held(w, w.browser(), slot('09:20', day(1)));
    expect(said(await moveOf(p, first, first.startsAt))).toEqual([409, 'overlaps_own']);
    for (const time of ['09:20', '14:00', '09:15']) {
      const gone = refused(await moveOf(p, first, at(day(1), time)));
      expect([time, gone.status, gone.code]).toEqual([time, 409, 'slot_taken']);
      expect(gone.nearest).toHaveLength(3);
    }
    expect(refused(await moveOf(p, first, at(day(2), '10:30')))).toMatchObject({
      code: 'limit_reached',
      bookingLimit: { kind: 'same_day', own: { appointmentId: other.id } },
    });
    expect((await mineOf(p, first.id)).startsAt).toBe(first.startsAt);
  });

  it('of a number is none, and another account’s appointment is not found', async () => {
    const [p, q] = [await w.patient(), await w.patient()];
    const number = await booked(w, p, evening(day(1)));
    expect(number).toMatchObject({ changeUntil: null, allowed: ['cancel', 'confirm'] });
    expect(said(await moveOf(p, number, at(day(1), '11:00')))).toEqual([409, 'not_movable']);
    for (const res of [
      await q.browser.call('GET', `/patient/appointments/${number.id}`),
      await turnOf(q, number.id),
      await cancelOf(q, number),
      await moveOf(q, number, at(day(1), '11:00')),
    ]) {
      expect(said(res)).toEqual([404, 'not_found']);
    }
    expect((await listOf(q)).upcoming).toEqual([]);
    // Nobody signed in reads none.
    const res = await w.browser().call('GET', `/patient/appointments/${number.id}`);
    expect(res.statusCode).toBe(401);
  });
});

describe('a cancellation (criterion 24)', () => {
  it('frees the time, says who did it, and is one however often it is sent', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('09:30', day(1)));
    const commandId = randomUUID();
    const gone = mine(await cancelOf(p, first, commandId));
    expect(gone).toMatchObject({ state: 'cancelled', endedBy: 'patient', allowed: ['rebook'] });
    expect(mine(await cancelOf(p, first, commandId))).toEqual(gone);
    expect(said(await cancelOf(p, gone))).toEqual([409, 'too_late']);
    await held(w, w.browser(), slot('09:30', day(1)));
    const list = await listOf(p, `?address=${w.address}`);
    expect([list.upcoming, list.past.map((a) => a.id)]).toEqual([[], [first.id]]);
    expect(await listOf(p, '?address=none-such')).toMatchObject({ upcoming: [], past: [] });
    const [row] = await db().select().from(appointment).where(eq(appointment.id, first.id));
    expect(row).toMatchObject({ cancelReason: 'patient_request', cancelledByKind: 'patient' });
  });

  it('is refused while the clinic is suspended, as the read says, and goes with the account', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('09:40', day(1)));
    const done = await booked(w, p, slot('09:40', day(2)));
    const commandId = randomUUID();
    ok(await cancelOf(p, done, commandId));
    const status = (to: 'suspended' | 'active') =>
      db().update(tenant).set({ status: to }).where(eq(tenant.id, w.clinic.clinicId));
    await status('suspended');
    try {
      const seen = await mineOf(p, first.id);
      expect(seen).toMatchObject({ unavailable: true, allowed: ['call'] });
      const refusal = refused(await cancelOf(p, seen));
      expect(refusal).toMatchObject({ status: 409, code: 'call_clinic' });
      expect(refusal.clinicPhone).toBe(seen.branch.phone);
      const confirmed = await p.browser.call('POST', `/patient/appointments/${first.id}/confirm`, {
        commandId: randomUUID(),
        expectedUpdatedAt: seen.updatedAt,
      });
      expect(said(confirmed)).toEqual([409, 'call_clinic']);
      expect((await mineOf(p, first.id)).state).toBe('confirmed');
      // One that was done before is answered as it was.
      expect(mine(await cancelOf(p, done, commandId)).state).toBe('cancelled');
      // An account that ends takes its appointments along, whatever became of the clinic.
      const change = {
        patient: wholeAccount(p.accountId),
        id: first.id,
        source: 'web' as const,
        requestId: randomUUID(),
      };
      const gone = await w.app.app.get(MyChanges).cancelWithAccount(change, randomUUID());
      expect(gone.state).toBe('cancelled');
    } finally {
      await status('active');
    }
  });
});

describe('what the clinic does (criteria 14, 45)', () => {
  it('its move and its cancellation are said to be the clinic’s', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('10:40', day(1)));
    const move = {
      doctorId: w.dentist.membershipId,
      typeId: w.typeId,
      start: at(day(1), '10:50'),
      queue: null,
      roomId: null,
      overbook: false,
      expectedUpdatedAt: (await staffRow(first.id)).updatedAt,
    };
    ok(await post(w.app, `/appointments/${first.id}/reschedule`, move, w.desk.cookie));
    const moved = await mineOf(p, first.id);
    expect(moved).toMatchObject({
      state: 'moved_by_clinic',
      startsAt: at(day(1), '10:50'),
      movesLeft: 3,
      allowed: ['move', 'cancel', 'confirm'],
    });
    // Their own move after it is theirs.
    const own = mine(await moveOf(p, moved, at(day(1), '11:10')));
    expect(own.state).toBe('confirmed');
    const body = {
      reason: 'clinic',
      expectedUpdatedAt: (await staffRow(first.id)).updatedAt,
    };
    ok(await post(w.app, `/appointments/${first.id}/cancel`, body, w.desk.cookie));
    expect(await mineOf(p, first.id)).toMatchObject({ state: 'cancelled', endedBy: 'clinic' });
  });

  it('another rule is of new bookings, and turning online booking off cancels nothing', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('11:20', day(1)));
    await online(w, w.dentist, { deadlineHours: 24 });
    expect((await mineOf(p, first.id)).changeUntil).toBe(at(day(1), '09:20'));
    const q = await w.patient();
    const later = await booked(w, q, slot('11:20', day(2)));
    expect(later.changeUntil).toBe(at(day(1), '11:20'));
    await online(w, w.dentist, { on: false });
    try {
      const still = await mineOf(p, first.id);
      expect(still.state).toBe('confirmed');
      expect(said(await moveOf(p, still, at(day(1), '11:30')))).toEqual([409, 'online_off']);
      expect(mine(await cancelOf(p, still)).state).toBe('cancelled');
    } finally {
      await online(w, w.dentist, { deadlineHours: 2 });
    }
  });
});

describe('on the day (criteria 24, 28, 53)', () => {
  it('a time changes until the deadline’s minute, a number until it is called', async () => {
    const p = await w.patient();
    const noon = await booked(w, p, slot('12:00'));
    const tomorrow = await booked(w, p, slot('12:00', day(1)), sameAs(noon));
    expect(said(await turnOf(p, tomorrow.id))).toEqual([409, 'not_today']);
    expect(noon.changeUntil).toBe(at(DAY, '10:00'));
    const number = await bookedFor(w, p, evening(), 1);
    const queue = await tryBook(w, await w.patient(), evening());
    ok(queue);
    await queueBooking(w, w.dentist.membershipId);

    await moveTo(w, '10:00');
    const today = ['confirm', 'follow'];
    expect((await mineOf(p, noon.id)).allowed).toEqual(['move', 'cancel', ...today]);
    w.clock.advanceBy(1);
    expect((await mineOf(p, noon.id)).allowed).toEqual(['call', ...today]);
    expect(said(await cancelOf(p, noon))).toEqual([409, 'too_late']);
    expect(said(await moveOf(p, noon, at(DAY, '12:30')))).toEqual([409, 'too_late']);
    const turn = MyTurn.parse(ok(await turnOf(p, noon.id)));
    expect(turn).toMatchObject({ state: 'before_arrival', yours: null });

    expect((await mineOf(p, number.id)).allowed).toEqual(['cancel', ...today]);
    expect(MyTurn.parse(ok(await turnOf(p, number.id)))).toMatchObject({
      state: 'before_arrival',
      yours: 1,
    });
    await arrived(w, number.id);
    expect(MyTurn.parse(ok(await turnOf(p, number.id)))).toMatchObject({
      state: 'waiting',
      yours: 1,
      ahead: 0,
    });
    const here = await mineOf(p, number.id);
    expect(here.allowed).toEqual(['call', 'follow']);
    // In the clinic, reception changes it for everyone; nobody called it yet.
    expect(said(await cancelOf(p, here))).toEqual([409, 'too_late']);

    // Its time went by: it is past, and a day later so is what was cancelled.
    await moveTo(w, '12:11');
    expect((await mineOf(p, noon.id)).state).toBe('past');
    const list = await listOf(p);
    expect(list.past.map((a) => a.id)).toContain(noon.id);
    expect(list.upcoming.map((a) => a.id)).toEqual([number.id, tomorrow.id]);
  });
});
