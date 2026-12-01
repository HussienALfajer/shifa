// A-04-05 review (B1–B3, N7): the proofs the first tests left out. `hours_changed` lists a booking
// after a shorter week and after its shift changes mode (criteria 5, 16); every answer this slice
// adds or changes parses with its contract schema (ADR-0047); the type preview's rooms match the
// save that follows; confirm answers 409 `stale` too (criterion 17); an exception's edit reports
// what it moved and returned; an item leaves when its doctor is back in the branch; a doctor
// cannot move their appointment onto a colleague's calendar.
import {
  AppointmentType,
  AppointmentTypePreview,
  ExceptionPreview,
  NeedsMovingCount,
  PatientAppointmentsCard,
  PatientAppointmentsHistory,
  Room,
  RoomArchivePreview,
  ScheduleException,
  SchedulePreview,
  TimeZonePreview,
} from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { addException, leave, patchException } from '../scheduling/exception-support.ts';
import { putWeek, queue, slot } from '../scheduling/schedule-support.ts';
import { createRoom, get, patch } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { cardOf, historyPageOf } from './calendar-support.ts';
import { confirm, ok, reschedule } from './lifecycle-support.ts';
import { itemsOf, needsMoving } from './moving-support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  EVERY_DAY,
  errorOf,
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
  world = await teamWorld(clock, 2026_12_31);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock, 2);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor() {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId);
  return d;
}

const bookAt = async (doctorId: string, time: string, type = plain, date = day) =>
  booked(world.app, owner, {
    patientId: await chartId(world, clinic),
    branchId: clinic.branchId,
    doctorId,
    typeId: type,
    start: at(date, time),
  });

const weekOf = async (memberId: string) =>
  (
    await get(world.app, `/scheduling/schedules/${memberId}?branchId=${clinic.branchId}`, owner)
  ).json<{ updatedAt: string }>().updatedAt;

const list = () => needsMoving(world.app, owner, { branchId: clinic.branchId });

describe('hours_changed (B1)', () => {
  it('a shorter week lists the booking it leaves out', async () => {
    const d = await newDoctor();
    const card = await bookAt(d.membershipId, '12:00');
    const saved = await putWeek(world.app, owner, d.membershipId, {
      branchId: clinic.branchId,
      expectedUpdatedAt: await weekOf(d.membershipId),
      shifts: EVERY_DAY.map((w) => slot(w, '09:00', '11:00')),
    });
    expect(saved.statusCode, saved.body).toBe(200);
    const [item] = itemsOf(await list(), d.membershipId);
    expect(item).toMatchObject({ id: card.id, cause: 'hours_changed', causeDetail: null });
    expect(Date.parse(item?.causeAt ?? '')).toBeGreaterThanOrEqual(Date.parse(card.updatedAt));
  });

  it('a slot booking whose shift becomes a queue shift is listed', async () => {
    const d = await newDoctor();
    const card = await bookAt(d.membershipId, '09:00');
    const saved = await putWeek(world.app, owner, d.membershipId, {
      branchId: clinic.branchId,
      expectedUpdatedAt: await weekOf(d.membershipId),
      shifts: EVERY_DAY.map((w) => queue(w, '09:00', '13:00', 20)),
    });
    expect(saved.statusCode, saved.body).toBe(200);
    expect(itemsOf(await list(), d.membershipId).map((i) => [i.id, i.cause])).toEqual([
      [card.id, 'hours_changed'],
    ]);
  });
});

