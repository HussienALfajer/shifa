// A-04 criterion 7 for exceptions (slice A-04-03 part 2): the owner and the receptionist add,
// edit and remove every doctor's leave and extra shifts and the branch closures
// (`schedules.manage`); a doctor only their own leave and extra shifts (`schedules.manage_own`:
// another doctor's answers 404, a closure 403) and reads the branch's closures; the assistant
// none. A branch-scoped role acts in its branches only (403 `branch_not_held`). The resolved
// shifts follow the same reach.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  addException,
  closure,
  extraShift,
  getShifts,
  leave,
  listExceptions,
  postException,
  removeException,
} from './exception-support.ts';
import { today } from './schedule-support.ts';
import { addBranchViaApi, errorOf, get, openBranchLimit, post } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let branchA: string;
let branchB: string;
let drSamer: { cookie: string; membershipId: string };
let drHala: { cookie: string; membershipId: string };
const day = (n: number) => addDays(today(clock), n);

beforeAll(async () => {
  world = await teamWorld(clock, 2027_01_06, { clinicType: 'multi_branch' });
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

describe('a doctor', () => {
  it('adds and removes their own leave and extra shifts, never another doctor’s', async () => {
    const own = await addException(
      world.app,
      drSamer.cookie,
      leave(branchA, drSamer.membershipId, day(3)),
    );
    const extra = await postException(
      world.app,
      drSamer.cookie,
      extraShift(branchA, drSamer.membershipId, day(4), '17:00', '19:00'),
    );
    expect(extra.statusCode, extra.body).toBe(201);
    const other = await postException(
      world.app,
      drSamer.cookie,
      leave(branchA, drHala.membershipId, day(3)),
    );
    expect(other.statusCode).toBe(404);
    const hala = await addException(world.app, owner, leave(branchA, drHala.membershipId, day(5)));
    const removeOther = await removeException(world.app, drSamer.cookie, hala.id, hala.updatedAt);
    expect(removeOther.statusCode).toBe(404);
    const removeOwn = await removeException(world.app, drSamer.cookie, own.id, own.updatedAt);
    expect(removeOwn.statusCode, removeOwn.body).toBe(200);
  });

  it('may not add or remove a closure, but reads the branch’s closures with their own items', async () => {
    const refused = await postException(world.app, drSamer.cookie, closure(branchA, day(6)));
    expect(refused.statusCode).toBe(403);
    const c = await addException(world.app, owner, closure(branchA, day(7)));
    const remove = await removeException(world.app, drSamer.cookie, c.id, c.updatedAt);
    expect(remove.statusCode).toBe(403);
    const list = await listExceptions(world.app, drSamer.cookie, `branchId=${branchA}`);
    const kinds = new Set(list.items.map((i) => i.memberId ?? 'closure'));
    expect(kinds.has(drHala.membershipId)).toBe(false);
    expect(kinds.has('closure')).toBe(true);
    expect(kinds.has(drSamer.membershipId)).toBe(true);
  });

  it('reads their own resolved shifts, not another doctor’s', async () => {
    const q = { branchId: branchA, from: day(1), to: day(7) };
    const own = await getShifts(world.app, drSamer.cookie, {
      ...q,
      doctorId: drSamer.membershipId,
    });
    expect(own.statusCode, own.body).toBe(200);
    const other = await getShifts(world.app, drSamer.cookie, {
      ...q,
      doctorId: drHala.membershipId,
    });
    expect(other.statusCode).toBe(404);
  });
});

describe('reception and the other roles', () => {
  it('a receptionist sets every doctor’s exceptions and the closures', async () => {
    const reception = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
    const l = await postException(
      world.app,
      reception.cookie,
      leave(branchB, drHala.membershipId, day(10)),
    );
    expect(l.statusCode, l.body).toBe(201);
    const c = await postException(world.app, reception.cookie, closure(branchB, day(11)));
    expect(c.statusCode, c.body).toBe(201);
    const shifts = await getShifts(world.app, reception.cookie, {
      branchId: branchB,
      doctorId: drHala.membershipId,
      from: day(1),
      to: day(7),
    });
    expect(shifts.statusCode).toBe(200);
  });

  it('the assistant and the accountant set none', async () => {
    for (const role of ['assistant', 'accountant'] as const) {
      const member = await activeMember(world, clinic, [{ role, branchId: null }]);
      const res = await postException(world.app, member.cookie, closure(branchA, day(12)));
      expect(res.statusCode, role).toBe(403);
      const list = await get(
        world.app,
        `/scheduling/exceptions?branchId=${branchA}`,
        member.cookie,
      );
      expect(list.statusCode, role).toBe(403);
    }
  });

  it('a receptionist of branch A acts in A only', async () => {
    const scoped = await activeMember(world, clinic, [{ role: 'receptionist', branchId: branchA }]);
    const switched = await post(
      world.app,
      '/me/switch',
      { tenantId: clinic.clinicId, branchId: branchA },
      scoped.cookie,
    );
    expect(switched.statusCode).toBe(200);
    const inA = await postException(world.app, scoped.cookie, closure(branchA, day(13)));
    expect(inA.statusCode, inA.body).toBe(201);
    const inB = await postException(world.app, scoped.cookie, closure(branchB, day(13)));
    expect(inB.statusCode).toBe(403);
    expect(errorOf(inB).code).toBe('branch_not_held');
    const list = await get(world.app, `/scheduling/exceptions?branchId=${branchB}`, scoped.cookie);
    expect(errorOf(list).code).toBe('branch_not_held');
  });
});
