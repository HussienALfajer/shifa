// Review findings of slice A-05-03 (reviewer 1–7; security review N1–N5):
// - 1: free time does not count a walk-in's time as taken (OD-174).
// - 2: «طارئ» set after a place at the top by hand is first (criterion 8).
// - 3, N1: two moves on one card at once: the second answers 409 `stale`.
// - 4: a queue shift is called by number whatever the walk-in rule (criterion 6).
// - 6: a rule saved after an early arrival froze today's occurrence waits for the next one.
// - 7: a move with nowhere to go writes nothing.
// - N3: a walk-in's command id sent again for another walk-in answers 409 `command_id_taken`.
// - N5: a walk-in's doctor joins the chart's treating doctors.
import { patientTreatingDoctor } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  arrivalPlace,
  NIL_ANCHOR,
  orderQueue,
  type QueueItem,
  ruleFor,
} from '../../src/modules/queue/order.ts';
import { freeTime } from '../appointments/support.ts';
import { moveOf, order, saveDoctor, settingsOf } from './order-support.ts';
import {
  arrived,
  at,
  cardOf,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  eventsOf,
  type Member,
  moveTo,
  queueBooking,
  slotAt,
  today,
} from './support.ts';
import { added, walkInBody, walkInOf } from './walk-in-support.ts';

const T = (hm: string) => new Date(`2026-12-10T${hm}:00Z`);
const item = (id: string, over: Partial<QueueItem> = {}): QueueItem => ({
  id,
  waiting: true,
  ticketNumber: null,
  slotStart: null,
  arrivedAt: T('09:00'),
  walkIn: false,
  emergencyAt: null,
  placedAfter: null,
  manualAfter: null,
  manualAt: null,
  ...over,
});

describe('the order (reviewer 2 and 4)', () => {
  it('puts an emergency set after a place at the top by hand first', () => {
    const items = [
      item('a', { slotStart: T('09:00') }),
      item('b', { slotStart: T('09:10') }),
      item('x', { slotStart: T('09:20'), manualAfter: NIL_ANCHOR, manualAt: T('09:00') }),
      item('e', { slotStart: T('09:30'), emergencyAt: T('09:05') }),
    ];
    expect(orderQueue(items, { rule: 'every_n', n: 2 }).map((e) => e.id)).toEqual([
      'e',
      'x',
      'a',
      'b',
    ]);
  });

  it('calls a queue shift by number, the walk-in at its own, whatever the saved rule', () => {
    const rule = ruleFor({ rule: 'arrival', n: 2 }, 'queue');
    const waiting = [
      item('n5', { ticketNumber: 5, arrivedAt: T('17:00') }),
      item('n3', { ticketNumber: 3, arrivedAt: T('17:10') }),
    ];
    expect(orderQueue(waiting, rule).map((e) => e.id)).toEqual(['n3', 'n5']);
    const walkIn = item('w', { ticketNumber: 11, walkIn: true, arrivedAt: T('17:20') });
    const everyTwo = ruleFor({ rule: 'every_n', n: 2 }, 'queue');
    expect(arrivalPlace(waiting, walkIn, everyTwo, false)).toBeNull();
    expect(orderQueue([...waiting, walkIn], everyTwo).map((e) => e.id)).toEqual(['n3', 'n5', 'w']);
  });
});

let w: DayWorld;
let doctor: Member;
let later: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_55);
  doctor = await w.doctor();
  later = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('a rule saved after an early arrival (reviewer 6)', () => {
  it('waits for the next occurrence', async () => {
    const appt = await slotAt(w, later.membershipId, '09:00');
    await moveTo(w, '08:30');
    await arrived(w, appt.id);
    const before = await settingsOf(w.world.app, w.owner, w.clinic.branchId);
    const res = await saveDoctor(w.world.app, w.owner, w.clinic.branchId, later.membershipId, {
      walkInRule: 'arrival',
      n: 2,
      defaultRoomId: null,
      expectedUpdatedAt: before.json<{ updatedAt: string | null }>().updatedAt,
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<{ appliesFrom: string }>().appliesFrom).toBe(at(DAY, '17:00'));
  });
});

describe('moves (reviewer 3 and 7)', () => {
  it('answers 409 stale to the second of two moves decided on one card', async () => {
    const ids: string[] = [];
    for (const time of ['09:10', '09:20', '09:30', '09:40']) {
      ids.push((await slotAt(w, doctor.membershipId, time)).id);
    }
    for (const id of ids) await arrived(w, id);
    const v = cardOf(await today(w), doctor.membershipId).version;
    const [one, two] = await Promise.all([
      moveOf(w, w.desk.cookie, ids[2] ?? '', { to: 'up', expectVersion: v }),
      moveOf(w, w.owner, ids[3] ?? '', { to: 'up', expectVersion: v }),
    ]);
    expect([one.statusCode, two.statusCode].sort()).toEqual([200, 409]);
    expect(errorOf(one.statusCode === 409 ? one : two).code).toBe('stale');
  });

  it('writes nothing for up on the first patient', async () => {
    const card = cardOf(await today(w), doctor.membershipId);
    const first = card.waiting[0]?.appointmentId ?? '';
    const res = await moveOf(w, w.desk.cookie, first, { to: 'up', expectVersion: card.version });
    expect(res.statusCode).toBe(200);
    const after = cardOf(await today(w), doctor.membershipId);
    expect(after.version).toBe(card.version);
    expect(order(after)).toEqual(order(card));
    const history = await eventsOf(w.clinic.clinicId, first);
    expect(history.some((e) => e.kind === 'moved_in_queue')).toBe(false);
  });
});

describe('walk-ins (reviewer 1; security review N3, N5)', () => {
  it('leave the slot free in free time, refuse a command id reused, add the doctor', async () => {
    await moveTo(w, '10:05');
    const body = walkInBody(w, doctor.membershipId);
    const res = added(await walkInOf(w, w.desk.cookie, body));
    const free = await freeTime(w.world.app, w.owner, {
      branchId: w.clinic.branchId,
      doctorId: doctor.membershipId,
      typeId: w.typeId,
      from: DAY,
    });
    const starts = (free.days[0]?.slots ?? []).map((s) => s.start);
    expect(starts).toContain(at(DAY, '10:10'));
    const other = await walkInOf(w, w.desk.cookie, {
      ...walkInBody(w, later.membershipId),
      commandId: body.commandId,
    });
    expect(other.statusCode).toBe(409);
    expect(errorOf(other).code).toBe('command_id_taken');
    const [treating] = await superuserDb(workerDatabaseName())
      .select()
      .from(patientTreatingDoctor)
      .where(
        and(
          eq(patientTreatingDoctor.patientId, res.patient.id),
          eq(patientTreatingDoctor.memberId, doctor.membershipId),
        ),
      );
    expect(treating).toBeDefined();
  });

  it('keeps queue bookings by number after a walk-in', async () => {
    await moveTo(w, '17:05');
    const booked = await queueBooking(w, later.membershipId);
    const walkIn = added(await walkInOf(w, w.desk.cookie, walkInBody(w, later.membershipId)));
    const res = await arrived(w, booked.id);
    expect(res.card.waiting.map((e) => e.appointmentId)).toEqual([
      booked.id,
      walkIn.entry.appointmentId,
    ]);
    expect(command(w.clock)).toBeDefined();
  });
});
