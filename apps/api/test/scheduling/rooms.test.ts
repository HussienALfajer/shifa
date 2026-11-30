// A-04 criteria 2, 20, 23 (slice A-04-02; contract rows of `A04Rooms`): the owner keeps each
// branch's rooms, chairs and devices. A name is unique in its branch after Arabic folding (409
// `name_taken` with the name that holds it), the same name may serve two branches; a new room
// comes last and the whole order is put at once (409 `order_changed` when the set moved); rooms
// are archived and restored, never deleted; every write sends `expectedUpdatedAt` (409 `stale`
// with who saved). One audit row per change, ids and keys only.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  addBranchViaApi,
  createRoom,
  createType,
  errorOf,
  get,
  listRooms,
  openBranchLimit,
  patch,
  post,
  put,
  schedulingAudit,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let second: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_21, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  second = (await addBranchViaApi(world.app, owner, 'فرع الشهباء')).id;
});

afterAll(async () => {
  await world.app.app.close();
});

describe('add and list', () => {
  it('adds rooms of each kind, last in their branch, and lists them by order', async () => {
    const a = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: '  غرفة الفحص  ',
      kind: 'room',
    });
    const b = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'كرسي 1',
      kind: 'chair',
    });
    const c = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'جهاز الأشعة',
      kind: 'device',
    });
    expect(a).toMatchObject({ name: 'غرفة الفحص', kind: 'room', archivedAt: null });
    expect([a.order, b.order, c.order]).toEqual([0, 1, 2]);
    const list = await listRooms(world.app, owner, clinic.branchId);
    expect(list.items.map((r) => r.id)).toEqual([a.id, b.id, c.id]);
    expect(list.items.map((r) => r.kind)).toEqual(['room', 'chair', 'device']);
    expect(list.countsByBranch).toEqual(
      expect.arrayContaining([{ branchId: clinic.branchId, active: 3, archived: 0 }]),
    );
  });

  it('a name is unique in its branch after folding; another branch may reuse it', async () => {
    await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة الإجراءات' });
    const res = await post(
      world.app,
      '/scheduling/rooms',
      { branchId: clinic.branchId, name: 'غرفه  الاجراءات', kind: 'room' },
      owner,
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'name_taken', existingName: 'غرفة الإجراءات' });
    const there = await createRoom(world.app, owner, { branchId: second, name: 'غرفة الإجراءات' });
    expect(there.branchId).toBe(second);
    expect(there.order).toBe(0);
  });

  it('a branch of another clinic, or unknown, is not found; an archived branch takes none', async () => {
    const other = await world.clinic();
    const theirs = await post(
      world.app,
      '/scheduling/rooms',
      { branchId: other.branchId, name: 'غرفة', kind: 'room' },
      owner,
    );
    expect(theirs.statusCode).toBe(404);
    const list = await get(world.app, `/scheduling/rooms?branchId=${other.branchId}`, owner);
    expect(list.statusCode).toBe(404);
    const gone = await addBranchViaApi(world.app, owner, 'فرع مؤرشف');
    expect((await post(world.app, `/branches/${gone.id}/archive`, {}, owner)).statusCode).toBe(200);
    const archived = await post(
      world.app,
      '/scheduling/rooms',
      { branchId: gone.id, name: 'غرفة', kind: 'room' },
      owner,
    );
    expect(archived.statusCode).toBe(409);
    expect(errorOf(archived).code).toBe('branch_archived');
  });
});

