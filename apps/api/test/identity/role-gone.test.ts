// A member whose role in the session's branch was taken, or whose branch was archived, and who still works
// in another (A-13 audit): the session has no clinic until they choose where to work, instead of a refusal
// of every page, with the idle limit of people between clinics (OD-77). A role of the whole clinic changes nothing.
import { roleAssignment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  activeMember,
  addBranch,
  type Clinic,
  get,
  post,
  type TeamWorld,
  teamWorld,
} from '../team/support.ts';
import { testClock } from './support.ts';

let world: TeamWorld;
let clinic: Clinic;
let second: string;

beforeAll(async () => {
  world = await teamWorld(testClock(), 2026_12_27, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  second = await addBranch(clinic.clinicId);
}, 120_000);
afterAll(async () => {
  await world.app.app.close();
});

interface Where {
  tenantId: string | null;
  branchId: string | null;
  roles: unknown[];
  idleMinutes: number;
}
const whereIs = async (cookie: string): Promise<Where> => {
  const res = await get(world.app, '/auth/session', cookie);
  expect(res.statusCode, res.body).toBe(200);
  return res.json<Where>();
};
const goTo = async (cookie: string, branchId: string | null) => {
  const body = branchId === null ? {} : { branchId };
  return post(world.app, '/me/switch', { tenantId: clinic.clinicId, ...body }, cookie);
};
const inBoth = async () => {
  const m = await activeMember(world, clinic, [
    { role: 'receptionist', branchId: clinic.branchId },
    { role: 'receptionist', branchId: second },
  ]);
  expect((await goTo(m.cookie, clinic.branchId)).statusCode).toBe(200);
  return m;
};

describe('the role in the session’s branch is taken', () => {
  it('leaves no clinic, and the other branch can be chosen', async () => {
    const m = await inBoth();
    expect(await whereIs(m.cookie)).toMatchObject({
      tenantId: clinic.clinicId,
      branchId: clinic.branchId,
    });
    await superuserDb(workerDatabaseName())
      .delete(roleAssignment)
      .where(
        and(
          eq(roleAssignment.membershipId, m.membershipId),
          eq(roleAssignment.branchId, clinic.branchId),
        ),
      );
    expect(await whereIs(m.cookie)).toMatchObject({
      tenantId: null,
      branchId: null,
      roles: [],
      idleMinutes: 15,
    });
    expect((await get(world.app, '/home', m.cookie)).statusCode).toBe(403);
    expect((await goTo(m.cookie, clinic.branchId)).statusCode).toBe(403);
    expect((await goTo(m.cookie, second)).statusCode).toBe(200);
    expect(await whereIs(m.cookie)).toMatchObject({ branchId: second });
    expect((await get(world.app, '/home', m.cookie)).statusCode).toBe(200);
  });
});

describe('the session’s branch is archived', () => {
  it('leaves no clinic to who works in the other alone, and «كل الفروع» to a role of the clinic', async () => {
    const m = await inBoth();
    const wide = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
    for (const { cookie } of [m, wide]) await goTo(cookie, second);
    const res = await post(world.app, `/branches/${second}/archive`, {}, clinic.owner.cookie);
    expect(res.statusCode, res.body).toBe(200);
    expect(await whereIs(m.cookie)).toMatchObject({ tenantId: null, branchId: null });
    expect(await whereIs(wide.cookie)).toMatchObject({
      tenantId: clinic.clinicId,
      branchId: null,
    });
    expect((await goTo(m.cookie, clinic.branchId)).statusCode).toBe(200);
  });
});
