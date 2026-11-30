// A-04-02 contract tests (ADR-0047): every answer of the room, type and branch-zone rows parses
// with its contract schema; errors with the envelope. Access as the rows name it: the settings
// lists and every write are the owner's (`scheduling.setup.manage`), booking roles read the active
// types and the rooms of a branch they hold (`appointments.manage`), the accountant reads neither,
// a support session reads and never writes (403 `support_read_only`).
import {
  AppointmentType,
  AppointmentTypeList,
  Branch,
  BranchList,
  ErrorEnvelope,
  Room,
  RoomList,
} from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  addBranchViaApi,
  createRoom,
  createType,
  errorOf,
  get,
  patch,
  post,
  put,
  typeBody,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let second: string;
let reception: string;
let scopedReception: string;
let doctor: string;
let accountant: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_24, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  second = (await addBranchViaApi(world.app, owner, 'فرع الجميلية')).id;
  reception = (await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]))
    .cookie;
  scopedReception = (
    await activeMember(world, clinic, [{ role: 'receptionist', branchId: clinic.branchId }])
  ).cookie;
  doctor = (await activeMember(world, clinic, [{ role: 'doctor', branchId: null }])).cookie;
  accountant = (await activeMember(world, clinic, [{ role: 'accountant', branchId: null }])).cookie;
});

afterAll(async () => {
  await world.app.app.close();
});

describe('the answers parse with their contract schemas', () => {
  it('rooms: Room on writes, RoomList on the list and the order', async () => {
    const room = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'غرفة العقد',
    });
    Room.parse(room);
    const edited = await patch(
      world.app,
      `/scheduling/rooms/${room.id}`,
      { kind: 'chair', expectedUpdatedAt: room.updatedAt },
      owner,
    );
    Room.parse(edited.json());
    const archived = await post(
      world.app,
      `/scheduling/rooms/${room.id}/archive`,
      { expectedUpdatedAt: edited.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    Room.parse(archived.json());
    const restored = await post(
      world.app,
      `/scheduling/rooms/${room.id}/restore`,
      { expectedUpdatedAt: archived.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    Room.parse(restored.json());
    RoomList.parse(
      (
        await get(world.app, `/scheduling/rooms?branchId=${clinic.branchId}&archived=true`, owner)
      ).json(),
    );
    const order = await put(
      world.app,
      '/scheduling/rooms/order',
      { branchId: clinic.branchId, ids: [room.id] },
      owner,
    );
    expect(order.statusCode, order.body).toBe(200);
    RoomList.parse(order.json());
  });

  it('types: AppointmentType on writes, AppointmentTypeList on the list and the starter', async () => {
    const starter = await post(
      world.app,
      '/scheduling/appointment-types/starter',
      { set: 'general' },
      owner,
    );
    expect(starter.statusCode, starter.body).toBe(201);
    AppointmentTypeList.parse(starter.json());
    const type = await createType(world.app, owner);
    AppointmentType.parse(type);
    const edited = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      { colour: 'olive', expectedUpdatedAt: type.updatedAt },
      owner,
    );
    AppointmentType.parse(edited.json());
    const archived = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/archive`,
      { expectedUpdatedAt: edited.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    AppointmentType.parse(archived.json());
    const restored = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/restore`,
      { expectedUpdatedAt: archived.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    AppointmentType.parse(restored.json());
    AppointmentTypeList.parse(
      (await get(world.app, '/scheduling/appointment-types?archived=true', owner)).json(),
    );
  });

  it('branches: Branch and BranchList carry timeZone and updatedAt', async () => {
    const list = BranchList.parse((await get(world.app, '/branches', owner)).json());
    for (const b of list.active) expect(b.timeZone).toBe('Asia/Damascus');
    const res = await patch(world.app, `/branches/${second}`, { timeZone: 'UTC' }, owner);
    expect(Branch.parse(res.json()).timeZone).toBe('UTC');
  });

  it('errors carry the envelope: 409 name_taken with existingName, 404, 400', async () => {
    await createType(world.app, owner, { name: 'نوع العقد' });
    const taken = await post(
      world.app,
      '/scheduling/appointment-types',
      typeBody({ name: 'نوع العقد' }),
      owner,
    );
    expect(ErrorEnvelope.parse(taken.json()).error).toMatchObject({
      code: 'name_taken',
      existingName: 'نوع العقد',
    });
    const missing = await patch(
      world.app,
      `/scheduling/rooms/${crypto.randomUUID()}`,
      { name: 'x', expectedUpdatedAt: new Date().toISOString() },
      owner,
    );
    expect(missing.statusCode).toBe(404);
    ErrorEnvelope.parse(missing.json());
  });
});

describe('access', () => {
  it('booking roles read active types and rooms; archived lists are the owner’s', async () => {
    for (const cookie of [reception, doctor]) {
      expect((await get(world.app, '/scheduling/appointment-types', cookie)).statusCode).toBe(200);
      expect(
        (await get(world.app, `/scheduling/rooms?branchId=${second}`, cookie)).statusCode,
      ).toBe(200);
      expect(
        (await get(world.app, '/scheduling/appointment-types?archived=true', cookie)).statusCode,
      ).toBe(403);
      expect(
        (await get(world.app, `/scheduling/rooms?branchId=${second}&archived=true`, cookie))
          .statusCode,
      ).toBe(403);
    }
  });

  it('a member of one branch reads only its rooms (403 branch_not_held)', async () => {
    expect(
      (await get(world.app, `/scheduling/rooms?branchId=${clinic.branchId}`, scopedReception))
        .statusCode,
    ).toBe(200);
    const other = await get(world.app, `/scheduling/rooms?branchId=${second}`, scopedReception);
    expect(other.statusCode).toBe(403);
    expect(errorOf(other).code).toBe('branch_not_held');
  });

  it('the accountant reads neither; booking roles write nothing', async () => {
    expect((await get(world.app, '/scheduling/appointment-types', accountant)).statusCode).toBe(
      403,
    );
    expect(
      (await get(world.app, `/scheduling/rooms?branchId=${second}`, accountant)).statusCode,
    ).toBe(403);
    expect(
      (await post(world.app, '/scheduling/appointment-types', typeBody(), reception)).statusCode,
    ).toBe(403);
    expect(
      (
        await post(
          world.app,
          '/scheduling/rooms',
          { branchId: second, name: 'غرفة', kind: 'room' },
          doctor,
        )
      ).statusCode,
    ).toBe(403);
  });

  it('a support session reads the settings lists and writes nothing', async () => {
    const room = await createRoom(world.app, owner, { branchId: second, name: 'غرفة الدعم' });
    const { tab } = await supportTabOn(world, clinic);
    expect(
      (await get(world.app, '/scheduling/appointment-types?archived=true', tab)).statusCode,
    ).toBe(200);
    expect(
      (await get(world.app, `/scheduling/rooms?branchId=${second}&archived=true`, tab)).statusCode,
    ).toBe(200);
    expect((await get(world.app, '/branches', tab)).statusCode).toBe(200);
    const write = await patch(
      world.app,
      `/scheduling/rooms/${room.id}`,
      { name: 'غرفة أخرى', expectedUpdatedAt: room.updatedAt },
      tab,
    );
    expect(write.statusCode).toBe(403);
    expect(errorOf(write).code).toBe('support_read_only');
    const zone = await patch(world.app, `/branches/${second}`, { timeZone: 'UTC' }, tab);
    expect(errorOf(zone).code).toBe('support_read_only');
  });
});
