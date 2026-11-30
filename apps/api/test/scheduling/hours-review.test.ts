// A-04-03 review findings (2026-11-30). B1: replacing or cancelling the scheduled change moves
// the current week's end, so every remaining week is checked again across branches. M1: a leave
// holds in every branch, so a manager of only some of the doctor's branches may not set or change
// it (403 `branch_not_held`). L3: a change of the step or the cap is in the audit row.
// Non-blocking: `hasSchedule` ignores a replaced week; a week meets the doctor's extra shifts in
// other branches; an exception never starts in the past; a temporary week replaced after it
// started keeps its past days.
import { schedule, scheduleShift, scheduleWeek } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { testClock } from '../identity/support.ts';
import {
  activeMember,
  type Clinic,
  type RoleScope,
  type TeamWorld,
  teamWorld,
} from '../team/support.ts';
import {
  addException,
  extraShift,
  leave,
  postException,
  removeException,
} from './exception-support.ts';
import { del, putWeek, readWeek, scheduleAudit, setWeek, slot, today } from './schedule-support.ts';
import { addBranchViaApi, errorOf, get, openBranchLimit, post } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let branchA: string;
let branchB: string;
const day = (n: number) => addDays(today(clock), n);
const su = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  world = await teamWorld(clock, 2027_01_10, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  branchA = (await addBranchViaApi(world.app, owner, 'فرع أ')).id;
  branchB = (await addBranchViaApi(world.app, owner, 'فرع ب')).id;
});

afterAll(async () => {
  await world.app.app.close();
});

async function doctor(roles: RoleScope[] = [{ role: 'doctor', branchId: null }]) {
  return activeMember(world, clinic, roles);
}

async function scheduleIdOf(memberId: string, branchId: string): Promise<string> {
  const [row] = await su()
    .select({ id: schedule.id })
    .from(schedule)
    .where(
      and(
        eq(schedule.memberId, memberId),
        eq(schedule.branchId, branchId),
        isNull(schedule.archivedAt),
      ),
    );
  return row?.id ?? '';
}

