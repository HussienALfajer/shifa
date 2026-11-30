// A-04 criteria 3, 20, 24 (slice A-04-02; contract rows of `A04Types`): the clinic's appointment
// types. Name unique among active types after folding (409 `name_taken` with `existingName`),
// duration 5–240 and buffer 0–60, a palette colour; doctors are all (`null`) or chosen doctor
// members; rooms are active rooms of any branch. A doctor or room the type already holds may stay
// after it is deactivated or archived; a new one must be active (400 on `body.doctorIds` /
// `body.roomIds`). Archived and restored, never deleted; listed by name with the counts; starter
// sets per specialty only for a clinic with no type (409 `types_exist`).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  addBranchViaApi,
  createRoom,
  createType,
  errorOf,
  get,
  listTypes,
  patch,
  post,
  schedulingAudit,
  type TypeBody,
  type TypeListBody,
  typeBody,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let doctorA: string;
let doctorB: string;
let receptionistId: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_22, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  doctorA = (await activeMember(world, clinic, [{ role: 'doctor', branchId: null }])).membershipId;
  doctorB = (await activeMember(world, clinic, [{ role: 'doctor', branchId: clinic.branchId }]))
    .membershipId;
  receptionistId = (await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]))
    .membershipId;
});

afterAll(async () => {
  await world.app.app.close();
});

describe('starter sets (improvement 32)', () => {
  it('adds a specialty’s set to a clinic with no type, then refuses with types_exist', async () => {
    const res = await post(
      world.app,
      '/scheduling/appointment-types/starter',
      { set: 'dental' },
      owner,
    );
    expect(res.statusCode, res.body).toBe(201);
    const body = res.json<TypeListBody>();
    expect(body.items.length).toBeGreaterThanOrEqual(3);
    for (const item of body.items) {
      expect(item.durationMinutes).toBeGreaterThanOrEqual(5);
      expect(item.durationMinutes).toBeLessThanOrEqual(240);
      expect(item.doctorIds).toBeNull();
      expect(item.roomIds).toEqual([]);
    }
    const again = await post(
      world.app,
      '/scheduling/appointment-types/starter',
      { set: 'general' },
      owner,
    );
    expect(again.statusCode).toBe(409);
    expect(errorOf(again).code).toBe('types_exist');
    const rows = await schedulingAudit(clinic.clinicId);
    const created = rows.filter((r) => r.event === 'scheduling.type.created');
    expect(created).toHaveLength(body.items.length);
    expect(created[0]?.data).toMatchObject({ starter: 'dental' });
  });
});

