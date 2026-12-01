// A-04 criteria 2, 5, 22–24, 29, 30 and the screen contract's settings rows owned by A-04-05 (slice
// A-04-05 part 2): every preview equals what the save that follows does, and stores nothing (no
// row, no audit); the counts that read appointments on the settings answers: a type's use, a
// room's today and future bookings, an exception's affected bookings.
import { auditEvent, scheduleException } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { addException, leave } from '../scheduling/exception-support.ts';
import { putWeek, slot } from '../scheduling/schedule-support.ts';
import { createRoom, get, patch } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  EVERY_DAY,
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

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_25);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor() {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId);
  return d;
}

const bookAt = async (doctorId: string, time: string, type = plain) =>
  booked(world.app, owner, {
    patientId: await chartId(world, clinic),
    branchId: clinic.branchId,
    doctorId,
    typeId: type,
    start: at(day, time),
  });

const db = () => superuserDb(workerDatabaseName());
const auditCount = async () =>
  (await db().select().from(auditEvent).where(eq(auditEvent.tenantId, clinic.clinicId))).length;

describe('previews equal the save and store nothing', () => {
  it('a week save', async () => {
    const d = await newDoctor();
    await bookAt(d.membershipId, '09:00');
    await bookAt(d.membershipId, '12:00');
    const week = await get(
      world.app,
      `/scheduling/schedules/${d.membershipId}?branchId=${clinic.branchId}`,
      owner,
    );
    const body = {
      branchId: clinic.branchId,
      stepMinutes: 15,
      overbookLimit: 2,
      effectiveUntil: null,
      expectedUpdatedAt: week.json<{ updatedAt: string }>().updatedAt,
      shifts: EVERY_DAY.map((w) => slot(w, '09:00', '11:00')),
    };
    const audits = await auditCount();
    const preview = await post(
      world.app,
      `/scheduling/schedules/${d.membershipId}/preview`,
      body,
      owner,
    );
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.json()).toEqual({ affectedCount: 1, firstDates: [day] });
    expect(await auditCount()).toBe(audits);
    const saved = await putWeek(world.app, owner, d.membershipId, body);
    expect(saved.statusCode, saved.body).toBe(200);
    expect(saved.json<{ movedToNeedsMoving: number }>().movedToNeedsMoving).toBe(1);
  });

  it('a leave', async () => {
    const d = await newDoctor();
    await bookAt(d.membershipId, '09:00');
    await bookAt(d.membershipId, '10:00');
    const body = leave(clinic.branchId, d.membershipId, day);
    const rows = async () =>
      (
        await db()
          .select()
          .from(scheduleException)
          .where(eq(scheduleException.memberId, d.membershipId))
      ).length;
    const preview = await post(world.app, '/scheduling/exceptions/preview', body, owner);
    expect(preview.statusCode, preview.body).toBe(200);
    const shape = preview.json<{
      affectedCount: number;
      inactive: boolean;
      items: { start: string; number: number | null; patient: { displayName: string } }[];
    }>();
    expect([shape.affectedCount, shape.inactive, shape.items.length]).toEqual([2, false, 2]);
    expect(shape.items.map((i) => i.start)).toEqual([at(day, '09:00'), at(day, '10:00')]);
    expect(await rows()).toBe(0);
    const added = await addException(world.app, owner, body);
    expect(added).toMatchObject({ movedToNeedsMoving: 2 });
  });

  it('an edit of a leave (A-04-08 review B2): only what the edit adds, the item not counted twice', async () => {
    const d = await newDoctor();
    const next = ahead(clock, 3);
    await bookAt(d.membershipId, '09:00');
    await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId: d.membershipId,
      typeId: plain,
      start: at(next, '10:00'),
    });
    const item = await addException(world.app, owner, leave(clinic.branchId, d.membershipId, day));
    expect(item).toMatchObject({ movedToNeedsMoving: 1 });
    // The edit's fields: the dates and details (the kind, doctor and branch stay).
    const { from, to, startTime, endTime, mode, stepMinutes, capacity, reasonKey, reasonText } =
      leave(clinic.branchId, d.membershipId, day, { to: next });
    const fields = { from, to, startTime, endTime, mode, stepMinutes, capacity, reasonKey };
    const body = { ...fields, reasonText, expectedUpdatedAt: item.updatedAt };
    const audits = await auditCount();
    const preview = await post(world.app, `/scheduling/exceptions/${item.id}/preview`, body, owner);
    expect(preview.statusCode, preview.body).toBe(200);
    const shape = preview.json<{ affectedCount: number; items: { start: string }[] }>();
    expect([shape.affectedCount, shape.items.map((i) => i.start)]).toEqual([
      1,
      [at(next, '10:00')],
    ]);
    expect(await auditCount()).toBe(audits);
    const saved = await patch(world.app, `/scheduling/exceptions/${item.id}`, body, owner);
    expect(saved.statusCode, saved.body).toBe(200);
    expect(saved.json<{ movedToNeedsMoving: number }>().movedToNeedsMoving).toBe(1);
    // A stale stamp is refused as the edit would be.
    const stale = await post(world.app, `/scheduling/exceptions/${item.id}/preview`, body, owner);
    expect(stale.statusCode).toBe(409);
  });

  it('a type’s doctors and rooms', async () => {
    const a = await newDoctor();
    const b = await newDoctor();
    const room = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'كرسي ب' });
    const type = await post(
      world.app,
      '/scheduling/appointment-types',
      {
        name: 'نوع المعاينة',
        durationMinutes: 20,
        bufferMinutes: 0,
        colour: 'olive',
        doctorIds: [a.membershipId, b.membershipId],
        roomIds: [room.id],
      },
      owner,
    );
    const id = type.json<{ id: string }>().id;
    await bookAt(b.membershipId, '11:00', id);
    const preview = await post(
      world.app,
      `/scheduling/appointment-types/${id}/preview`,
      { doctorIds: [a.membershipId], roomIds: [room.id] },
      owner,
    );
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.json()).toMatchObject({
      affectedCount: 1,
      byDoctor: [{ memberId: b.membershipId, count: 1 }],
      byRoom: [],
    });
    const rooms = await post(
      world.app,
      `/scheduling/appointment-types/${id}/preview`,
      { doctorIds: null, roomIds: [] },
      owner,
    );
    expect(rooms.json()).toMatchObject({ affectedCount: 0 });
  });

  it('a room’s archive and a branch’s zone', async () => {
    const d = await newDoctor();
    const room = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة ج' });
    const withRoom = await typeId(world, owner, { name: 'نوع بغرفة ج', roomIds: [room.id] });
    await bookAt(d.membershipId, '09:00', withRoom);
    const preview = await get(world.app, `/scheduling/rooms/${room.id}/archive-preview`, owner);
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.json()).toEqual({ futureCount: 1, typeNames: ['نوع بغرفة ج'] });
    const berlin = await post(
      world.app,
      `/branches/${clinic.branchId}/time-zone-preview`,
      { timeZone: 'Europe/Berlin' },
      owner,
    );
    expect(berlin.statusCode, berlin.body).toBe(200);
    const shown = berlin.json<{
      offsetDiffers: boolean;
      futureCount: number;
      outsideHoursCount: number;
    }>();
    expect(shown.offsetDiffers).toBe(true);
    expect(shown.futureCount).toBeGreaterThanOrEqual(1);
    // 09:00 in Damascus is 07:00 or 08:00 in Berlin: before the 09:00–13:00 hours.
    expect(shown.outsideHoursCount).toBeGreaterThanOrEqual(1);
    const baghdad = await post(
      world.app,
      `/branches/${clinic.branchId}/time-zone-preview`,
      { timeZone: 'Asia/Baghdad' },
      owner,
    );
    expect(baghdad.json()).toMatchObject({ offsetDiffers: false, outsideHoursCount: 0 });
  });
});

