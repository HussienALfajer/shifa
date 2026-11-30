// A-04-02 review findings (2026-11-30). A member's roles that do not grant booking widen nothing:
// an accountant clinic-wide who is a receptionist in one branch reads that branch's rooms only,
// learns no other branch's id or counts, and a branch id outside their roles answers 403 before
// any lookup. A deactivated doctor, or one whose doctor role is in an archived branch, is refused
// for a type. Archive and restore check `expectedUpdatedAt` (409 `stale`). A real reorder is
// audited with the count moved. A name whose folded key outgrows 60 characters is a 400, and a
// current IANA alias (`Europe/Kyiv`) is accepted.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  addBranchViaApi,
  createRoom,
  createType,
  errorOf,
  get,
  openBranchLimit,
  patch,
  post,
  put,
  type RoomListBody,
  schedulingAudit,
  typeBody,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let branchA: string;
let branchB: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_25, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  branchA = (await addBranchViaApi(world.app, owner, 'فرع أ')).id;
  branchB = (await addBranchViaApi(world.app, owner, 'فرع ب')).id;
  await createRoom(world.app, owner, { branchId: branchA, name: 'غرفة أ' });
  await createRoom(world.app, owner, { branchId: branchB, name: 'غرفة ب' });
});

afterAll(async () => {
  await world.app.app.close();
});

/** The member switches to `branchId` (their receptionist role acts there). */
async function workIn(cookie: string, branchId: string): Promise<void> {
  const res = await post(world.app, '/me/switch', { tenantId: clinic.clinicId, branchId }, cookie);
  expect(res.statusCode, res.body).toBe(200);
}

describe('branch holding counts only roles that grant booking', () => {
  it('an accountant clinic-wide and receptionist in A reads A only', async () => {
    const mixed = (
      await activeMember(world, clinic, [
        { role: 'accountant', branchId: null },
        { role: 'receptionist', branchId: branchA },
      ])
    ).cookie;
    await workIn(mixed, branchA);
    const own = await get(world.app, `/scheduling/rooms?branchId=${branchA}`, mixed);
    expect(own.statusCode, own.body).toBe(200);
    expect(own.json<RoomListBody>().countsByBranch.map((c) => c.branchId)).toEqual([branchA]);
    const other = await get(world.app, `/scheduling/rooms?branchId=${branchB}`, mixed);
    expect(other.statusCode).toBe(403);
    expect(errorOf(other).code).toBe('branch_not_held');
    // An unknown id answers as a branch not held: no lookup tells branch ids apart.
    const unknown = await get(
      world.app,
      `/scheduling/rooms?branchId=${crypto.randomUUID()}`,
      mixed,
    );
    expect(errorOf(unknown).code).toBe('branch_not_held');
  });

  it('a receptionist in A and accountant in B reads A only', async () => {
    const mixed = (
      await activeMember(world, clinic, [
        { role: 'receptionist', branchId: branchA },
        { role: 'accountant', branchId: branchB },
      ])
    ).cookie;
    await workIn(mixed, branchA);
    expect(errorOf(await get(world.app, `/scheduling/rooms?branchId=${branchB}`, mixed)).code).toBe(
      'branch_not_held',
    );
  });
});

describe('doctors of a type must be active doctors', () => {
  it('refuses a deactivated doctor', async () => {
    const doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    expect(
      (await post(world.app, `/team/members/${doctor.membershipId}/deactivate`, {}, owner))
        .statusCode,
    ).toBe(200);
    const res = await post(
      world.app,
      '/scheduling/appointment-types',
      typeBody({ doctorIds: [doctor.membershipId] }),
      owner,
    );
    expect(res.statusCode).toBe(400);
    expect(errorOf(res).details).toEqual([
      expect.objectContaining({ path: 'body.doctorIds', code: 'invalid_value' }),
    ]);
  });

  it('refuses a doctor whose only doctor role is in an archived branch', async () => {
    const closing = (await addBranchViaApi(world.app, owner, 'فرع يغلق')).id;
    const doctor = await activeMember(world, clinic, [
      { role: 'doctor', branchId: closing },
      { role: 'receptionist', branchId: branchA },
    ]);
    expect((await post(world.app, `/branches/${closing}/archive`, {}, owner)).statusCode).toBe(200);
    const res = await post(
      world.app,
      '/scheduling/appointment-types',
      typeBody({ doctorIds: [doctor.membershipId] }),
      owner,
    );
    expect(res.statusCode).toBe(400);
  });
});