describe('rename and order', () => {
  it('renames and changes the kind with expectedUpdatedAt; a stale edit is 409', async () => {
    const room = await createRoom(world.app, owner, { branchId: second, name: 'غرفة 7' });
    const res = await patch(
      world.app,
      `/scheduling/rooms/${room.id}`,
      { name: 'غرفة سبعة', kind: 'device', expectedUpdatedAt: room.updatedAt },
      owner,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({ id: room.id, name: 'غرفة سبعة', kind: 'device' });
    const stale = await patch(
      world.app,
      `/scheduling/rooms/${room.id}`,
      { name: 'غرفة ثمانية', expectedUpdatedAt: room.updatedAt },
      owner,
    );
    expect(stale.statusCode).toBe(409);
    expect(errorOf(stale)).toMatchObject({
      code: 'stale',
      stale: { updatedByName: 'مالك تجريبي' },
    });
  });

  it('a rename onto another room’s folded name is 409 name_taken; its own name is kept', async () => {
    const a = await createRoom(world.app, owner, { branchId: second, name: 'كرسي أ' });
    const b = await createRoom(world.app, owner, { branchId: second, name: 'كرسي ب' });
    const taken = await patch(
      world.app,
      `/scheduling/rooms/${b.id}`,
      { name: 'كرسى ا', expectedUpdatedAt: b.updatedAt },
      owner,
    );
    expect(taken.statusCode).toBe(409);
    expect(errorOf(taken)).toMatchObject({ code: 'name_taken', existingName: 'كرسي أ' });
    const same = await patch(
      world.app,
      `/scheduling/rooms/${a.id}`,
      { name: 'كرسي  أ', expectedUpdatedAt: a.updatedAt },
      owner,
    );
    expect(same.statusCode).toBe(200);
  });

  it('puts the whole order of a branch’s active rooms', async () => {
    const branch = (await addBranchViaApi(world.app, owner, 'فرع الترتيب')).id;
    const r1 = await createRoom(world.app, owner, { branchId: branch, name: 'أولى' });
    const r2 = await createRoom(world.app, owner, { branchId: branch, name: 'ثانية' });
    const r3 = await createRoom(world.app, owner, { branchId: branch, name: 'ثالثة' });
    const res = await put(
      world.app,
      '/scheduling/rooms/order',
      { branchId: branch, ids: [r3.id, r1.id, r2.id] },
      owner,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<{ items: { id: string; order: number }[] }>().items).toEqual([
      expect.objectContaining({ id: r3.id, order: 0 }),
      expect.objectContaining({ id: r1.id, order: 1 }),
      expect.objectContaining({ id: r2.id, order: 2 }),
    ]);
    const missing = await put(
      world.app,
      '/scheduling/rooms/order',
      { branchId: branch, ids: [r3.id, r1.id] },
      owner,
    );
    expect(missing.statusCode).toBe(409);
    expect(errorOf(missing).code).toBe('order_changed');
    const twice = await put(
      world.app,
      '/scheduling/rooms/order',
      { branchId: branch, ids: [r3.id, r1.id, r1.id] },
      owner,
    );
    expect(errorOf(twice).code).toBe('order_changed');
  });
});

describe('archive and restore', () => {
  it('archives (hidden from the active list), restores last; never deleted', async () => {
    const branch = (await addBranchViaApi(world.app, owner, 'فرع الأرشفة')).id;
    const a = await createRoom(world.app, owner, { branchId: branch, name: 'غرفة أ' });
    const b = await createRoom(world.app, owner, { branchId: branch, name: 'غرفة ب' });
    const archived = await post(
      world.app,
      `/scheduling/rooms/${a.id}/archive`,
      { expectedUpdatedAt: a.updatedAt },
      owner,
    );
    expect(archived.statusCode, archived.body).toBe(200);
    const after = archived.json<{ archivedAt: string | null; updatedAt: string }>();
    expect(after.archivedAt).not.toBeNull();
    expect((await listRooms(world.app, owner, branch)).items.map((r) => r.id)).toEqual([b.id]);
    const all = await listRooms(world.app, owner, branch, true);
    expect(all.items.map((r) => r.id)).toEqual([b.id, a.id]);
    expect(all.countsByBranch).toEqual(
      expect.arrayContaining([{ branchId: branch, active: 1, archived: 1 }]),
    );
    const again = await post(
      world.app,
      `/scheduling/rooms/${a.id}/archive`,
      { expectedUpdatedAt: after.updatedAt },
      owner,
    );
    expect(errorOf(again).code).toBe('already_archived');
    const restored = await post(
      world.app,
      `/scheduling/rooms/${a.id}/restore`,
      { expectedUpdatedAt: after.updatedAt },
      owner,
    );
    expect(restored.statusCode, restored.body).toBe(200);
    expect(restored.json()).toMatchObject({ archivedAt: null, order: 1 });
    const notArchived = await post(
      world.app,
      `/scheduling/rooms/${b.id}/restore`,
      { expectedUpdatedAt: b.updatedAt },
      owner,
    );
    expect(errorOf(notArchived).code).toBe('not_archived');
  });

  it('a restore whose name an active room took meanwhile is 409 name_taken', async () => {
    const branch = (await addBranchViaApi(world.app, owner, 'فرع الأسماء')).id;
    const a = await createRoom(world.app, owner, { branchId: branch, name: 'غرفة الضماد' });
    const archived = (
      await post(
        world.app,
        `/scheduling/rooms/${a.id}/archive`,
        { expectedUpdatedAt: a.updatedAt },
        owner,
      )
    ).json<{ updatedAt: string }>();
    await createRoom(world.app, owner, { branchId: branch, name: 'غرفه الضماد' });
    const res = await post(
      world.app,
      `/scheduling/rooms/${a.id}/restore`,
      { expectedUpdatedAt: archived.updatedAt },
      owner,
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'name_taken', existingName: 'غرفه الضماد' });
  });

  it('there is no delete route', async () => {
    const room = await createRoom(world.app, owner, { branchId: second, name: 'غرفة باقية' });
    const res = await world.app.app.inject({
      method: 'DELETE',
      url: `/scheduling/rooms/${room.id}`,
      headers: { cookie: owner },
    });
    expect([404, 405]).toContain(res.statusCode);
  });
});

