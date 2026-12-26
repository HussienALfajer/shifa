// A-04 criteria 13, 15, 17, 20, 34, 35 and the screen contract's detail, confirm, cancel and
// reschedule rows (slice A-04-05 part 1): confirm records its channel; cancel takes one of four
// reason keys (no free text) and frees the time at once; reschedule keeps the id, frees the old
// time and checks the new one; a queue move takes the next number of the new occurrence with both
// numbers in the history; a cancelled appointment answers 409 `appointment_cancelled`; audit rows
// hold codes. Stale writes, OD-161, the race and the history: lifecycle-more.test.ts.
import { AppointmentDetail } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { cancel, confirm, detail, lifecycleAudit, ok, reschedule } from './lifecycle-support.ts';
import {
  ahead,
  appointmentsOf,
  at,
  book,
  booked,
  bookingBody,
  chartId,
  errorOf,
  openPractitionerLimit,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let desk: { cookie: string; membershipId: string };
let plain: string;
let day: string;
let later: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_20);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  desk = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
  // The file adds more doctors than the plan's 10 practitioners.
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock);
  later = ahead(clock, 3);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor(capacity = 30, overbookLimit = 2): Promise<string> {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId, { capacity, overbookLimit });
  return d.membershipId;
}

const slotOf = async (doctorId: string, time: string, date = day) => ({
  patientId: await chartId(world, clinic),
  branchId: clinic.branchId,
  doctorId,
  typeId: plain,
  start: at(date, time),
});

const queueOf = async (doctorId: string, date = day) => ({
  patientId: await chartId(world, clinic),
  branchId: clinic.branchId,
  doctorId,
  typeId: plain,
  queue: { date, shiftId: '17:00' },
});