describe('archive and restore check expectedUpdatedAt', () => {
  it('rooms', async () => {
    const room = await createRoom(world.app, owner, { branchId: branchA, name: 'غرفة التزامن' });
    const edited = await patch(
      world.app,
      `/scheduling/rooms/${room.id}`,
      { kind: 'chair', expectedUpdatedAt: room.updatedAt },
      owner,
    );
    const stale = await post(
      world.app,
      `/scheduling/rooms/${room.id}/archive`,
      { expectedUpdatedAt: room.updatedAt },
      owner,
    );
    expect(errorOf(stale).code).toBe('stale');
    const archived = await post(
      world.app,
      `/scheduling/rooms/${room.id}/archive`,
      { expectedUpdatedAt: edited.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    expect(archived.statusCode).toBe(200);
    expect(
      errorOf(
        await post(
          world.app,
          `/scheduling/rooms/${room.id}/restore`,
          { expectedUpdatedAt: room.updatedAt },
          owner,
        ),
      ).code,
    ).toBe('stale');
  });

  it('types', async () => {
    const type = await createType(world.app, owner);
    const edited = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      { colour: 'rose', expectedUpdatedAt: type.updatedAt },
      owner,
    );
    expect(
      errorOf(
        await post(
          world.app,
          `/scheduling/appointment-types/${type.id}/archive`,
          { expectedUpdatedAt: type.updatedAt },
          owner,
        ),
      ).code,
    ).toBe('stale');
    const archived = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/archive`,
      { expectedUpdatedAt: edited.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    expect(archived.statusCode).toBe(200);
    expect(
      errorOf(
        await post(
          world.app,
          `/scheduling/appointment-types/${type.id}/restore`,
          { expectedUpdatedAt: type.updatedAt },
          owner,
        ),
      ).code,
    ).toBe('stale');
  });
});

describe('the rest', () => {
  it('a reorder that moves rooms writes scheduling.rooms.ordered with the count', async () => {
    const branch = (await addBranchViaApi(world.app, owner, 'فرع الترتيب')).id;
    const a = await createRoom(world.app, owner, { branchId: branch, name: 'أولى' });
    const b = await createRoom(world.app, owner, { branchId: branch, name: 'ثانية' });
    const before = (await schedulingAudit(clinic.clinicId)).length;
    const res = await put(
      world.app,
      '/scheduling/rooms/order',
      { branchId: branch, ids: [b.id, a.id] },
      owner,
    );
    expect(res.statusCode).toBe(200);
    const rows = (await schedulingAudit(clinic.clinicId)).slice(before);
    expect(rows).toEqual([
      expect.objectContaining({
        event: 'scheduling.rooms.ordered',
        targetId: branch,
        data: { moved: 2 },
      }),
    ]);
  });

  it('a name whose folded form outgrows 60 characters is 400 on body.name', async () => {
    const res = await post(
      world.app,
      '/scheduling/rooms',
      { branchId: branchA, name: '\u{FB2C}'.repeat(60), kind: 'room' },
      owner,
    );
    expect(res.statusCode).toBe(400);
    expect(errorOf(res).details).toEqual([
      expect.objectContaining({ path: 'body.name', code: 'invalid_value' }),
    ]);
  });

  it('a current IANA alias is accepted; a change of case is not', async () => {
    const ok = await patch(world.app, `/branches/${branchB}`, { timeZone: 'Europe/Kyiv' }, owner);
    expect(ok.statusCode, ok.body).toBe(200);
    expect(ok.json<{ timeZone: string }>().timeZone).toBe('Europe/Kyiv');
    const cased = await patch(
      world.app,
      `/branches/${branchB}`,
      { timeZone: 'asia/damascus' },
      owner,
    );
    expect(cased.statusCode).toBe(400);
  });
});