describe('add, edit, list', () => {
  it('adds a type with all doctors and no room; lists active types by name', async () => {
    const created = await createType(world.app, owner, {
      name: '  استشارة جديدة ',
      durationMinutes: 20,
      bufferMinutes: 5,
      colour: 'teal',
    });
    expect(created).toMatchObject({
      name: 'استشارة جديدة',
      durationMinutes: 20,
      bufferMinutes: 5,
      colour: 'teal',
      doctorIds: null,
      doctorNames: [],
      roomIds: [],
      roomNames: [],
      archivedAt: null,
    });
    const list = await listTypes(world.app, owner);
    const names = list.items.map((t) => t.name);
    expect(names).toContain('استشارة جديدة');
    expect([...names].sort((a, b) => a.localeCompare(b, 'ar'))).toEqual(names);
    expect(list.counts.active).toBe(list.items.length);
  });

  it('chosen doctors and rooms come back with their names, rooms with their branch', async () => {
    const branch = (await addBranchViaApi(world.app, owner, 'فرع الأنواع')).id;
    const room = await createRoom(world.app, owner, { branchId: branch, name: 'كرسي الأنواع' });
    const created = await createType(world.app, owner, {
      doctorIds: [doctorA, doctorB],
      roomIds: [room.id],
    });
    expect([...(created.doctorIds ?? [])].sort()).toEqual([doctorA, doctorB].sort());
    expect(created.doctorNames).toHaveLength(2);
    expect(created.roomIds).toEqual([room.id]);
    expect(created.roomNames).toEqual(['كرسي الأنواع']);
    expect(created.roomBranchIds).toEqual([branch]);
  });

  it('a folded duplicate of an active type is 409 name_taken with the name that holds it', async () => {
    await createType(world.app, owner, { name: 'مراجعة دورية' });
    const res = await post(
      world.app,
      '/scheduling/appointment-types',
      typeBody({ name: 'مُراجعة  دوريه' }),
      owner,
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'name_taken', existingName: 'مراجعة دورية' });
  });

  it('refuses ranges and an unknown colour (400)', async () => {
    for (const bad of [
      { durationMinutes: 4 },
      { durationMinutes: 241 },
      { bufferMinutes: 61 },
      { colour: 'crimson' },
    ]) {
      const res = await post(world.app, '/scheduling/appointment-types', typeBody(bad), owner);
      expect(res.statusCode, JSON.stringify(bad)).toBe(400);
      expect(errorOf(res).code).toBe('validation_failed');
    }
  });

  it('doctors must be doctor members of the clinic (400 on body.doctorIds)', async () => {
    const other = await world.clinic();
    const foreignDoctor = (await activeMember(world, other, [{ role: 'doctor', branchId: null }]))
      .membershipId;
    for (const id of [receptionistId, foreignDoctor, crypto.randomUUID()]) {
      const res = await post(
        world.app,
        '/scheduling/appointment-types',
        typeBody({ doctorIds: [id] }),
        owner,
      );
      expect(res.statusCode).toBe(400);
      expect(errorOf(res).details).toEqual([
        expect.objectContaining({ path: 'body.doctorIds', code: 'invalid_value' }),
      ]);
    }
  });

  it('rooms must be active rooms of the clinic (400 on body.roomIds)', async () => {
    const room = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'غرفة ستؤرشف',
    });
    await post(
      world.app,
      `/scheduling/rooms/${room.id}/archive`,
      { expectedUpdatedAt: room.updatedAt },
      owner,
    );
    for (const id of [room.id, crypto.randomUUID()]) {
      const res = await post(
        world.app,
        '/scheduling/appointment-types',
        typeBody({ roomIds: [id] }),
        owner,
      );
      expect(res.statusCode).toBe(400);
      expect(errorOf(res).details).toEqual([
        expect.objectContaining({ path: 'body.roomIds', code: 'invalid_value' }),
      ]);
    }
  });

  it('edits with expectedUpdatedAt; a stale edit is 409; a room it holds may stay archived', async () => {
    const room = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة ج' });
    const type = await createType(world.app, owner, { roomIds: [room.id] });
    await post(
      world.app,
      `/scheduling/rooms/${room.id}/archive`,
      { expectedUpdatedAt: room.updatedAt },
      owner,
    );
    const res = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      {
        durationMinutes: 45,
        bufferMinutes: 0,
        colour: 'plum',
        roomIds: [room.id],
        expectedUpdatedAt: type.updatedAt,
      },
      owner,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({
      durationMinutes: 45,
      bufferMinutes: 0,
      colour: 'plum',
      roomIds: [room.id],
    });
    const stale = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      { durationMinutes: 30, expectedUpdatedAt: type.updatedAt },
      owner,
    );
    expect(stale.statusCode).toBe(409);
    expect(errorOf(stale)).toMatchObject({
      code: 'stale',
      stale: { updatedByName: 'مالك تجريبي' },
    });
  });

  it('switches from all doctors to chosen ones and back', async () => {
    const type = await createType(world.app, owner);
    const chosen = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      { doctorIds: [doctorA], expectedUpdatedAt: type.updatedAt },
      owner,
    );
    expect(chosen.json<TypeBody>().doctorIds).toEqual([doctorA]);
    const all = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      { doctorIds: null, expectedUpdatedAt: chosen.json<TypeBody>().updatedAt },
      owner,
    );
    expect(all.json<TypeBody>()).toMatchObject({ doctorIds: null, doctorNames: [] });
  });

  it('another clinic’s type is not found', async () => {
    const other = await world.clinic();
    const theirs = await createType(world.app, other.owner.cookie);
    const res = await patch(
      world.app,
      `/scheduling/appointment-types/${theirs.id}`,
      { durationMinutes: 30, expectedUpdatedAt: theirs.updatedAt },
      owner,
    );
    expect(res.statusCode).toBe(404);
    const list = await listTypes(world.app, owner, true);
    expect(list.items.map((t) => t.id)).not.toContain(theirs.id);
  });
});

