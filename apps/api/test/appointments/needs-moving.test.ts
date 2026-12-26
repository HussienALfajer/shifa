// A-04 criteria 2, 5, 16, 24, 36 and the screen contract's «مواعيد تحتاج نقلاً» rows (slice A-04-05
// part 2): every future active appointment that no longer fits is listed with its cause, the
// cause's detail and date, nearest first; nothing is cancelled; an item leaves by itself when its
// cause goes (a leave removed, a room restored). Each save that sends bookings there says how many
// (`movedToNeedsMoving`), a removal how many came back (`returnedFromNeedsMoving`). The counts by
// cause and by doctor are before the filters; `nearest` is a free start of the same doctor and
// type, null when there is none. A doctor sees their own; the accountant nothing (403).
import { type AppointmentStatus, NeedsMoving } from '@shifa/contracts';
import { appointment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { addException, closure, leave, removeException } from '../scheduling/exception-support.ts';
import { createRoom, patch } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { detail } from './lifecycle-support.ts';
import { itemsOf, movingCount, needsMoving, needsMovingOf } from './moving-support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  freeTime,
  openPractitionerLimit,
  post,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let plain: string;
let day: string;
let later: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_24);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock);
  later = ahead(clock, 3);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor() {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId);
  return d;
}

const bookAt = async (doctorId: string, time: string, date = day, type = plain) =>
  booked(world.app, owner, {
    patientId: await chartId(world, clinic),
    branchId: clinic.branchId,
    doctorId,
    typeId: type,
    start: at(date, time),
  });

const list = (doctorId?: string, cause?: string) =>
  needsMoving(world.app, owner, {
    branchId: clinic.branchId,
    ...(doctorId ? { doctorId } : {}),
    ...(cause ? { cause } : {}),
  });

