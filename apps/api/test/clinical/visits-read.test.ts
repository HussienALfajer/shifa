// Spec A-07 criteria 1, 3, 4, 28, 29, 32 (slice A-07-02; contract row «الزيارة» Read): a visit's
// answer carries the chart's head, reception's reason and what this member may do; every successful
// read writes one `clinical.visit_viewed` row on the chart (ids and role keys only), a refused one
// none; "my patients only", another branch and an unknown id answer 404; a support session reads,
// marked, audited and without actions; the chart's read log lists the opening. A visit whose
// appointment was cancelled stays readable.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  booked,
  cancelDirectly,
  chartId,
  createdAudit,
  memberWith,
} from '../appointments/support.ts';
import { readPage, setMyPatientsOnly, supportTabOn, viewRows } from '../patients/reads-support.ts';
import { registered } from '../patients/support.ts';
import { callEntryOf, called } from '../queue/call-support.ts';
import {
  arrived,
  at,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
} from '../queue/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  clinicalAudit,
  inRoom,
  noted,
  openOf,
  queueOf,
  saveOf,
  section,
  textOf,
  visitByAppointment,
  visited,
  visitOf,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;
let accountant: Member;
let blind: { cookie: string };
let elsewhere: Member;
let visit: Awaited<ReturnType<typeof inRoom>>;