describe('contract shapes and the type preview (B2)', () => {
  it('the previews, the count and the settings answers parse with their schemas', async () => {
    const d = await newDoctor();
    const room = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة أ' });
    const spare = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة ب' });
    const created = await post(
      world.app,
      '/scheduling/appointment-types',
      {
        name: 'نوع بغرفتين',
        durationMinutes: 20,
        bufferMinutes: 0,
        colour: 'amber',
        doctorIds: null,
        roomIds: [room.id, spare.id],
      },
      owner,
    );
    const type = created.json<{ id: string; updatedAt: string }>();
    expect(AppointmentType.safeParse(created.json()).success).toBe(true);
    const card = await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId: d.membershipId,
      typeId: type.id,
      start: at(day, '10:00'),
      roomId: room.id,
    });
    const preview = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/preview`,
      { doctorIds: null, roomIds: [spare.id] },
      owner,
    );
    expect(AppointmentTypePreview.safeParse(preview.json()).success).toBe(true);
    expect(preview.json()).toMatchObject({
      affectedCount: 1,
      byDoctor: [],
      byRoom: [{ roomId: room.id, name: 'غرفة أ', count: 1 }],
    });
    const edited = await patch(
      world.app,
      `/scheduling/appointment-types/${type.id}`,
      { roomIds: [spare.id], expectedUpdatedAt: type.updatedAt },
      owner,
    );
    expect(edited.statusCode, edited.body).toBe(200);
    expect(itemsOf(await list(), d.membershipId).filter((i) => i.cause === 'type_limits')).toEqual([
      expect.objectContaining({ id: card.id }) as unknown,
    ]);
    const count = await get(
      world.app,
      `/scheduling/needs-moving/count?branchId=${clinic.branchId}`,
      owner,
    );
    expect(NeedsMovingCount.safeParse(count.json()).success).toBe(true);
    const archivePreview = await get(
      world.app,
      `/scheduling/rooms/${room.id}/archive-preview`,
      owner,
    );
    expect(RoomArchivePreview.safeParse(archivePreview.json()).success).toBe(true);
    const rooms = await get(world.app, `/scheduling/rooms?branchId=${clinic.branchId}`, owner);
    for (const item of rooms.json<{ items: unknown[] }>().items) {
      expect(Room.safeParse(item).success).toBe(true);
    }
    const zone = await post(
      world.app,
      `/branches/${clinic.branchId}/time-zone-preview`,
      { timeZone: 'Asia/Baghdad' },
      owner,
    );
    expect(TimeZonePreview.safeParse(zone.json()).success).toBe(true);
    const weekPreview = await post(
      world.app,
      `/scheduling/schedules/${d.membershipId}/preview`,
      {
        branchId: clinic.branchId,
        stepMinutes: 15,
        overbookLimit: 2,
        effectiveUntil: null,
        expectedUpdatedAt: await weekOf(d.membershipId),
        shifts: EVERY_DAY.map((w) => slot(w, '09:00', '13:00')),
      },
      owner,
    );
    expect(SchedulePreview.safeParse(weekPreview.json()).success).toBe(true);
    const exceptionPreview = await post(
      world.app,
      '/scheduling/exceptions/preview',
      leave(clinic.branchId, d.membershipId, day),
      owner,
    );
    expect(ExceptionPreview.safeParse(exceptionPreview.json()).success).toBe(true);
    const off = await addException(world.app, owner, leave(clinic.branchId, d.membershipId, day));
    expect(ScheduleException.safeParse(off).success).toBe(true);
    const chart = okParse(PatientAppointmentsCard, await cardOf(world.app, owner, card.patient.id));
    expect(chart.upcoming).toHaveLength(1);
    okParse(PatientAppointmentsHistory, await historyPageOf(world.app, owner, card.patient.id));
  });
});

function okParse<T>(
  schema: { safeParse(v: unknown): { success: boolean; data?: T } },
  res: { statusCode: number; json(): unknown },
): T {
  expect(res.statusCode).toBe(200);
  const parsed = schema.safeParse(res.json());
  expect(parsed.success).toBe(true);
  return parsed.data as T;
}

describe('stale on confirm (B3) and the rest (N7)', () => {
  it('confirm after someone else’s change answers 409 stale', async () => {
    const d = await newDoctor();
    const card = await bookAt(d.membershipId, '11:00');
    ok(
      await reschedule(world.app, owner, card.id, {
        doctorId: d.membershipId,
        typeId: plain,
        start: at(day, '11:30'),
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    const res = await confirm(world.app, owner, card.id, {
      channel: 'phone',
      expectedUpdatedAt: card.updatedAt,
    });
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'stale']);
  });

  it('an exception’s edit reports what it moved and returned', async () => {
    const d = await newDoctor();
    await bookAt(d.membershipId, '09:00');
    await bookAt(d.membershipId, '09:00', plain, ahead(clock, 3));
    const off = await addException(world.app, owner, leave(clinic.branchId, d.membershipId, day));
    const moved = await patchException(world.app, owner, off.id, {
      ...leave(clinic.branchId, d.membershipId, ahead(clock, 3)),
      expectedUpdatedAt: off.updatedAt,
    });
    expect(moved.statusCode, moved.body).toBe(200);
    expect(moved.json()).toMatchObject({ movedToNeedsMoving: 1, returnedFromNeedsMoving: 1 });
  });

  it('an item leaves when its doctor is back in the branch', async () => {
    const d = await newDoctor();
    const card = await bookAt(d.membershipId, '12:30');
    const away = await patch(
      world.app,
      `/team/members/${d.membershipId}`,
      { roles: [{ role: 'receptionist', branchId: null }] },
      owner,
    );
    expect(away.statusCode, away.body).toBe(200);
    expect(itemsOf(await list(), d.membershipId).map((i) => i.id)).toEqual([card.id]);
    const back = await patch(
      world.app,
      `/team/members/${d.membershipId}`,
      { roles: [{ role: 'doctor', branchId: null }] },
      owner,
    );
    expect(back.statusCode, back.body).toBe(200);
    await workEveryDay(world, owner, d.membershipId, clinic.branchId);
    expect(itemsOf(await list(), d.membershipId)).toEqual([]);
  });

  it('a doctor cannot move their appointment onto a colleague’s calendar (404)', async () => {
    const a = await newDoctor();
    const b = await newDoctor();
    const card = await bookAt(a.membershipId, '10:30');
    const res = await reschedule(world.app, a.cookie, card.id, {
      doctorId: b.membershipId,
      typeId: plain,
      start: at(day, '10:30'),
      expectedUpdatedAt: card.updatedAt,
    });
    expect(res.statusCode).toBe(404);
  });
});