describe('causes', () => {
  it('a leave lists the doctor’s bookings that day; removing it brings them back', async () => {
    const d = await newDoctor();
    const card = await bookAt(d.membershipId, '09:00');
    const other = await bookAt(d.membershipId, '10:00', later);
    const added = await addException(world.app, owner, leave(clinic.branchId, d.membershipId, day));
    expect(added).toMatchObject({ movedToNeedsMoving: 1, affectedCount: 1 });
    const body = await list(d.membershipId);
    expect(NeedsMoving.safeParse(body).success, JSON.stringify(body)).toBe(true);
    expect(body.items.map((i) => [i.id, i.cause, i.causeAt])).toEqual([
      [card.id, 'doctor_leave', added.updatedAt],
    ]);
    expect(body.items[0]?.patient.contactPhone).toMatch(/^\+\d+$/);
    // Nothing is cancelled (OD-152).
    expect((await detail(world.app, owner, card.id)).status).toBe('booked');
    expect((await detail(world.app, owner, other.id)).status).toBe('booked');
    const res = await removeException(world.app, owner, added.id, added.updatedAt);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<{ returnedFromNeedsMoving: number }>().returnedFromNeedsMoving).toBe(1);
    expect((await list(d.membershipId)).items).toEqual([]);
  });

  it('a leave of a running day lists only whoever still has to be seen (walk 2026-12-26)', async () => {
    const d = await newDoctor();
    const now = async (time: string, status: AppointmentStatus) => {
      const card = await bookAt(d.membershipId, time);
      if (status !== 'booked') {
        await superuserDb(workerDatabaseName())
          .update(appointment)
          .set({ status, ...(status === 'confirmed' ? { confirmedChannel: 'phone' } : {}) })
          .where(eq(appointment.id, card.id));
      }
      return card.id;
    };
    const coming = await now('09:00', 'booked');
    const confirmed = await now('10:00', 'confirmed');
    const waiting = await now('11:00', 'waiting');
    await now('09:30', 'in_room');
    await now('10:30', 'done');
    await now('11:30', 'no_show');
    const added = await addException(world.app, owner, leave(clinic.branchId, d.membershipId, day));
    expect(added).toMatchObject({ movedToNeedsMoving: 3, affectedCount: 3 });
    const { items } = await list(d.membershipId);
    expect(items.map((i) => i.id)).toEqual([coming, confirmed, waiting]);
  });

  it('a closure lists every booking of the branch that day with its reason', async () => {
    const d = await newDoctor();
    const card = await bookAt(d.membershipId, '11:00', later);
    const shut = await addException(world.app, owner, closure(clinic.branchId, later));
    const item = itemsOf(await list(), d.membershipId).find((i) => i.id === card.id);
    expect(item).toMatchObject({ cause: 'branch_closure', causeDetail: 'holiday' });
    await removeException(world.app, owner, shut.id, shut.updatedAt);
  });

  it('an archived room lists its bookings; restoring the room brings them back', async () => {
    const d = await newDoctor();
    const room = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'غرفة النقل',
    });
    const withRoom = await typeId(world, owner, { name: 'نوع بغرفة', roomIds: [room.id] });
    const card = await bookAt(d.membershipId, '09:30', day, withRoom);
    const archived = await post(
      world.app,
      `/scheduling/rooms/${room.id}/archive`,
      { expectedUpdatedAt: room.updatedAt },
      owner,
    );
    expect(archived.statusCode, archived.body).toBe(200);
    const roomAfter = archived.json<{ movedToNeedsMoving: number; updatedAt: string }>();
    expect(roomAfter.movedToNeedsMoving).toBe(1);
    expect(itemsOf(await list(), d.membershipId)).toEqual([
      expect.objectContaining({ id: card.id, cause: 'room_archived', causeDetail: 'غرفة النقل' }),
    ]);
    const restored = await post(
      world.app,
      `/scheduling/rooms/${room.id}/restore`,
      { expectedUpdatedAt: roomAfter.updatedAt },
      owner,
    );
    expect(restored.statusCode, restored.body).toBe(200);
    expect(itemsOf(await list(), d.membershipId)).toEqual([]);
  });

  it('a type no longer offered by the doctor lists them; an archived type moves nothing', async () => {
    const a = await newDoctor();
    const b = await newDoctor();
    const created = await post(
      world.app,
      '/scheduling/appointment-types',
      {
        name: 'نوع لطبيبين',
        durationMinutes: 20,
        bufferMinutes: 0,
        colour: 'plum',
        doctorIds: [a.membershipId, b.membershipId],
        roomIds: [],
      },
      owner,
    );
    const type = created.json<{ id: string; updatedAt: string }>();
    const card = await bookAt(b.membershipId, '12:00', day, type.id);
    const edited = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      { doctorIds: [a.membershipId], expectedUpdatedAt: type.updatedAt },
      owner,
    );
    expect(edited.statusCode, edited.body).toBe(200);
    expect(itemsOf(await list(), b.membershipId)).toEqual([
      expect.objectContaining({ id: card.id, cause: 'type_limits' }),
    ]);
    const archived = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/archive`,
      { expectedUpdatedAt: edited.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    expect(archived.statusCode, archived.body).toBe(200);
    expect(itemsOf(await list(), b.membershipId)).toEqual([]);
  });

  it('a doctor removed from the branch lists their bookings, with no nearest time', async () => {
    const d = await newDoctor();
    const card = await bookAt(d.membershipId, '10:30', later);
    const res = await patch(
      world.app,
      `/team/members/${d.membershipId}`,
      { roles: [{ role: 'receptionist', branchId: null }] },
      owner,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect(itemsOf(await list(), d.membershipId)).toEqual([
      expect.objectContaining({ id: card.id, cause: 'doctor_left_branch', nearest: null }),
    ]);
  });
});

describe('the list', () => {
  it('nearest first, filters by cause and doctor, counts before the filters', async () => {
    const a = await newDoctor();
    const b = await newDoctor();
    const laterA = await bookAt(a.membershipId, '09:00', later);
    const dayA = await bookAt(a.membershipId, '12:00');
    const dayB = await bookAt(b.membershipId, '11:00');
    await addException(world.app, owner, leave(clinic.branchId, a.membershipId, day));
    await addException(world.app, owner, leave(clinic.branchId, a.membershipId, later));
    await addException(world.app, owner, leave(clinic.branchId, b.membershipId, day));
    const all = await list();
    const mine = all.items.filter((i) => [laterA.id, dayA.id, dayB.id].includes(i.id));
    expect(mine.map((i) => i.id)).toEqual([dayB.id, dayA.id, laterA.id]);
    const filtered = await list(a.membershipId, 'doctor_leave');
    expect(filtered.items.map((i) => i.id)).toEqual([dayA.id, laterA.id]);
    expect(filtered.counts).toEqual(all.counts);
    expect(all.counts.byDoctor).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ memberId: a.membershipId, count: 2 }),
        expect.objectContaining({ memberId: b.membershipId, count: 1 }),
      ]),
    );
    expect(all.counts.total).toBe(all.items.length);
    expect(await movingCount(world.app, owner, clinic.branchId)).toBe(all.counts.total);
  });

  it('offers the nearest free start of the same doctor and type', async () => {
    const d = await newDoctor();
    await bookAt(d.membershipId, '09:00');
    await addException(world.app, owner, leave(clinic.branchId, d.membershipId, day));
    const [item] = itemsOf(await list(), d.membershipId);
    const free = await freeTime(world.app, owner, {
      branchId: clinic.branchId,
      doctorId: d.membershipId,
      typeId: plain,
      from: ahead(clock, 0),
    });
    expect(item?.nearest?.start).toBe(free.earliest);
  });
});

describe('who sees it', () => {
  it('a doctor sees their own; the accountant nothing', async () => {
    const a = await newDoctor();
    const b = await newDoctor();
    await bookAt(a.membershipId, '10:00', later);
    await bookAt(b.membershipId, '10:00', later);
    await addException(world.app, owner, closure(clinic.branchId, later));
    const own = await needsMoving(world.app, a.cookie, { branchId: clinic.branchId });
    expect(new Set(own.items.map((i) => i.doctor.memberId))).toEqual(new Set([a.membershipId]));
    expect(await movingCount(world.app, a.cookie, clinic.branchId)).toBe(own.items.length);
    const accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
    const res = await needsMovingOf(world.app, accountant.cookie, { branchId: clinic.branchId });
    expect(res.statusCode).toBe(403);
  });
});
