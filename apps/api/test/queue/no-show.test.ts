// Spec A-05 criteria 2, 4, 13, 30, 36 (slice A-05-02; contract rows no-show and its undo): a booked
// or confirmed appointment of today is marked a no-show by hand any time the same day (409
// `not_today` for another day); an hour after its occurrence ends the rest become no-shows by
// themselves (actor: the system, an audit row each, no personal data), a second run changes
// nothing; arrival undoes either the same day; the chart's no-show count goes up (manual, system),
// down on undo, shows in the detail, the booking's chart pick and the patient search, and moves to
// the kept chart in a merge.
import { AppointmentDetail } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detail } from '../appointments/lifecycle-support.ts';
import { booked, chartId } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { found } from '../patients/support.ts';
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
  get,
  type Member,
  moved,
  moveTo,
  NEXT_DAY,
  noShowOf,
  queueAudit,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_43);
  doctor = await w.doctor();
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const noShowCountOf = async (appointmentId: string) =>
  AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, appointmentId)).patient
    .noShowCount;

describe('the manual no-show', () => {
  it('marks a booking of today, counts it, and arrival undoes it', async () => {
    const appt = await slotAt(w, doctor.membershipId, '09:00');
    await moveTo(w, '08:00');
    const res = moved(await noShowOf(w.world.app, w.desk.cookie, appt.id, command(w.clock)));
    expect(res.entry).toMatchObject({
      status: 'no_show',
      noShowBy: 'manual',
      noShowAt: w.clock.now().toISOString(),
    });
    expect(res.entry.patient.noShowCount).toBe(1);
    expect(res.card.exits.map((e) => e.appointmentId)).toContain(appt.id);
    expect(res.card.counts.noShow).toBe(1);
    expect(await noShowCountOf(appt.id)).toBe(1);

    const again = await noShowOf(w.world.app, w.desk.cookie, appt.id, command(w.clock));
    expect(again.statusCode).toBe(409);
    expect(errorOf(again)).toMatchObject({ code: 'invalid_transition', status: 'no_show' });

    const undone = await arrived(w, appt.id);
    expect(undone.entry.status).toBe('waiting');
    expect(undone.entry.noShowBy).toBeNull();
    expect(undone.entry.patient.noShowCount).toBe(0);
    expect(await noShowCountOf(appt.id)).toBe(0);
    const kinds = (await eventsOf(w.clinic.clinicId, appt.id)).map((e) => e.kind);
    expect(kinds).toEqual(['created', 'no_show', 'no_show_undone']);
    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, appt.id));
    expect(d.history.map((h) => h.action)).toEqual(['no_show_undone', 'no_show', 'created']);
  });

  it('answers not_today for another day', async () => {
    const appt = await slotAt(w, doctor.membershipId, '09:00', NEXT_DAY);
    const res = await noShowOf(w.world.app, w.desk.cookie, appt.id, command(w.clock));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('not_today');
  });

  it('shows the count in the booking’s chart pick and the patient search', async () => {
    const patientId = await chartId(w.world, w.clinic);
    const appt = await booked(w.world.app, w.owner, {
      patientId,
      branchId: w.clinic.branchId,
      doctorId: doctor.membershipId,
      typeId: w.typeId,
      start: at(DAY, '09:20'),
    });
    moved(await noShowOf(w.world.app, w.desk.cookie, appt.id, command(w.clock)));
    const list = await get(w.world.app, `/patients/${patientId}/appointments`, w.desk.cookie);
    expect(list.statusCode).toBe(200);
    expect(JSON.stringify(list.json())).toContain('"noShowCount":1');
    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, appt.id));
    const hits = await found(w.world, w.desk.cookie, String(d.patient.fileNumber));
    expect(hits.results.find((r) => r.id === patientId)).toMatchObject({ noShowCount: 1 });
  });
});

describe('the automatic no-show', () => {
  it('marks the rest an hour after the occurrence ends, once, and lets reception undo it', async () => {
    const left = await slotAt(w, doctor.membershipId, '12:00');
    const came = await slotAt(w, doctor.membershipId, '12:10');
    await moveTo(w, '12:05');
    await arrived(w, came.id);

    await moveTo(w, '13:59');
    await today(w);
    expect((await eventsOf(w.clinic.clinicId, left.id)).map((e) => e.kind)).toEqual(['created']);

    await moveTo(w, '14:00');
    const body = await today(w);
    const card = body.cards.find(
      (c) => c.occurrence.mode === 'slot' && c.doctor.memberId === doctor.membershipId,
    );
    // The slot occurrence is past its auto no-show but still has a patient waiting: its card stays,
    // with the no-show among its exits (review B2).
    expect(card?.waiting.map((e) => e.appointmentId)).toContain(came.id);
    expect(card?.exits.map((e) => e.appointmentId)).toContain(left.id);
    expect(cardOf(body, doctor.membershipId).occurrence.mode).toBe('slot');
    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, left.id));
    expect(d.status).toBe('no_show');
    const line = d.history.find((h) => h.action === 'no_show');
    expect(line).toMatchObject({ actorKind: 'system', actorName: null, deviceLabel: null });
    expect(d.patient.noShowCount).toBe(1);
    // The patient who came is untouched.
    const c = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, came.id));
    expect(c.status).toBe('waiting');

    const audit = (await queueAudit(w.clinic.clinicId)).filter(
      (r) => r.event === 'queue.no_show' && r.targetId === left.id,
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actorId: null, data: { by: 'system' } });

    // A second run (another read) changes nothing.
    await today(w);
    expect(
      (await eventsOf(w.clinic.clinicId, left.id)).filter((e) => e.kind === 'no_show'),
    ).toHaveLength(1);

    await moveTo(w, '14:30');
    const undone = await arrived(w, left.id);
    expect(undone.entry.status).toBe('waiting');
    expect(await noShowCountOf(left.id)).toBe(0);
  });
});

describe('the count across a merge', () => {
  it('moves the merged chart’s no-shows to the kept chart', async () => {
    const keep = await chartId(w.world, w.clinic);
    const other = await chartId(w.world, w.clinic);
    const appt = await booked(w.world.app, w.owner, {
      patientId: other,
      branchId: w.clinic.branchId,
      doctorId: doctor.membershipId,
      typeId: w.typeId,
      queue: { date: DAY, shiftId: '17:00' },
    });
    moved(await noShowOf(w.world.app, w.desk.cookie, appt.id, command(w.clock)));
    await merged(w.world, w.owner, keep, other);
    const d = AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, appt.id));
    expect(d.patient.id).toBe(keep);
    expect(d.patient.noShowCount).toBe(1);
  });
});
