// Spec A-05 criteria 2, 3, 7, 27, 30, 39 (slice A-05-02; contract rows «حضر» and the history):
// arrival turns a booked or confirmed appointment of today into waiting with a ticket number, from
// the occurrence's counter for a slot (1, 2, … in arrival order) or the queue number of a queue
// booking; a booking of another day answers 409 `not_today`; after the shift's end + 1 h 409
// `outside_arrival_window`; a second arrival 409 `invalid_transition` naming the status; the same
// `commandId` again answers the state without acting twice, and on another appointment 409
// `command_id_taken`; a late slot arrival is marked and explained; each arrival writes one history
// line with the device's label (its own time only when off by more than a minute) and one audit
// row without names, phones or notes.
import { AppointmentDetail } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detail } from '../appointments/lifecycle-support.ts';
import {
  arrived,
  arriveOf,
  at,
  cardOf,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  eventsOf,
  type Member,
  moved,
  moveTo,
  NEXT_DAY,
  queueAudit,
  queueBooking,
  registered,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_41);
  doctor = await w.doctor();
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('arrival «حضر»', () => {
  it('makes a slot booking wait with the next ticket number of its occurrence', async () => {
    const first = await slotAt(w, doctor.membershipId, '09:30');
    const second = await slotAt(w, doctor.membershipId, '09:00');
    await moveTo(w, '08:40');
    const a = await arrived(w, first.id);
    expect(a.entry).toMatchObject({
      appointmentId: first.id,
      status: 'waiting',
      ticketNumber: 1,
      arrivedAt: w.clock.now().toISOString(),
      source: 'phone',
    });
    expect(a.entry.patient.noShowCount).toBe(0);
    const b = await arrived(w, second.id);
    expect(b.entry.ticketNumber).toBe(2);
    // The card orders the waiting by appointment time: 09:00 before 09:30.
    expect(b.card.waiting.map((e) => e.appointmentId)).toEqual([second.id, first.id]);
    expect(b.card.waiting.map((e) => e.ahead)).toEqual([0, 1]);
    expect(b.card.doctor.memberId).toBe(doctor.membershipId);
    expect(b.card.occurrence.mode).toBe('slot');
    expect(b.card.version).toBeGreaterThan(a.card.version);

    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, first.id));
    expect(d.status).toBe('waiting');
    expect(d.queue).toMatchObject({ number: 1, arrivedAt: a.entry.arrivedAt, ahead: 1 });
    // A patient who left before the turn may be marked (criterion 2).
    expect(d.allowed).toMatchObject({ arrive: false, noShow: true });
    expect(d.dayRefusal).toBeNull();
  });

  it('keeps a queue booking’s number as its ticket number', async () => {
    const q1 = await queueBooking(w, doctor.membershipId);
    const q2 = await queueBooking(w, doctor.membershipId);
    const res = await arrived(w, q2.id);
    expect(res.entry.ticketNumber).toBe(q2.queue?.number);
    expect(res.card.occurrence.mode).toBe('queue');
    expect(res.card.notArrived.map((e) => e.appointmentId)).toContain(q1.id);
  });

  it('answers not_today for a booking of another day', async () => {
    const later = await slotAt(w, doctor.membershipId, '09:00', NEXT_DAY);
    const res = await arriveOf(w.world.app, w.desk.cookie, later.id, command(w.clock));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('not_today');
    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, later.id));
    expect(d.dayRefusal).toBe('not_today');
    expect(d.allowed).toMatchObject({ arrive: false, noShow: false });
  });

  it('refuses a second arrival with the status, and replays the same command', async () => {
    const appt = await slotAt(w, doctor.membershipId, '10:00');
    const body = command(w.clock);
    const first = moved(await arriveOf(w.world.app, w.desk.cookie, appt.id, body));
    const replay = moved(await arriveOf(w.world.app, w.desk.cookie, appt.id, body));
    expect(replay.entry.ticketNumber).toBe(first.entry.ticketNumber);
    expect(
      (await eventsOf(w.clinic.clinicId, appt.id)).filter((e) => e.kind === 'arrived'),
    ).toHaveLength(1);

    const again = await arriveOf(w.world.app, w.desk.cookie, appt.id, command(w.clock));
    expect(again.statusCode).toBe(409);
    expect(errorOf(again)).toMatchObject({ code: 'invalid_transition', status: 'waiting' });

    const other = await slotAt(w, doctor.membershipId, '10:10');
    const taken = await arriveOf(w.world.app, w.desk.cookie, other.id, body);
    expect(taken.statusCode).toBe(409);
    expect(errorOf(taken).code).toBe('command_id_taken');
  });

  it('records the device in the history and the device time only when it differs', async () => {
    const device = await registered(w.world.app, w.desk.cookie, 'استقبال-1');
    const appt = await slotAt(w, doctor.membershipId, '10:20');
    const skewed = new Date(w.clock.now().getTime() - 5 * 60_000).toISOString();
    moved(
      await arriveOf(w.world.app, w.desk.cookie, appt.id, {
        ...command(w.clock),
        deviceTime: skewed,
        deviceId: device.deviceId,
      }),
    );
    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, appt.id));
    const line = d.history.find((h) => h.action === 'arrived');
    expect(line).toMatchObject({
      actorKind: 'member',
      deviceLabel: 'استقبال-1',
      deviceTime: skewed,
    });
    expect(line?.ticketNumber).toBeGreaterThanOrEqual(1);
    const created = d.history.find((h) => h.action === 'created');
    expect(created).toMatchObject({ deviceLabel: null, deviceTime: null, actorKind: 'member' });

    const near = await slotAt(w, doctor.membershipId, '10:30');
    moved(await arriveOf(w.world.app, w.desk.cookie, near.id, command(w.clock)));
    const n = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, near.id));
    expect(n.history.find((h) => h.action === 'arrived')).toMatchObject({
      deviceLabel: 'استقبال-1',
      deviceTime: null,
    });
  });

  it('marks a slot arrival over ten minutes late and explains it', async () => {
    const appt = await slotAt(w, doctor.membershipId, '09:10');
    await moveTo(w, '09:25');
    const res = await arrived(w, appt.id);
    expect(res.entry.marks).toContain('late_arrival');
    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, appt.id));
    expect(d.lateArrival).toEqual({ minutes: 15 });
  });

  it('writes one audit row per arrival, ids and numbers only', async () => {
    const rows = await queueAudit(w.clinic.clinicId);
    const arrivals = rows.filter((r) => r.event === 'queue.arrived');
    expect(arrivals.length).toBeGreaterThanOrEqual(6);
    for (const row of arrivals) {
      expect(row.actorId).toBe(w.desk.userId);
      expect(Object.keys(row.data)).toContain('ticketNumber');
      const text = JSON.stringify(row.data);
      expect(text).not.toMatch(/[؀-ۿ]/);
      expect(text).not.toMatch(/\+963|09\d{8}/);
    }
  });

  it('closes arrival an hour after the shift’s end', async () => {
    const edge = await slotAt(w, doctor.membershipId, '12:40');
    const appt = await slotAt(w, doctor.membershipId, '12:50');
    // At the end (13:00) + 1 h exactly it is still open.
    await moveTo(w, '14:00');
    expect((await arrived(w, edge.id)).entry.status).toBe('waiting');
    await moveTo(w, '14:01');
    const res = await arriveOf(w.world.app, w.desk.cookie, appt.id, command(w.clock));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('outside_arrival_window');
    // The slot occurrence is closed for arrival, but its card stays while patients wait in it
    // (review B2); the read's automatic no-show took the one who did not come.
    const card = cardOf(await today(w), doctor.membershipId);
    expect(card.occurrence.mode).toBe('slot');
    expect(card.autoNoShowAt).toBe(at(DAY, '14:00'));
    expect(card.waiting.map((e) => e.appointmentId)).toContain(edge.id);
    expect(card.exits.map((e) => e.appointmentId)).toContain(appt.id);
  });
});