describe('required-by types', () => {
  it('lists the active types that use each room', async () => {
    const room = await createRoom(world.app, owner, { branchId: second, name: 'غرفة القلب' });
    const type = await createType(world.app, owner, { name: 'تخطيط قلب', roomIds: [room.id] });
    const list = await listRooms(world.app, owner, second);
    expect(list.items.find((r) => r.id === room.id)?.typeNames).toEqual(['تخطيط قلب']);
    await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/archive`,
      { expectedUpdatedAt: type.updatedAt },
      owner,
    );
    const after = await listRooms(world.app, owner, second);
    expect(after.items.find((r) => r.id === room.id)?.typeNames).toEqual([]);
  });
});

describe('audit (criterion 20)', () => {
  it('one row per change with ids and keys only, never a name', async () => {
    const branch = (await addBranchViaApi(world.app, owner, 'فرع التدقيق')).id;
    const before = (await schedulingAudit(clinic.clinicId)).length;
    const room = await createRoom(world.app, owner, { branchId: branch, name: 'غرفة سرية' });
    const edited = (
      await patch(
        world.app,
        `/scheduling/rooms/${room.id}`,
        { name: 'غرفة سرية ثانية', expectedUpdatedAt: room.updatedAt },
        owner,
      )
    ).json<{ updatedAt: string }>();
    const archived = (
      await post(
        world.app,
        `/scheduling/rooms/${room.id}/archive`,
        { expectedUpdatedAt: edited.updatedAt },
        owner,
      )
    ).json<{ updatedAt: string }>();
    await post(
      world.app,
      `/scheduling/rooms/${room.id}/restore`,
      { expectedUpdatedAt: archived.updatedAt },
      owner,
    );
    await put(world.app, '/scheduling/rooms/order', { branchId: branch, ids: [room.id] }, owner);
    const rows = (await schedulingAudit(clinic.clinicId)).slice(before);
    expect(rows.map((r) => r.event).sort()).toEqual(
      [
        'scheduling.room.archived',
        'scheduling.room.created',
        'scheduling.room.edited',
        'scheduling.room.restored',
      ].sort(),
    );
    for (const row of rows) {
      expect(row.targetId).toBe(room.id);
      expect(JSON.stringify(row.data)).not.toContain('سرية');
    }
    expect(rows.find((r) => r.event === 'scheduling.room.edited')?.data).toMatchObject({
      changed: ['name'],
    });
    expect(rows.find((r) => r.event === 'scheduling.room.created')?.data).toMatchObject({
      branchId: branch,
      kind: 'room',
    });
  });
});
