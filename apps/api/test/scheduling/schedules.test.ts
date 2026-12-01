// A-04 criteria 4, 5, 26–29 (slice A-04-03 part 1; contract rows of `A04Hours`): a doctor's week
// per branch. Several shifts a day in slot or queue mode, never overlapping on one day (400
// `overlap_same_day`) nor with the doctor's shifts in another branch on the same weekday (409
// `shift_overlap` naming the branch and its times). Step 5/10/15/20/30 (default 15), capacity
// 1–300, an end up to 24:00. A week takes effect from a chosen date (today by default); a later
// date is the one scheduled change, replaced by the next save and cancellable; a temporary week
// has an end date. Every save after the first sends the stamp it read (409 `stale`).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  del,
  getWeek,
  listDoctors,
  putWeek,
  queue,
  readWeek,
  setWeek,
  slot,
  today,
} from './schedule-support.ts';
import { addBranchViaApi, errorOf, openBranchLimit } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let second: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_31, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  second = (await addBranchViaApi(world.app, owner, 'فرع الشهباء')).id;
});

afterAll(async () => {
  await world.app.app.close();
});

/** A new doctor of every branch. */
async function doctor(): Promise<string> {
  return (await activeMember(world, clinic, [{ role: 'doctor', branchId: null }])).membershipId;
}

describe('the week', () => {
  it('a doctor without a week reads empty defaults', async () => {
    const id = await doctor();
    const week = await readWeek(world.app, owner, id, clinic.branchId);
    expect(week).toMatchObject({
      memberId: id,
      branchId: clinic.branchId,
      timeZone: 'Asia/Damascus',
      stepMinutes: 15,
      overbookLimit: 2,
      current: null,
      pending: null,
      temporary: null,
      otherBranches: [],
      updatedAt: null,
    });
  });

  it('saves several shifts a day in both modes, from today by default', async () => {
    const id = await doctor();
    const shifts = [
      slot(0, '09:00', '13:00'),
      queue(0, '17:00', '21:00', 30),
      slot(2, '09:00', '13:00'),
      queue(2, '17:00', '24:00', 300),
    ];
    const week = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts,
      stepMinutes: 20,
      overbookLimit: 0,
    });
    expect(week.stepMinutes).toBe(20);
    expect(week.overbookLimit).toBe(0);
    expect(week.current).toEqual({ effectiveFrom: today(clock), effectiveUntil: null, shifts });
    expect(week.pending).toBeNull();
    expect(week.updatedAt).not.toBeNull();
    // A-04-05: the save's answer also says how many bookings it moved (none here).
    const { movedToNeedsMoving, ...saved } = week as typeof week & { movedToNeedsMoving: number };
    expect(movedToNeedsMoving).toBe(0);
    expect(await readWeek(world.app, owner, id, clinic.branchId)).toEqual(saved);
  });

  it('refuses each invalid shift with its reason and path', async () => {
    const id = await doctor();
    const reasonOf = async (shifts: unknown[], extra: Record<string, unknown> = {}) => {
      const res = await putWeek(world.app, owner, id, {
        branchId: clinic.branchId,
        shifts: shifts as never,
        ...extra,
      });
      expect(res.statusCode, res.body).toBe(400);
      return errorOf(res).details?.map((d) => [d.path, d.reason]);
    };
    expect(await reasonOf([slot(1, '09:00', '12:00'), slot(1, '11:30', '14:00')])).toContainEqual([
      'body.shifts.1.start',
      'overlap_same_day',
    ]);
    expect(await reasonOf([slot(1, '12:00', '09:00')])).toContainEqual([
      'body.shifts.0.end',
      'end_before_start',
    ]);
    expect(await reasonOf([slot(1, '22:00', '24:30')])).toContainEqual([
      'body.shifts.0.end',
      'after_midnight',
    ]);
    expect(await reasonOf([slot(1, '09:00', '09:10')], { stepMinutes: 15 })).toContainEqual([
      'body.shifts.0.end',
      'shorter_than_step',
    ]);
    expect(await reasonOf([queue(1, '09:00', '12:00', 0)])).toContainEqual([
      'body.shifts.0.capacity',
      'capacity_range',
    ]);
    expect(await reasonOf([queue(1, '09:00', '12:00', 301)])).toContainEqual([
      'body.shifts.0.capacity',
      'capacity_range',
    ]);
    expect(await reasonOf([{ ...queue(1, '09:00', '12:00'), capacity: null }])).toContainEqual([
      'body.shifts.0.capacity',
      'capacity_range',
    ]);
  });

  it('touching shifts are not an overlap; the step and the cap keep their ranges', async () => {
    const id = await doctor();
    const ok = await putWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(3, '09:00', '12:00'), slot(3, '12:00', '14:00')],
    });
    expect(ok.statusCode, ok.body).toBe(200);
    for (const stepMinutes of [5, 10, 15, 20, 30]) {
      const fresh = await doctor();
      const res = await putWeek(world.app, owner, fresh, {
        branchId: clinic.branchId,
        shifts: [slot(3, '09:00', '12:00')],
        stepMinutes,
      });
      expect(res.statusCode, `${String(stepMinutes)}: ${res.body}`).toBe(200);
    }
    for (const bad of [{ stepMinutes: 25 }, { overbookLimit: 11 }, { overbookLimit: -1 }]) {
      const fresh = await doctor();
      const res = await putWeek(world.app, owner, fresh, {
        branchId: clinic.branchId,
        shifts: [slot(3, '09:00', '12:00')],
        ...bad,
      });
      expect(res.statusCode, JSON.stringify(bad)).toBe(400);
    }
  });
});