describe('B1: the weeks a change keeps are checked again', () => {
  /** A: a week every day 09–13 and a change from day 10 without shifts; B: 09–13 from day 10. */
  async function setUp() {
    const { membershipId: id } = await doctor();
    const everyDay = [0, 1, 2, 3, 4, 5, 6].map((d) => slot(d, '09:00', '13:00'));
    await setWeek(world.app, owner, id, { branchId: branchA, shifts: everyDay });
    const a = await setWeek(world.app, owner, id, {
      branchId: branchA,
      shifts: [],
      effectiveFrom: day(10),
      expectedUpdatedAt: (await readWeek(world.app, owner, id, branchA)).updatedAt,
    });
    await setWeek(world.app, owner, id, {
      branchId: branchB,
      shifts: everyDay,
      effectiveFrom: day(10),
    });
    return { id, stamp: a.updatedAt ?? '' };
  }

  it('replacing the scheduled change with a later one', async () => {
    const { id, stamp } = await setUp();
    const res = await putWeek(world.app, owner, id, {
      branchId: branchA,
      shifts: [],
      effectiveFrom: day(20),
      expectedUpdatedAt: stamp,
    });
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('shift_overlap');
  });

  it('cancelling the scheduled change', async () => {
    const { id, stamp } = await setUp();
    const res = await del(
      world.app,
      `/scheduling/schedules/${id}/pending?branchId=${branchA}&expectedUpdatedAt=${stamp}`,
      owner,
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('shift_overlap');
  });
});

describe('M1: a leave is set by a manager of all of the doctor’s branches', () => {
  it('a receptionist of branch A only cannot set or remove a clinic-wide doctor’s leave', async () => {
    const scoped = await activeMember(world, clinic, [{ role: 'receptionist', branchId: branchA }]);
    const switched = await post(
      world.app,
      '/me/switch',
      { tenantId: clinic.clinicId, branchId: branchA },
      scoped.cookie,
    );
    expect(switched.statusCode).toBe(200);
    const wide = await doctor();
    const refused = await postException(
      world.app,
      scoped.cookie,
      leave(branchA, wide.membershipId, day(3)),
    );
    expect(refused.statusCode).toBe(403);
    expect(errorOf(refused).code).toBe('branch_not_held');
    const set = await addException(world.app, owner, leave(branchA, wide.membershipId, day(4)));
    const remove = await removeException(world.app, scoped.cookie, set.id, set.updatedAt);
    expect(errorOf(remove).code).toBe('branch_not_held');
    const local = await doctor([{ role: 'doctor', branchId: branchA }]);
    const ok = await postException(
      world.app,
      scoped.cookie,
      leave(branchA, local.membershipId, day(3)),
    );
    expect(ok.statusCode, ok.body).toBe(201);
  });
});

describe('L3: the step and the cap in the audit', () => {
  it('a doctor raising their own cap leaves it in the audit row', async () => {
    const own = await doctor();
    const first = await setWeek(world.app, owner, own.membershipId, {
      branchId: branchA,
      shifts: [slot(1, '09:00', '12:00')],
      overbookLimit: 0,
    });
    await setWeek(world.app, own.cookie, own.membershipId, {
      branchId: branchA,
      shifts: [slot(1, '09:00', '12:00')],
      overbookLimit: 10,
      expectedUpdatedAt: first.updatedAt,
    });
    const rows = (await scheduleAudit(clinic.clinicId)).filter(
      (r) => (r.data as { memberId?: string }).memberId === own.membershipId,
    );
    expect(rows.map((r) => (r.data as { overbookLimit?: number }).overbookLimit)).toEqual([0, 10]);
  });
});

describe('non-blocking findings', () => {
  it('hasSchedule ignores a week replaced by an empty one', async () => {
    const { membershipId: id } = await doctor();
    await setWeek(world.app, owner, id, { branchId: branchA, shifts: [] });
    const scheduleId = await scheduleIdOf(id, branchA);
    const [old] = await su()
      .insert(scheduleWeek)
      .values({
        tenantId: clinic.clinicId,
        scheduleId,
        effectiveFrom: day(-5),
        createdBy: fixtureId('old week'),
      })
      .returning();
    await su()
      .insert(scheduleShift)
      .values({
        tenantId: clinic.clinicId,
        weekId: old?.id ?? '',
        weekday: 0,
        startMinute: 540,
        endMinute: 600,
        mode: 'slot',
      });
    const res = await get(world.app, `/scheduling/doctors?branchId=${branchA}`, owner);
    const row = res
      .json<{ doctors: { memberId: string; hasSchedule: boolean }[] }>()
      .doctors.find((d) => d.memberId === id);
    expect(row?.hasSchedule).toBe(false);
  });

  it('a week meets the doctor’s extra shift in another branch', async () => {
    const { membershipId: id } = await doctor();
    const date = day(9);
    const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7;
    await addException(world.app, owner, extraShift(branchB, id, date, '12:00', '14:00'));
    const res = await putWeek(world.app, owner, id, {
      branchId: branchA,
      shifts: [slot(weekday, '12:00', '16:00')],
    });
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('shift_overlap');
  });

  it('an exception never starts in the past', async () => {
    const { membershipId: id } = await doctor();
    const res = await postException(world.app, owner, leave(branchA, id, day(-1), { to: day(1) }));
    expect(res.statusCode).toBe(400);
    expect(errorOf(res).details?.[0]).toMatchObject({
      path: 'body.from',
      reason: 'effective_date',
    });
  });

  it('a temporary week replaced after it started keeps its past days', async () => {
    const { membershipId: id } = await doctor();
    const usual = await setWeek(world.app, owner, id, {
      branchId: branchA,
      shifts: [slot(0, '09:00', '12:00')],
    });
    const scheduleId = await scheduleIdOf(id, branchA);
    await su()
      .insert(scheduleWeek)
      .values({
        tenantId: clinic.clinicId,
        scheduleId,
        effectiveFrom: day(-3),
        effectiveUntil: day(5),
        createdBy: fixtureId('ramadan'),
      });
    const next = await setWeek(world.app, owner, id, {
      branchId: branchA,
      shifts: [slot(0, '20:00', '23:00')],
      effectiveFrom: day(1),
      effectiveUntil: day(10),
      expectedUpdatedAt: usual.updatedAt,
    });
    expect(next.temporary).toMatchObject({ effectiveFrom: day(1), effectiveUntil: day(10) });
    const weeks = await su()
      .select({ from: scheduleWeek.effectiveFrom, until: scheduleWeek.effectiveUntil })
      .from(scheduleWeek)
      .where(eq(scheduleWeek.scheduleId, scheduleId));
    expect(weeks).toEqual(expect.arrayContaining([{ from: day(-3), until: day(-1) }]));
  });
});
