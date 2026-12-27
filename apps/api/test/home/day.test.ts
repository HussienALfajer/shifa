// The day of `GET /home` (spec A-13 criteria 4, 24, 25, 32; slice A-13-02): a day with no shift, with
// and without somebody there; the next time and the average wait as the day goes; past midnight, where
// each branch counts its own day and the counts are those of the new one.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { workEveryDay } from '../appointments/support.ts';
import { called, nextOf } from '../queue/call-support.ts';
import {
  arrived,
  at,
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  jumpTo,
  type Member,
  moveTo,
  NEXT_DAY,
  queueBooking,
  slotAt,
  today,
} from '../queue/support.ts';
import { addException, closure, extraShift, leave } from '../scheduling/exception-support.ts';
import { get } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import { homeOf, sessionIn, slotIn, zoned } from './support.ts';

let w: DayWorld;
let doctor: Member;
let idle: Member;
let second: string;
let deskAll: Member;

beforeAll(async () => {
  w = await dayWorld(2029_01_02);
  second = await addBranch(w.clinic.clinicId, 'فرع اعزاز');
  doctor = await w.doctor();
  idle = await w.member('doctor');
  deskAll = w.desk;
  await sessionIn(deskAll, null);
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const home = (m: Member, branchId?: string) => homeOf(w.world.app, m.cookie, branchId);
const queue = async () => (await home(w.desk, w.clinic.branchId)).queue;

describe('no shift today (criterion 25)', () => {
  it('says so where nobody works, with the four counts at zero', async () => {
    const h = await home(w.desk, second);
    expect(h.queue).toEqual({
      waiting: 0,
      inRoom: 0,
      toCome: 0,
      done: 0,
      noShow: 0,
      avgWaitMinutes: null,
      nextAt: null,
      working: false,
    });
    expect((await home(idle, w.clinic.branchId)).mine).toMatchObject({ working: false, done: 0 });
    expect((await home(deskAll)).branches.map((b) => b.working)).toEqual([true, false]);
  });

  it('but not once somebody is there', async () => {
    await workEveryDay(w.world, w.owner, idle.membershipId, second, { stepMinutes: 10 });
    await zoned(w.world.app, w.owner, second);
    const { id } = await slotIn(w, second, idle.membershipId, '09:00');
    await addException(w.world.app, w.owner, leave(second, idle.membershipId, DAY));
    // Booked, and nobody works: it needs moving, and the day is still one without a shift.
    expect((await home(w.desk, second)).queue).toMatchObject({ toCome: 1, working: false });
    await moveTo(w, '08:30');
    await arrived(w, id);
    expect((await home(w.desk, second)).queue).toMatchObject({ waiting: 1, working: true });
  });
});

describe('the next time and the average wait (criterion 32)', () => {
  it('follow the day', async () => {
    const [a, b] = [
      await slotAt(w, doctor.membershipId, '09:00'),
      await slotAt(w, doctor.membershipId, '09:20'),
    ];
    const number = await queueBooking(w, doctor.membershipId);
    expect(await queue()).toMatchObject({
      toCome: 3,
      avgWaitMinutes: null,
      nextAt: at(DAY, '09:00'),
      working: true,
    });
    // Late, and still to come: the next is the one after them.
    await moveTo(w, '09:05');
    expect(await queue()).toMatchObject({ toCome: 3, nextAt: at(DAY, '09:20') });
    await arrived(w, a.id);
    await arrived(w, b.id);
    // A number is expected at its own time.
    expect(await queue()).toMatchObject({
      waiting: 2,
      toCome: 1,
      nextAt: number.queue?.expectedAt,
    });
    await moveTo(w, '09:15');
    const { queueId } = cardOf(await today(w), doctor.membershipId);
    called(await nextOf(w, w.desk.cookie, queueId));
    expect(await queue()).toMatchObject({ waiting: 1, inRoom: 1, avgWaitMinutes: 10 });
    await moveTo(w, '09:36');
    called(await nextOf(w, w.desk.cookie, queueId));
    expect(await queue()).toMatchObject({ inRoom: 1, done: 1, avgWaitMinutes: 21 });
    expect(await queue()).toMatchObject((await today(w)).summary);
  });
});

describe('across midnight (criterion 4)', () => {
  it('every count is of the new day, in the branch’s own zone', async () => {
    await slotAt(w, doctor.membershipId, '09:10', NEXT_DAY);
    await jumpTo(w, '23:58');
    const before = await home(w.desk, w.clinic.branchId);
    expect(before.day).toBe(DAY);
    // The hour after the evening's queue has passed: whoever did not come is absent.
    expect(before.queue).toMatchObject({ toCome: 0, noShow: 1, nextAt: null });
    await moveTo(w, '00:02', NEXT_DAY);
    const after = await home(w.desk, w.clinic.branchId);
    expect(after.day).toBe(NEXT_DAY);
    expect(after.queue).toEqual({
      waiting: 0,
      inRoom: 0,
      toCome: 1,
      done: 0,
      noShow: 0,
      avgWaitMinutes: null,
      nextAt: at(NEXT_DAY, '09:10'),
      working: true,
    });
    expect(after.generatedAt).toBe(w.clock.now().toISOString());
  });

  it('several branches: the day and the zone are the first one’s', async () => {
    await zoned(w.world.app, w.owner, second, 'Asia/Damascus');
    const all = await home(deskAll);
    const first = await home(w.desk, w.clinic.branchId);
    expect([all.day, all.timeZone]).toEqual([first.day, first.timeZone]);
    const zone = (await get(w.world.app, `/queue/today?branchId=${second}`, w.desk.cookie)).json<{
      date: string;
    }>();
    expect((await home(w.desk, second)).day).toBe(zone.date);
  });
});

describe('a branch whose only work today is an extra shift', () => {
  it('is working, until a closure takes it away', async () => {
    const third = await addBranch(w.clinic.clinicId, 'فرع الباب');
    await zoned(w.world.app, w.owner, third);
    const { day } = await home(w.desk, third);
    const working = async () => (await home(w.desk, third)).queue?.working;
    expect(await working()).toBe(false);
    const app = w.world.app;
    const { membershipId } = await w.member('doctor');
    await addException(app, w.owner, extraShift(third, membershipId, day, '20:00', '21:00'));
    expect(await working()).toBe(true);
    await addException(app, w.owner, closure(third, day));
    expect(await working()).toBe(false);
  });
});
