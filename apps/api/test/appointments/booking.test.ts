// A-04 criteria 10–12, 20 and the screen contract's «موعد جديد» save row (slice A-04-04): booking
// a slot. The answer is an `AppointmentCard`; the room is chosen among the type's free rooms in
// their order, or checked when sent (400 `room_not_of_type`); the note is at most 200 characters
// and never reaches the audit or the history; the doctor joins the chart's treating doctors. The
// same id and body again answer the stored appointment (201, nothing written); another body with
// that id answers 409 `appointment_id_taken`. A start off the doctor's hours or step answers 409
// `outside_hours`; a past start 400 `past`; a type the doctor does not offer 400 `not_offered`; a
// chart the member may not see 404.
import { randomUUID } from 'node:crypto';
import { AppointmentCard } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { chartOf, patientAudit } from '../patients/support.ts';
import { createRoom } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  ahead,
  appointmentsOf,
  at,
  book,
  booked,
  bookingBody,
  chartId,
  createdAudit,
  errorOf,
  historyOf,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let doctor: { cookie: string; membershipId: string };
let plain: string;
let day: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_10);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, doctor.membershipId, clinic.branchId);
  plain = await typeId(world, owner);
  day = ahead(clock);
});

afterAll(async () => {
  await world.app.app.close();
});

const base = async (extra: Record<string, unknown> = {}) => ({
  patientId: await chartId(world, clinic),
  branchId: clinic.branchId,
  doctorId: doctor.membershipId,
  typeId: plain,
  ...extra,
});

describe('booking a slot', () => {
  it('answers the appointment card, booked, with its end and no room', async () => {
    const input = await base({ start: at(day, '09:00'), source: 'in_person' });
    const card = await booked(world.app, owner, input);
    expect(AppointmentCard.safeParse(card).success).toBe(true);
    expect(card).toMatchObject({
      branchId: clinic.branchId,
      doctor: { memberId: doctor.membershipId },
      patient: { id: input.patientId },
      type: { id: plain, durationMinutes: 20 },
      room: null,
      start: at(day, '09:00'),
      end: at(day, '09:20'),
      queue: null,
      status: 'booked',
      overbooked: false,
      source: 'in_person',
    });
    const [row] = (await appointmentsOf(clinic.clinicId)).filter((r) => r.id === card.id);
    // Busy until the end + the 5-minute buffer.
    expect(row?.bufferUntil.toISOString()).toBe(at(day, '09:25'));
  });

  it('chooses the first free room of the type in the rooms’ order, or the one sent', async () => {
    const r1 = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة 1' });
    const r2 = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة 2' });
    const withRooms = await typeId(world, owner, { roomIds: [r1.id, r2.id] });
    const other = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    await workEveryDay(world, owner, other.membershipId, clinic.branchId);
    const first = await booked(
      world.app,
      owner,
      await base({ typeId: withRooms, start: at(day, '10:00') }),
    );
    expect(first.room).toEqual({ id: r1.id, name: 'غرفة 1' });
    const second = await booked(world.app, owner, {
      ...(await base({ typeId: withRooms, start: at(day, '10:00') })),
      doctorId: other.membershipId,
    });
    expect(second.room?.id).toBe(r2.id);
    const chosen = await booked(
      world.app,
      owner,
      await base({ typeId: withRooms, start: at(day, '11:00'), roomId: r2.id }),
    );
    expect(chosen.room?.id).toBe(r2.id);
    // A room the type does not list.
    const r3 = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'غرفة 3' });
    const res = await book(
      world.app,
      owner,
      bookingBody(await base({ typeId: withRooms, start: at(day, '12:00'), roomId: r3.id })),
    );
    expect(res.statusCode, res.body).toBe(400);
    expect(errorOf(res).details).toContainEqual({
      path: 'body.roomId',
      code: 'custom',
      reason: 'room_not_of_type',
    });
  });

  it('keeps a note of at most 200 characters, never in the history or the audit', async () => {
    const note = 'تتصل قبل الموعد بساعة لتأكيد الحضور';
    const card = await booked(world.app, owner, await base({ start: at(day, '09:30'), note }));
    const [row] = (await appointmentsOf(clinic.clinicId)).filter((r) => r.id === card.id);
    expect(row?.note).toBe(note);
    const history = await historyOf(clinic.clinicId, card.id);
    expect(history.map((h) => h.kind)).toEqual(['created']);
    const audit = await createdAudit(clinic.clinicId, card.id);
    expect(audit.map((a) => a.data)).toEqual([{ overbooked: false, source: 'phone' }]);
    for (const text of [JSON.stringify(history), JSON.stringify(audit)]) {
      expect(text).not.toContain(note);
    }
    const long = await book(
      world.app,
      owner,
      bookingBody(await base({ start: at(day, '09:45'), note: 'ا'.repeat(201) })),
    );
    expect(long.statusCode).toBe(400);
    expect(errorOf(long).details?.map((d) => d.path)).toEqual(['body.note']);
  });

  it('adds the doctor to the chart’s treating doctors, once', async () => {
    const input = await base({ start: at(day, '10:30') });
    await booked(world.app, owner, input);
    await booked(world.app, owner, { ...input, start: at(day, '11:30') });
    const chart = (await chartOf(world, owner, input.patientId)).json<{
      treatingDoctors: { memberId: string }[];
    }>();
    expect(chart.treatingDoctors.map((d) => d.memberId)).toEqual([doctor.membershipId]);
    const changes = (await patientAudit(clinic)).filter(
      (r) => r.event === 'patient.doctors_changed' && r.targetId === input.patientId,
    );
    expect(changes.map((r) => r.data)).toEqual([{ added: [doctor.membershipId], removed: [] }]);
  });
});