describe('effective dates, the scheduled change and the temporary week', () => {
  it('a week from a later date is pending; today’s week stays current', async () => {
    const id = await doctor();
    const first = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00')],
    });
    const later = addDays(today(clock), 10);
    const second = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(1, '10:00', '14:00')],
      effectiveFrom: later,
      expectedUpdatedAt: first.updatedAt,
    });
    expect(second.current?.shifts).toEqual([slot(0, '09:00', '13:00')]);
    expect(second.pending).toEqual({
      effectiveFrom: later,
      effectiveUntil: null,
      shifts: [slot(1, '10:00', '14:00')],
    });
    // One scheduled change: another later save replaces it.
    const other = addDays(today(clock), 20);
    const third = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(2, '10:00', '14:00')],
      effectiveFrom: other,
      expectedUpdatedAt: second.updatedAt,
    });
    expect(third.pending?.effectiveFrom).toBe(other);
    expect(third.current?.shifts).toEqual([slot(0, '09:00', '13:00')]);
    const listed = (await listDoctors(world.app, owner, clinic.branchId)).doctors.find(
      (d) => d.memberId === id,
    );
    expect(listed).toMatchObject({ status: 'scheduled', days: 1, pendingFrom: other });
    expect(listed?.weeklyMinutes).toBe(240);
  });

  it('a second save on the same date replaces the week', async () => {
    const id = await doctor();
    const first = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00')],
    });
    const again = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(4, '08:00', '10:00')],
      expectedUpdatedAt: first.updatedAt,
    });
    expect(again.current?.shifts).toEqual([slot(4, '08:00', '10:00')]);
  });

  it('cancels the scheduled change; a past date or an end before the start is refused', async () => {
    const id = await doctor();
    const first = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00')],
      effectiveFrom: addDays(today(clock), 3),
    });
    expect(first.current).toBeNull();
    const stale = await del(
      world.app,
      `/scheduling/schedules/${id}/pending?branchId=${clinic.branchId}&expectedUpdatedAt=2020-01-01T00:00:00.000Z`,
      owner,
    );
    expect(stale.statusCode).toBe(409);
    expect(errorOf(stale).code).toBe('stale');
    const res = await del(
      world.app,
      `/scheduling/schedules/${id}/pending?branchId=${clinic.branchId}&expectedUpdatedAt=${first.updatedAt ?? ''}`,
      owner,
    );
    expect(res.statusCode, res.body).toBe(204);
    const after = await readWeek(world.app, owner, id, clinic.branchId);
    expect(after.pending).toBeNull();
    const none = await del(
      world.app,
      `/scheduling/schedules/${id}/pending?branchId=${clinic.branchId}&expectedUpdatedAt=${after.updatedAt ?? ''}`,
      owner,
    );
    expect(none.statusCode).toBe(404);
    for (const dates of [
      { effectiveFrom: addDays(today(clock), -1) },
      { effectiveFrom: addDays(today(clock), 5), effectiveUntil: addDays(today(clock), 4) },
    ]) {
      const bad = await putWeek(world.app, owner, id, {
        branchId: clinic.branchId,
        shifts: [slot(0, '09:00', '13:00')],
        expectedUpdatedAt: after.updatedAt,
        ...dates,
      });
      expect(bad.statusCode, bad.body).toBe(400);
      expect(errorOf(bad).details?.[0]?.reason).toBe('effective_date');
    }
  });

  it('a temporary week has an end date and leaves the usual week in place', async () => {
    const id = await doctor();
    const usual = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00')],
    });
    const from = addDays(today(clock), 7);
    const until = addDays(today(clock), 36);
    const ramadan = await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '20:00', '23:00')],
      effectiveFrom: from,
      effectiveUntil: until,
      expectedUpdatedAt: usual.updatedAt,
    });
    expect(ramadan.current?.shifts).toEqual([slot(0, '09:00', '13:00')]);
    expect(ramadan.pending).toBeNull();
    expect(ramadan.temporary).toEqual({
      effectiveFrom: from,
      effectiveUntil: until,
      shifts: [slot(0, '20:00', '23:00')],
    });
  });

  it('answers 409 stale with who saved after the stamp the screen read', async () => {
    const id = await doctor();
    await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00')],
    });
    const res = await putWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '12:00')],
      expectedUpdatedAt: null,
    });
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('stale');
    expect(errorOf(res).stale?.updatedByName).toEqual(expect.any(String));
  });
});

