// Review findings of slice A-05-02 (reviewer B3, B4; security review M1, L2):
// - B4: the calendar's day (contract row "The list view") shows an arrived slot appointment as
//   waiting, with its ticket number, arrival and place.
// - B3: a booking that a leave added later leaves outside every shift still has a card, and «حضر»
//   answers 200 with it (no 500).
// - M1: with "my patients only", a doctor's move answer leaves out a chart of their own queue they
//   no longer treat.
// - L2: another member's use of a command id is refused (409 `command_id_taken`), never replayed.
import { CalendarDay } from '@shifa/contracts';
import { patientTreatingDoctor, scheduleException } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import {
  arriveOf,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  get,
  type Member,
  moved,
  moveTo,
  slotAt,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_46);
  doctor = await w.doctor();
  other = await w.doctor();
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('the calendar’s day after an arrival (B4)', () => {
  it('shows the slot appointment waiting with its ticket, arrival and place', async () => {
    const appt = await slotAt(w, doctor.membershipId, '09:00');
    await moveTo(w, '08:30');
    const a = moved(await arriveOf(w.world.app, w.desk.cookie, appt.id, command(w.clock)));
    const res = await get(
      w.world.app,
      `/scheduling/calendar/day?branchId=${w.clinic.branchId}&date=${DAY}`,
      w.desk.cookie,
    );
    expect(res.statusCode).toBe(200);
    const day = CalendarDay.parse(res.json());
    const card = day.doctors.flatMap((d) => d.appointments).find((c) => c.id === appt.id);
    expect(card?.status).toBe('waiting');
    expect(card?.queue).toMatchObject({
      number: a.entry.ticketNumber,
      arrivedAt: a.entry.arrivedAt,
      ahead: 0,
    });
  });
});

describe('a booking left outside every shift (B3)', () => {
  it('has a card and arrives with an answer', async () => {
    const appt = await slotAt(w, other.membershipId, '09:20');
    // The doctor comes late: a leave 09:00–10:00 recorded after the booking.
    await superuserDb(workerDatabaseName())
      .insert(scheduleException)
      .values({
        tenantId: w.clinic.clinicId,
        kind: 'leave',
        memberId: other.membershipId,
        dateFrom: DAY,
        dateTo: DAY,
        startMinute: 540,
        endMinute: 600,
        createdBy: fixtureId('review leave'),
        updatedBy: fixtureId('review leave'),
      });
    const res = await arriveOf(w.world.app, w.desk.cookie, appt.id, command(w.clock));
    const body = moved(res);
    expect(body.entry.status).toBe('waiting');
    expect(body.card.waiting.map((e) => e.appointmentId)).toContain(appt.id);
  });
});

describe('a command id is the member’s own (L2)', () => {
  it('refuses another member’s use of the same id on the same appointment', async () => {
    const appt = await slotAt(w, doctor.membershipId, '10:00');
    const body = command(w.clock);
    moved(await arriveOf(w.world.app, w.desk.cookie, appt.id, body));
    const res = await arriveOf(w.world.app, w.owner, appt.id, body);
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('command_id_taken');
  });
});

describe('"my patients only" in a move’s answer (M1)', () => {
  it('leaves out a chart of the doctor’s queue they no longer treat', async () => {
    const seen = await slotAt(w, doctor.membershipId, '11:00');
    const hidden = await slotAt(w, doctor.membershipId, '11:10');
    await superuserDb(workerDatabaseName())
      .delete(patientTreatingDoctor)
      .where(
        and(
          eq(patientTreatingDoctor.tenantId, w.clinic.clinicId),
          eq(patientTreatingDoctor.patientId, hidden.patient.id),
        ),
      );
    await setMyPatientsOnly(w.world, w.clinic, true);
    const res = await arriveOf(w.world.app, doctor.cookie, seen.id, command(w.clock));
    const body = moved(res);
    const ids = [...body.card.waiting, ...body.card.notArrived, ...body.card.exits].map(
      (e) => e.appointmentId,
    );
    expect(ids).toContain(seen.id);
    expect(ids).not.toContain(hidden.id);
  });
});