describe('archive and restore', () => {
  it('archive keeps the row, shown with archived=true; restore; 409s', async () => {
    const type = await createType(world.app, owner, { name: 'إجراء صغير' });
    const archived = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/archive`,
      { expectedUpdatedAt: type.updatedAt },
      owner,
    );
    expect(archived.statusCode, archived.body).toBe(200);
    const after = archived.json<TypeBody>();
    expect(after.archivedAt).not.toBeNull();
    expect((await listTypes(world.app, owner)).items.map((t) => t.id)).not.toContain(type.id);
    const all = await listTypes(world.app, owner, true);
    expect(all.items.map((t) => t.id)).toContain(type.id);
    expect(all.counts.archived).toBeGreaterThanOrEqual(1);
    expect(
      errorOf(
        await post(
          world.app,
          `/scheduling/appointment-types/${type.id}/archive`,
          { expectedUpdatedAt: after.updatedAt },
          owner,
        ),
      ).code,
    ).toBe('already_archived');
    // While archived its name is free; restoring then meets the new holder.
    await createType(world.app, owner, { name: 'اجراء صغير' });
    const blocked = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/restore`,
      { expectedUpdatedAt: after.updatedAt },
      owner,
    );
    expect(blocked.statusCode).toBe(409);
    expect(errorOf(blocked)).toMatchObject({ code: 'name_taken', existingName: 'اجراء صغير' });
    const fresh = await createType(world.app, owner);
    expect(
      errorOf(
        await post(
          world.app,
          `/scheduling/appointment-types/${fresh.id}/restore`,
          { expectedUpdatedAt: fresh.updatedAt },
          owner,
        ),
      ).code,
    ).toBe('not_archived');
    const done = await post(
      world.app,
      `/scheduling/appointment-types/${fresh.id}/archive`,
      { expectedUpdatedAt: fresh.updatedAt },
      owner,
    );
    const restored = await post(
      world.app,
      `/scheduling/appointment-types/${fresh.id}/restore`,
      { expectedUpdatedAt: done.json<TypeBody>().updatedAt },
      owner,
    );
    expect(restored.statusCode).toBe(200);
    expect(restored.json<TypeBody>().archivedAt).toBeNull();
  });

  it('there is no delete route', async () => {
    const type = await createType(world.app, owner);
    const res = await world.app.app.inject({
      method: 'DELETE',
      url: `/scheduling/appointment-types/${type.id}`,
      headers: { cookie: owner },
    });
    expect([404, 405]).toContain(res.statusCode);
    expect((await get(world.app, '/scheduling/appointment-types', owner)).statusCode).toBe(200);
  });
});

describe('audit (criterion 20)', () => {
  it('one row per change, keys only: no type, doctor or room name', async () => {
    const before = (await schedulingAudit(clinic.clinicId)).length;
    const type = await createType(world.app, owner, { name: 'نوع سري للتدقيق' });
    const edited = (
      await patch(
        world.app,
        `/scheduling/appointment-types/${type.id}`,
        { name: 'نوع سري آخر', durationMinutes: 30, expectedUpdatedAt: type.updatedAt },
        owner,
      )
    ).json<TypeBody>();
    const archived = (
      await post(
        world.app,
        `/scheduling/appointment-types/${type.id}/archive`,
        { expectedUpdatedAt: edited.updatedAt },
        owner,
      )
    ).json<TypeBody>();
    await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/restore`,
      { expectedUpdatedAt: archived.updatedAt },
      owner,
    );
    const rows = (await schedulingAudit(clinic.clinicId)).slice(before);
    expect(rows.map((r) => r.event).sort()).toEqual(
      [
        'scheduling.type.archived',
        'scheduling.type.created',
        'scheduling.type.edited',
        'scheduling.type.restored',
      ].sort(),
    );
    for (const row of rows) {
      expect(row.targetId).toBe(type.id);
      expect(JSON.stringify(row.data)).not.toContain('سري');
    }
    expect(rows.find((r) => r.event === 'scheduling.type.edited')?.data).toMatchObject({
      changed: ['name', 'durationMinutes'],
    });
  });
});