describe('detail', () => {
  it('answers the card with the note, the chart line, the history and what the member may do', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, {
      ...(await slotOf(doctorId, '09:00')),
      note: 'ملاحظة إدارية',
    });
    const d = await detail(world.app, desk.cookie, card.id);
    expect(AppointmentDetail.safeParse(d).success, JSON.stringify(d)).toBe(true);
    expect(d).toMatchObject({
      id: card.id,
      status: 'booked',
      note: 'ملاحظة إدارية',
      cancelReason: null,
      cancelledByName: null,
      cancelledAt: null,
      allowed: { confirm: true, reschedule: true, cancel: true },
    });
    expect(d.patient).toMatchObject({ id: card.patient.id, sex: expect.any(String) as unknown });
    expect(d.patient.contactPhone).toMatch(/^\+\d+$/);
    expect(d).toHaveProperty('clinicPhone');
    expect(d.history).toEqual([
      expect.objectContaining({ action: 'created', actorName: expect.any(String) as unknown }),
    ]);
  });

  it('marks an overbooking’s creation as overbooked', async () => {
    const doctorId = await newDoctor();
    await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    const over = await booked(world.app, owner, {
      ...(await slotOf(doctorId, '09:00')),
      overbook: true,
    });
    const d = await detail(world.app, owner, over.id);
    expect(d.history.map((h) => h.action)).toEqual(['overbooked']);
  });

  it('answers 404 for an id that is not an appointment of this clinic', async () => {
    const res = await world.app.app.inject({
      method: 'GET',
      url: '/appointments/7d3c0d0e-0000-4000-8000-000000000000',
      headers: { cookie: owner },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('confirm', () => {
  it('confirms with its channel, shown in the history, and audits the channel', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    const res = ok(
      await confirm(world.app, desk.cookie, card.id, {
        channel: 'whatsapp',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(AppointmentDetail.safeParse(res).success).toBe(true);
    expect(res.status).toBe('confirmed');
    expect(res.updatedAt).not.toBe(card.updatedAt);
    // A-05-02: «حضر» and «لم يحضر» are closed on an appointment of another day.
    expect(res.allowed).toEqual({
      confirm: false,
      reschedule: true,
      cancel: true,
      arrive: false,
      noShow: false,
    });
    expect(res.history[0]).toMatchObject({ action: 'confirmed', channel: 'whatsapp' });
    const audit = await lifecycleAudit(clinic.clinicId, card.id);
    expect(audit.map((r) => [r.event, r.data])).toEqual([
      ['appointment.confirmed', { channel: 'whatsapp' }],
    ]);
  });

  it('refuses an unknown channel (400) and a second confirmation (409)', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '09:30'));
    const bad = await confirm(world.app, owner, card.id, {
      channel: 'sms',
      expectedUpdatedAt: card.updatedAt,
    });
    expect(bad.statusCode).toBe(400);
    const done = ok(
      await confirm(world.app, owner, card.id, {
        channel: 'phone',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    const again = await confirm(world.app, owner, card.id, {
      channel: 'phone',
      expectedUpdatedAt: done.updatedAt,
    });
    expect([again.statusCode, errorOf(again).code]).toEqual([409, 'conflict']);
  });
});

describe('cancel', () => {
  it('takes one of the four reasons, frees the slot at once and names who cancelled', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '10:00'));
    const free = await book(world.app, owner, bookingBody(await slotOf(doctorId, '10:00')));
    expect([free.statusCode, errorOf(free).code]).toEqual([409, 'slot_taken']);
    const res = ok(
      await cancel(world.app, desk.cookie, card.id, {
        reason: 'patient_request',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(res).toMatchObject({
      status: 'cancelled',
      cancelReason: 'patient_request',
      cancelledByName: expect.any(String) as unknown,
      allowed: { confirm: false, reschedule: false, cancel: false },
    });
    expect(res.cancelledAt).not.toBeNull();
    expect(res.history[0]).toMatchObject({ action: 'cancelled', reason: 'patient_request' });
    const rebooked = await booked(world.app, owner, await slotOf(doctorId, '10:00'));
    expect(rebooked.status).toBe('booked');
    const audit = await lifecycleAudit(clinic.clinicId, card.id);
    expect(audit.map((r) => [r.event, r.data])).toEqual([
      ['appointment.cancelled', { reason: 'patient_request' }],
    ]);
  });

  it('accepts each reason key and no free text', async () => {
    const doctorId = await newDoctor();
    const times = ['09:00', '09:30', '10:00', '10:30'];
    const reasons = ['patient_request', 'clinic', 'doctor_leave', 'other'];
    for (const [i, reason] of reasons.entries()) {
      const card = await booked(world.app, owner, await slotOf(doctorId, times[i] ?? ''));
      const res = await cancel(world.app, owner, card.id, {
        reason,
        expectedUpdatedAt: card.updatedAt,
      });
      expect(res.statusCode, reason).toBe(200);
    }
    const card = await booked(world.app, owner, await slotOf(doctorId, '11:00'));
    const text = await world.app.app.inject({
      method: 'POST',
      url: `/appointments/${card.id}/cancel`,
      headers: { cookie: owner, 'content-type': 'application/json' },
      payload: JSON.stringify({
        reason: 'other',
        reasonText: 'سبب مكتوب',
        expectedUpdatedAt: card.updatedAt,
      }),
    });
    expect(text.statusCode).toBe(400);
    const unknown = await cancel(world.app, owner, card.id, {
      reason: 'weather',
      expectedUpdatedAt: card.updatedAt,
    });
    expect(unknown.statusCode).toBe(400);
    expect(errorOf(unknown).details?.map((d) => d.path)).toContain('body.reason');
  });

  it('a cancelled appointment answers 409 appointment_cancelled to every write', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '12:00'));
    const gone = ok(
      await cancel(world.app, owner, card.id, {
        reason: 'clinic',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    const expectedUpdatedAt = gone.updatedAt;
    const writes = [
      await confirm(world.app, owner, card.id, { channel: 'phone', expectedUpdatedAt }),
      await cancel(world.app, owner, card.id, { reason: 'clinic', expectedUpdatedAt }),
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        start: at(later, '12:00'),
        expectedUpdatedAt,
      }),
    ];
    for (const res of writes) {
      expect([res.statusCode, errorOf(res).code]).toEqual([409, 'appointment_cancelled']);
    }
  });
});

describe('reschedule', () => {
  it('keeps the id, frees the old time at once and records where it came from', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    const moved = ok(
      await reschedule(world.app, desk.cookie, card.id, {
        doctorId,
        typeId: plain,
        start: at(later, '10:00'),
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(moved).toMatchObject({
      id: card.id,
      start: at(later, '10:00'),
      end: at(later, '10:20'),
      status: 'booked',
    });
    expect(moved.history[0]).toMatchObject({ action: 'rescheduled', from: at(day, '09:00') });
    const rows = (await appointmentsOf(clinic.clinicId)).filter((r) => r.id === card.id);
    expect(rows).toHaveLength(1);
    // The old time is free for another booking at once.
    const other = await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    expect(other.start).toBe(at(day, '09:00'));
    const audit = await lifecycleAudit(clinic.clinicId, card.id);
    expect(audit.map((r) => r.event)).toEqual(['appointment.rescheduled']);
    expect(audit[0]?.data).toMatchObject({ from: at(day, '09:00') });
  });

  it('moves within overlapping times of the same doctor (its own range does not block it)', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    const moved = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        start: at(day, '09:15'),
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(moved.start).toBe(at(day, '09:15'));
  });

  it('conflicts on a taken time (409 slot_taken) and outside the hours (409 outside_hours)', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    await booked(world.app, owner, await slotOf(doctorId, '11:00'));
    const taken = await reschedule(world.app, owner, card.id, {
      doctorId,
      typeId: plain,
      start: at(day, '11:00'),
      expectedUpdatedAt: card.updatedAt,
    });
    expect([taken.statusCode, errorOf(taken).code]).toEqual([409, 'slot_taken']);
    const outside = await reschedule(world.app, owner, card.id, {
      doctorId,
      typeId: plain,
      start: at(day, '14:00'),
      expectedUpdatedAt: card.updatedAt,
    });
    expect([outside.statusCode, errorOf(outside).code]).toEqual([409, 'outside_hours']);
    const still = await detail(world.app, owner, card.id);
    expect([still.start, still.updatedAt]).toEqual([card.start, card.updatedAt]);
  });

  it('moves to another doctor', async () => {
    const a = await newDoctor();
    const b = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(a, '09:00'));
    const moved = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId: b,
        typeId: plain,
        start: at(day, '09:00'),
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(moved.doctor.memberId).toBe(b);
  });

  it('a queue move takes the next number of the new shift; both numbers in the history', async () => {
    const doctorId = await newDoctor();
    await booked(world.app, owner, await queueOf(doctorId, later));
    await booked(world.app, owner, await queueOf(doctorId, later));
    const card = await booked(world.app, owner, await queueOf(doctorId));
    expect(card.queue?.number).toBe(1);
    const moved = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        queue: { date: later, shiftId: '17:00' },
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(moved.queue?.number).toBe(3);
    expect(moved.history[0]).toMatchObject({
      action: 'rescheduled',
      fromQueueNumber: 1,
      queueNumber: 3,
    });
    // The old number is never given again.
    const next = await booked(world.app, owner, await queueOf(doctorId));
    expect(next.queue?.number).toBe(2);
  });

  // Audit SCH-07: criterion 34 gives a new number for a move to another shift only.
  it('another type in the same queue shift keeps the number, its time and the confirmation', async () => {
    const doctorId = await newDoctor();
    const other = await typeId(world, owner, { name: 'كشف آخر' });
    await booked(world.app, owner, await queueOf(doctorId));
    await booked(world.app, owner, await queueOf(doctorId));
    const card = await booked(world.app, owner, await queueOf(doctorId));
    const sure = ok(
      await confirm(world.app, owner, card.id, {
        channel: 'phone',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    const typed = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: other,
        queue: { date: day, shiftId: '17:00' },
        expectedUpdatedAt: sure.updatedAt,
      }),
    );
    expect(typed).toMatchObject({ status: 'confirmed', type: { id: other }, queue: card.queue });
    expect(typed.queue?.number).toBe(3);
    const next = await booked(world.app, owner, await queueOf(doctorId));
    expect(next.queue?.number).toBe(4);
    // The checks of a move still hold.
    const elsewhere = await typeId(world, owner, {
      name: 'كشف طبيب آخر',
      doctorIds: [await newDoctor()],
    });
    const refused = await reschedule(world.app, owner, card.id, {
      doctorId,
      typeId: elsewhere,
      queue: { date: day, shiftId: '17:00' },
      expectedUpdatedAt: typed.updatedAt,
    });
    expect(refused.statusCode).toBe(400);
  });

  it('a slot booking moves into a queue shift and back', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, await slotOf(doctorId, '09:00'));
    const queued = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        queue: { date: day, shiftId: '17:00' },
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect([queued.room, queued.queue?.number]).toEqual([null, 1]);
    const back = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        start: at(day, '09:00'),
        expectedUpdatedAt: queued.updatedAt,
      }),
    );
    expect(back.queue).toBeNull();
  });
});