describe('counts on the settings answers', () => {
  it('a type’s use, a room’s today and future, an exception’s affected bookings', async () => {
    const d = await newDoctor();
    const room = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة د' });
    const withRoom = await typeId(world, owner, { name: 'نوع العد', roomIds: [room.id] });
    await bookAt(d.membershipId, '10:00', withRoom);
    await bookAt(d.membershipId, '11:00', withRoom);
    const types = await get(world.app, '/scheduling/appointment-types', owner);
    const counted = types
      .json<{
        items: { id: string; usedCount: number; lastUsedAt: string | null; futureCount: number }[];
      }>()
      .items.find((t) => t.id === withRoom);
    expect(counted).toMatchObject({ usedCount: 2, lastUsedAt: null, futureCount: 2 });
    const rooms = await get(world.app, `/scheduling/rooms?branchId=${clinic.branchId}`, owner);
    const shown = rooms
      .json<{ items: { id: string; todayCount: number; futureCount: number }[] }>()
      .items.find((r) => r.id === room.id);
    expect(shown).toMatchObject({ todayCount: 0, futureCount: 2 });
    const off = await addException(world.app, owner, leave(clinic.branchId, d.membershipId, day));
    const listed = await get(
      world.app,
      `/scheduling/exceptions?branchId=${clinic.branchId}`,
      owner,
    );
    const item = listed
      .json<{ items: { id: string; affectedCount: number }[] }>()
      .items.find((e) => e.id === off.id);
    expect(item?.affectedCount).toBe(2);
    const renamed = await patch(
      world.app,
      `/scheduling/rooms/${room.id}`,
      { name: 'غرفة د الجديدة', expectedUpdatedAt: room.updatedAt },
      owner,
    );
    expect(renamed.json<{ futureCount: number }>().futureCount).toBe(2);
  });
});