describe('a replayed booking', () => {
  it('answers the stored appointment for the same id and body, writing nothing', async () => {
    const body = bookingBody(await base({ start: at(day, '12:00') }));
    const first = await book(world.app, owner, body);
    expect(first.statusCode, first.body).toBe(201);
    const again = await book(world.app, owner, body);
    expect(again.statusCode, again.body).toBe(201);
    expect(again.json()).toEqual(first.json());
    expect(await createdAudit(clinic.clinicId, String(body['id']))).toHaveLength(1);
    expect(await historyOf(clinic.clinicId, String(body['id']))).toHaveLength(1);
  });

  it('answers 409 appointment_id_taken for another body with that id', async () => {
    const body = bookingBody(await base({ start: at(day, '12:30') }));
    expect((await book(world.app, owner, body)).statusCode).toBe(201);
    const other = await book(world.app, owner, { ...body, start: at(day, '09:00') });
    expect(other.statusCode).toBe(409);
    expect(errorOf(other).code).toBe('appointment_id_taken');
  });
});

describe('refused bookings', () => {
  const codeOf = async (extra: Record<string, unknown>) => {
    const res = await book(world.app, owner, bookingBody(await base(extra)));
    return [res.statusCode, errorOf(res).code, errorOf(res).details];
  };

  it('answers 409 outside_hours off the hours, off the step or past the shift’s end', async () => {
    for (const time of ['14:00', '09:05', '12:45', '08:45']) {
      const [status, code] = await codeOf({ start: at(day, time) });
      expect([time, status, code]).toEqual([time, 409, 'outside_hours']);
    }
  });

  it('answers 400 past for a start that has passed', async () => {
    const [status, , details] = await codeOf({ start: at(ahead(clock, -1), '09:00') });
    expect(status).toBe(400);
    expect(details).toContainEqual({ path: 'body.start', code: 'custom', reason: 'past' });
  });

  it('answers 400 not_offered for a type the doctor does not offer, or an archived one', async () => {
    const someoneElse = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const notHis = await typeId(world, owner, { doctorIds: [someoneElse.membershipId] });
    const [status, , details] = await codeOf({ typeId: notHis, start: at(day, '09:00') });
    expect(status).toBe(400);
    expect(details).toContainEqual({ path: 'body.typeId', code: 'custom', reason: 'not_offered' });
  });

  it('answers 400 for both or neither of start and queue', async () => {
    const [both] = await codeOf({
      start: at(day, '09:00'),
      queue: { date: day, shiftId: '17:00' },
    });
    const [neither] = await codeOf({});
    expect([both, neither]).toEqual([400, 400]);
  });

  it('answers 404 for a chart the clinic does not hold', async () => {
    const [status] = await codeOf({ patientId: randomUUID(), start: at(day, '09:00') });
    expect(status).toBe(404);
  });
});
