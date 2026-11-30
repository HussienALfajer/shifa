// A-04 criteria 7, 20 and the edge case of a doctor who leaves a branch (slice A-04-03 part 1).
// The owner and the receptionist set every doctor's week (`schedules.manage`); a doctor sets only
// their own (`schedules.manage_own`; another doctor's id answers 404); the assistant and the
// accountant set none. A branch-scoped role acts in its branches only (403 `branch_not_held`). A
// doctor removed from a branch, or deactivated, has that schedule archived: it is no longer read
// and a later save starts empty. One `schedule.changed` row per save, ids and dates only.
// `GET /scheduling/doctors` lists the branch's doctors for booking (a doctor: only themself).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  getWeek,
  listDoctors,
  putWeek,
  readWeek,
  scheduleAudit,
  setWeek,
  slot,
  today,
} from './schedule-support.ts';
import { addBranchViaApi, errorOf, get, openBranchLimit, patch, post } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let branchA: string;
let branchB: string;
let drSamer: { cookie: string; membershipId: string };
let drHala: { cookie: string; membershipId: string };

beforeAll(async () => {
  world = await teamWorld(clock, 2027_01_02, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  branchA = (await addBranchViaApi(world.app, owner, 'فرع أ')).id;
  branchB = (await addBranchViaApi(world.app, owner, 'فرع ب')).id;
  drSamer = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  drHala = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
});

afterAll(async () => {
  await world.app.app.close();
});

/** The member switches to `branchId` (their branch role acts there). */
async function workIn(cookie: string, branchId: string): Promise<void> {
  const res = await post(world.app, '/me/switch', { tenantId: clinic.clinicId, branchId }, cookie);
  expect(res.statusCode, res.body).toBe(200);
}

const week = { shifts: [slot(0, '09:00', '13:00')] };

describe('who sets a week', () => {
  it('a doctor reads and saves their own week, never another doctor’s', async () => {
    const own = await putWeek(world.app, drSamer.cookie, drSamer.membershipId, {
      branchId: branchA,
      ...week,
    });
    expect(own.statusCode, own.body).toBe(200);
    expect(
      (await getWeek(world.app, drSamer.cookie, drSamer.membershipId, branchA)).statusCode,
    ).toBe(200);
    const other = await putWeek(world.app, drSamer.cookie, drHala.membershipId, {
      branchId: branchA,
      ...week,
    });
    expect(other.statusCode).toBe(404);
    expect(
      (await getWeek(world.app, drSamer.cookie, drHala.membershipId, branchA)).statusCode,
    ).toBe(404);
    // The branch's list is for those who set every doctor's hours.
    expect(
      (await get(world.app, `/scheduling/schedules?branchId=${branchA}`, drSamer.cookie))
        .statusCode,
    ).toBe(403);
  });

  it('a receptionist sets every doctor’s week; the assistant and the accountant none', async () => {
    const reception = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
    const res = await putWeek(world.app, reception.cookie, drHala.membershipId, {
      branchId: branchB,
      ...week,
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(
      (await listDoctors(world.app, reception.cookie, branchB)).doctors.length,
    ).toBeGreaterThan(0);
    for (const role of ['assistant', 'accountant'] as const) {
      const member = await activeMember(world, clinic, [{ role, branchId: null }]);
      const read = await getWeek(world.app, member.cookie, drHala.membershipId, branchB);
      expect(read.statusCode, role).toBe(403);
      const save = await putWeek(world.app, member.cookie, drHala.membershipId, {
        branchId: branchB,
        ...week,
      });
      expect(save.statusCode, role).toBe(403);
    }
  });

  it('a receptionist of branch A acts in A only', async () => {
    const scoped = await activeMember(world, clinic, [{ role: 'receptionist', branchId: branchA }]);
    await workIn(scoped.cookie, branchA);
    const inA = await readWeek(world.app, scoped.cookie, drHala.membershipId, branchA);
    expect(inA.branchId).toBe(branchA);
    const inB = await getWeek(world.app, scoped.cookie, drHala.membershipId, branchB);
    expect(inB.statusCode).toBe(403);
    expect(errorOf(inB).code).toBe('branch_not_held');
    const list = await get(world.app, `/scheduling/schedules?branchId=${branchB}`, scoped.cookie);
    expect(errorOf(list).code).toBe('branch_not_held');
  });

  it('a doctor of branch A only is not a doctor of branch B', async () => {
    const scoped = await activeMember(world, clinic, [{ role: 'doctor', branchId: branchA }]);
    await workIn(scoped.cookie, branchA);
    const inA = await putWeek(world.app, scoped.cookie, scoped.membershipId, {
      branchId: branchA,
      shifts: [slot(3, '09:00', '13:00')],
    });
    expect(inA.statusCode, inA.body).toBe(200);
    const inB = await putWeek(world.app, owner, scoped.membershipId, {
      branchId: branchB,
      shifts: [slot(3, '15:00', '18:00')],
    });
    expect(inB.statusCode).toBe(404);
  });
});

describe('a doctor who leaves a branch', () => {
  it('removed from a branch, or deactivated, the schedule is archived', async () => {
    const leaving = await activeMember(world, clinic, [
      { role: 'doctor', branchId: branchA },
      { role: 'doctor', branchId: branchB },
    ]);
    await setWeek(world.app, owner, leaving.membershipId, { branchId: branchA, ...week });
    await setWeek(world.app, owner, leaving.membershipId, {
      branchId: branchB,
      shifts: [slot(1, '09:00', '13:00')],
    });
    const roles = await patch(
      world.app,
      `/team/members/${leaving.membershipId}`,
      { roles: [{ role: 'doctor', branchId: branchA }] },
      owner,
    );
    expect(roles.statusCode, roles.body).toBe(200);
    expect((await getWeek(world.app, owner, leaving.membershipId, branchB)).statusCode).toBe(404);
    const back = await patch(
      world.app,
      `/team/members/${leaving.membershipId}`,
      {
        roles: [
          { role: 'doctor', branchId: branchA },
          { role: 'doctor', branchId: branchB },
        ],
      },
      owner,
    );
    expect(back.statusCode, back.body).toBe(200);
    const restarted = await readWeek(world.app, owner, leaving.membershipId, branchB);
    expect(restarted).toMatchObject({ current: null, updatedAt: null });
    // Branch A kept its week while the member stayed a doctor there.
    expect(
      (await readWeek(world.app, owner, leaving.membershipId, branchA)).current?.shifts,
    ).toEqual(week.shifts);
    const off = await post(
      world.app,
      `/team/members/${leaving.membershipId}/deactivate`,
      {},
      owner,
    );
    expect(off.statusCode, off.body).toBe(200);
    const listed = (await listDoctors(world.app, owner, branchA)).doctors.map((d) => d.memberId);
    expect(listed).not.toContain(leaving.membershipId);
    const audit = (await scheduleAudit(clinic.clinicId)).filter(
      (r) => r.event === 'schedule.archived',
    );
    expect(audit.map((r) => r.data)).toEqual(
      expect.arrayContaining([
        { memberId: leaving.membershipId, branchId: branchB },
        { memberId: leaving.membershipId, branchId: branchA },
      ]),
    );
  });
});

describe('audit', () => {
  it('one `schedule.changed` row per save: ids and dates, never times or names', async () => {
    const saved = await setWeek(world.app, owner, drHala.membershipId, {
      branchId: branchA,
      shifts: [slot(4, '16:00', '19:00')],
    });
    const rows = (await scheduleAudit(clinic.clinicId)).filter(
      (r) => r.event === 'schedule.changed',
    );
    const last = rows.at(-1);
    expect(last?.data).toEqual({
      memberId: drHala.membershipId,
      branchId: branchA,
      effectiveFrom: today(clock),
      effectiveUntil: null,
    });
    expect(JSON.stringify(rows)).not.toContain('16:00');
    expect(saved.updatedAt).not.toBeNull();
  });
});

describe('the branch’s doctors for booking', () => {
  it('reception sees every doctor of the branch with hasSchedule; a doctor only themself', async () => {
    const reception = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
    const res = await get(world.app, `/scheduling/doctors?branchId=${branchA}`, reception.cookie);
    expect(res.statusCode, res.body).toBe(200);
    const doctors = res.json<{
      doctors: { memberId: string; name: string; hasSchedule: boolean }[];
    }>().doctors;
    expect(doctors.find((d) => d.memberId === drSamer.membershipId)?.hasSchedule).toBe(true);
    const own = await get(world.app, `/scheduling/doctors?branchId=${branchA}`, drSamer.cookie);
    expect(own.statusCode, own.body).toBe(200);
    expect(own.json<{ doctors: { memberId: string }[] }>().doctors.map((d) => d.memberId)).toEqual([
      drSamer.membershipId,
    ]);
    const accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
    const refused = await get(
      world.app,
      `/scheduling/doctors?branchId=${branchA}`,
      accountant.cookie,
    );
    expect(refused.statusCode).toBe(403);
  });
});