describe('across branches', () => {
  it('refuses an overlap with the doctor’s shift in another branch on the same weekday', async () => {
    const id = await doctor();
    await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(1, '09:00', '13:00')],
    });
    const res = await putWeek(world.app, owner, id, {
      branchId: second,
      shifts: [slot(1, '12:00', '16:00')],
    });
    expect(res.statusCode).toBe(409);
    const error = res.json<{ error: Record<string, unknown> }>().error;
    expect(error).toMatchObject({
      code: 'shift_overlap',
      shiftOverlap: {
        weekday: 1,
        start: '12:00',
        end: '16:00',
        otherBranchId: clinic.branchId,
        otherBranchName: expect.any(String) as unknown,
        otherStart: '09:00',
        otherEnd: '13:00',
      },
    });
    // Another weekday, or hours that only touch the other shift, are fine.
    const ok = await putWeek(world.app, owner, id, {
      branchId: second,
      shifts: [slot(2, '09:00', '13:00'), slot(1, '13:00', '16:00')],
    });
    expect(ok.statusCode, ok.body).toBe(200);
    const week = await readWeek(world.app, owner, id, second);
    expect(week.otherBranches).toEqual([
      {
        branchId: clinic.branchId,
        branchName: expect.any(String) as unknown,
        shifts: [{ weekday: 1, start: '09:00', end: '13:00' }],
      },
    ]);
  });

  it('a temporary week elsewhere is checked only within its dates', async () => {
    const id = await doctor();
    await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(5, '09:00', '13:00')],
      effectiveFrom: addDays(today(clock), 5),
      effectiveUntil: addDays(today(clock), 9),
    });
    const after = await putWeek(world.app, owner, id, {
      branchId: second,
      shifts: [slot(5, '10:00', '12:00')],
      effectiveFrom: addDays(today(clock), 10),
    });
    expect(after.statusCode, after.body).toBe(200);
    const fresh = await doctor();
    await setWeek(world.app, owner, fresh, {
      branchId: clinic.branchId,
      shifts: [slot(5, '09:00', '13:00')],
      effectiveFrom: addDays(today(clock), 5),
      // Seven days hold every weekday, whatever today is.
      effectiveUntil: addDays(today(clock), 11),
    });
    const during = await putWeek(world.app, owner, fresh, {
      branchId: second,
      shifts: [slot(5, '10:00', '12:00')],
    });
    expect(during.statusCode).toBe(409);
  });
});

describe('the branch’s doctors', () => {
  it('lists each doctor of the branch as set or unset, with days and hours', async () => {
    const set = await doctor();
    const unset = await doctor();
    await setWeek(world.app, owner, set, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00'), slot(1, '09:00', '11:30')],
    });
    const list = await listDoctors(world.app, owner, clinic.branchId);
    expect(list.timeZone).toBe('Asia/Damascus');
    expect(list.doctors.find((d) => d.memberId === set)).toMatchObject({
      status: 'set',
      days: 2,
      weeklyMinutes: 390,
      pendingFrom: null,
    });
    expect(list.doctors.find((d) => d.memberId === unset)).toMatchObject({
      status: 'unset',
      days: 0,
      weeklyMinutes: 0,
    });
  });

  it('answers 404 for a member who is not a doctor of the branch', async () => {
    const res = await getWeek(world.app, owner, clinic.ownerMembershipId, clinic.branchId);
    expect(res.statusCode).toBe(404);
    const save = await putWeek(world.app, owner, clinic.ownerMembershipId, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00')],
    });
    expect(save.statusCode).toBe(404);
  });
});