beforeAll(async () => {
  w = await dayWorld(2026_12_71);
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  accountant = await w.member('accountant');
  blind = await memberWith(w.world, w.clinic, 'doctor', [
    { key: 'clinical.notes.view', granted: false },
  ]);
  const branchId = await addBranch(w.clinic.clinicId, 'فرع آخر');
  elsewhere = await activeMember(w.world, w.clinic, [{ role: 'doctor', branchId }]);
  for (const m of [blind, elsewhere, w.world.admin]) w.cookies.add(m.cookie);
  // The clock stays at the real time: a support grant is checked against the database's.
  visit = await inRoom(w, doctor, '09:00');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const views = () => clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed');

describe('reading a visit', () => {
  it('answers the visit and writes one audit row on the chart', async () => {
    const before = (await views()).length;
    const body = visited(await visitOf(w, doctor.cookie, visit.visitId));
    expect(body).toMatchObject({
      id: visit.visitId,
      patient: { id: visit.patientId, mergedInto: null },
      doctor: { memberId: doctor.membershipId, active: true },
      own: true,
      branchId: w.clinic.branchId,
      appointment: { id: visit.appointmentId, state: 'in_room' },
      visitType: { id: w.typeId },
      state: 'draft',
      empty: true,
      template: { url: 'shifa:core/visit-note', version: 1 },
      diagnoses: [],
      allowed: [
        'edit_note',
        'add_diagnosis',
        'edit_diagnosis',
        'add_service',
        'remove_service',
        'sign',
        'write_prescription',
        'delete_empty',
        'add_vitals',
        'book_follow_up',
        'attach',
      ],
      supportSession: false,
    });
    expect(body.appointment?.inRoomSince).not.toBeNull();
    expect(body.sections.map((s) => [s.linkId, s.text, s.version])).toEqual([
      ['chief_complaint', '', 0],
      ['present_illness', '', 0],
      ['examination', '', 0],
      ['assessment', '', 0],
      ['plan', '', 0],
      ['follow_up_advice', '', 0],
    ]);
    const rows = await views();
    expect(rows).toHaveLength(before + 1);
    expect(rows.at(-1)).toMatchObject({ actorId: doctor.userId, targetId: visit.patientId });
    expect(rows.at(-1)?.data).toEqual({
      visitId: visit.visitId,
      roles: ['doctor'],
      branchId: w.clinic.branchId,
    });
  });

  it('finds it by its appointment, and another doctor and the assistant only add vitals', async () => {
    for (const m of [other, assistant]) {
      const body = visited(await visitByAppointment(w, m.cookie, visit.appointmentId));
      expect(body.id).toBe(visit.visitId);
      expect([body.own, body.allowed]).toEqual([false, ['add_vitals', 'attach']]);
    }
  });

  it('refuses who does not read notes, and writes no row for a refused read', async () => {
    const before = (await views()).length;
    for (const cookie of [w.owner, w.desk.cookie, accountant.cookie, blind.cookie]) {
      expect((await visitOf(w, cookie, visit.visitId)).statusCode).toBe(403);
    }
    for (const res of [
      await visitOf(w, elsewhere.cookie, visit.visitId),
      await visitByAppointment(w, elsewhere.cookie, visit.appointmentId),
      await visitOf(w, doctor.cookie, randomUUID()),
      await visitByAppointment(w, doctor.cookie, randomUUID()),
    ]) {
      expect([res.statusCode, errorOf(res).code]).toEqual([404, 'not_found']);
    }
    expect(await views()).toHaveLength(before);
  });

  it('is unknown to another clinic', async () => {
    const foreign = await w.world.clinic();
    const tab = await supportTabOn(w.world, foreign);
    expect((await visitOf(w, tab.tab, visit.visitId)).statusCode).toBe(404);
  });

  it('shows reception’s reason as a hint, never as note text (criterion 32)', async () => {
    const reason = 'مراجعة تحليل';
    const booking = await booked(w.world.app, w.owner, {
      patientId: await chartId(w.world, w.clinic),
      branchId: w.clinic.branchId,
      doctorId: doctor.membershipId,
      typeId: w.typeId,
      start: at(DAY, '09:30'),
      note: reason,
    });
    await arrived(w, booking.id);
    const { version } = await queueOf(w, doctor);
    called(await callEntryOf(w, w.desk.cookie, booking.id, version));
    const body = visited(await visitByAppointment(w, doctor.cookie, booking.id));
    expect(body.reasonForVisit).toBe(reason);
    expect(body.empty).toBe(true);
    expect(body.sections.every((s) => s.text === '')).toBe(true);
    expect(await createdAudit(w.clinic.clinicId, booking.id)).toBeDefined();
  });

  it('gives the age in months under two years, with its band (criterion 9)', async () => {
    const infant = await registered(w.world, w.owner, {
      birthDate: undefined,
      age: { value: 8, unit: 'months' },
    });
    const body = visited(
      await openOf(w, doctor.cookie, {
        patientId: infant.id,
        visitTypeId: w.typeId,
        branchId: w.clinic.branchId,
      }),
    );
    expect(body.patient.age).toMatchObject({ years: 0, estimated: true });
    expect([7, 8, 9]).toContain(body.patient.age.months);
    expect(body.patient.ageBand).toBe('infant');
  });
});

describe('a visit whose appointment was cancelled (criterion 4)', () => {
  it('stays readable with its note and the appointment’s state', async () => {
    const kept = await inRoom(w, doctor, '10:00');
    noted(await saveOf(w, doctor.cookie, kept.visitId, [section('plan', 'راحة')]));
    await cancelDirectly(w.clinic.clinicId, kept.appointmentId);
    const body = visited(await visitOf(w, doctor.cookie, kept.visitId));
    expect(body.appointment?.state).toBe('cancelled');
    expect(textOf(body, 'plan')).toBe('راحة');
    expect(body.empty).toBe(false);
  });
});

describe('a support session (criterion 28, OD-245)', () => {
  it('reads the visit marked, without actions, audited with its grant, and writes nothing', async () => {
    const { grantId, tab } = await supportTabOn(w.world, w.clinic);
    const before = (await views()).length;
    const body = visited(await visitOf(w, tab, visit.visitId));
    expect(body.supportSession).toBe(true);
    expect([body.own, body.allowed]).toEqual([false, []]);
    const rows = await views();
    expect(rows).toHaveLength(before + 1);
    expect(rows.at(-1)?.data).toMatchObject({ visitId: visit.visitId, grantId });
    const save = await saveOf(w, tab, visit.visitId, [section('plan', 'لا')]);
    expect([save.statusCode, errorOf(save).code]).toEqual([403, 'support_read_only']);
    const open = await openOf(w, tab, {
      patientId: visit.patientId,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    });
    expect([open.statusCode, errorOf(open).code]).toEqual([403, 'support_read_only']);
  });

  it('the chart’s read log lists the clinical openings, support ones marked', async () => {
    const log = await readPage(w.world, w.owner, visit.patientId);
    const rows = (await views()).filter((r) => r.targetId === visit.patientId);
    const summaries = await viewRows(w.clinic, visit.patientId);
    expect(log.total).toBe(rows.length + summaries.length);
    expect(log.supportTotal).toBe(1);
    expect(log.reads[0]).toMatchObject({ support: true });
    expect(log.reads.some((r) => r.roles.includes('assistant'))).toBe(true);
  });
});

describe('«مرضاي فقط» (A-03 criterion 11)', () => {
  it('hides the visit of a chart the doctor does not treat', async () => {
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      expect((await visitOf(w, other.cookie, visit.visitId)).statusCode).toBe(404);
      expect(visited(await visitOf(w, doctor.cookie, visit.visitId)).id).toBe(visit.visitId);
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
  });
});
