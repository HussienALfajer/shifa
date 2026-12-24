// Spec A-07 criteria 1–4, 28, 30 (slice A-07-02; contract row «الزيارة» Open): a visit opens by
// itself, in the queue move's transaction, when «التالي», a chosen call or a reopen puts the patient
// in the room; back to waiting and in again finds the same visit; «انتهى» leaves it a draft. The
// doctor opens «زيارة بدون موعد» for today, themselves and a branch they hold. One visit per
// appointment; opening adds the treating doctor and writes `clinical.visit_opened` (ids only). A
// repeated command opens nothing more; its id used for another write is refused.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId, memberWith } from '../appointments/support.ts';
import { snapshot } from '../offline/support.ts';
import { merged } from '../patients/merge-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import {
  backOf,
  callEntryOf,
  called,
  carded,
  mine,
  mineOf,
  nextOf,
  reopenOf,
  undoOf,
} from '../queue/call-support.ts';
import {
  arrived,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { createType } from '../scheduling/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  clinicalAudit,
  commandRow,
  inRoom,
  openOf,
  queueOf,
  treating,
  visited,
  visitsOf,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let blind: Member;
let assistant: Member;
/** A doctor of the second branch only. */
let visiting: Member;
let elsewhere = '';

beforeAll(async () => {
  w = await dayWorld(2026_12_70);
  doctor = await w.doctor();
  other = await w.doctor();
  blind = {
    ...(await memberWith(w.world, w.clinic, 'doctor', [
      { key: 'clinical.notes.view', granted: false },
    ])),
    userId: '',
  };
  w.cookies.add(blind.cookie);
  elsewhere = await addBranch(w.clinic.clinicId, 'فرع التجربة');
  visiting = await activeMember(w.world, w.clinic, [{ role: 'doctor', branchId: elsewhere }]);
  w.cookies.add(visiting.cookie);
  assistant = await w.member('assistant');
  await moveTo(w, '08:40');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const all = () => visitsOf(w.clinic.clinicId);

describe('a visit opens by itself (criterion 2)', () => {
  let a = '';
  let b = '';

  it('«التالي» opens a draft for the doctor, branch and type of the appointment', async () => {
    a = (await slotAt(w, doctor.membershipId, '09:00')).id;
    b = (await slotAt(w, doctor.membershipId, '09:10')).id;
    await arrived(w, a);
    await arrived(w, b);
    expect(await all()).toEqual([]);
    const { queueId } = await queueOf(w, doctor);
    called(await nextOf(w, w.desk.cookie, queueId));
    const rows = await all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      appointmentId: a,
      doctorMemberId: doctor.membershipId,
      branchId: w.clinic.branchId,
      typeId: w.typeId,
      state: 'draft',
      templateUrl: 'shifa:core/visit-note',
      templateVersion: 1,
      version: 1,
    });
    expect(await treating(rows[0]?.patientId ?? '')).toContain(doctor.membershipId);
    const audit = await clinicalAudit(w.clinic.clinicId, 'clinical.visit_opened');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actorId: w.desk.userId, targetId: rows[0]?.id });
    expect(audit[0]?.data).toEqual({
      patientId: rows[0]?.patientId,
      appointmentId: a,
      branchId: w.clinic.branchId,
      doctorMemberId: doctor.membershipId,
    });
  });

  it('«تراجع» and calling again find the same visit', async () => {
    const [before] = await all();
    const { queueId } = await queueOf(w, doctor);
    const next = called(await nextOf(w, w.desk.cookie, queueId));
    expect(await all()).toHaveLength(2);
    carded(await undoOf(w, w.desk.cookie, next.call?.callId ?? ''));
    expect((await queueOf(w, doctor)).inRoom?.appointmentId).toBe(a);
    expect(await all()).toHaveLength(2);
    expect((await visitsOf(w.clinic.clinicId, a))[0]).toEqual(before);
  });

  it('«أعِده للانتظار» keeps the visit; the next call reuses it', async () => {
    const [before] = await visitsOf(w.clinic.clinicId, a);
    carded(await backOf(w, w.desk.cookie, a));
    const card = await queueOf(w, doctor);
    called(await callEntryOf(w, w.desk.cookie, a, card.version));
    expect(await visitsOf(w.clinic.clinicId, a)).toEqual([before]);
  });

  it('«انتهى» does not sign: the draft stays, and a reopen finds it (criterion 30)', async () => {
    const { queueId } = await queueOf(w, doctor);
    called(await nextOf(w, w.desk.cookie, queueId)); // a done, b in
    called(await nextOf(w, w.desk.cookie, queueId)); // b done, nobody in
    const drafts = await all();
    expect(drafts.map((v) => v.state)).toEqual(['draft', 'draft']);
    carded(await reopenOf(w, w.desk.cookie, a));
    expect(await all()).toHaveLength(2);
    expect((await queueOf(w, doctor)).inRoom?.appointmentId).toBe(a);
  });

  it('the queue card carries the visit for who reads notes, not for reception', async () => {
    const [row] = await visitsOf(w.clinic.clinicId, a);
    const board = await today(w, doctor.cookie);
    const card = board.cards.find((c) => c.doctor.memberId === doctor.membershipId);
    expect(card?.inRoom?.visit).toEqual({ id: row?.id, state: 'draft', hasVitals: false });
    expect((await queueOf(w, doctor)).inRoom).not.toHaveProperty('visit');
  });

  it('so do «التالي»’s answer, «دوري» and the offline copy', async () => {
    const seen = { state: 'draft', hasVitals: false };
    const { queueId } = await queueOf(w, doctor);
    const times = ['09:20', '09:30', '09:50'];
    const callers = [doctor, assistant, w.desk];
    for (const [i, caller] of callers.entries()) {
      const { id } = await slotAt(w, doctor.membershipId, times[i] ?? '');
      await arrived(w, id);
      const entry = called(await nextOf(w, caller.cookie, queueId)).card.inRoom;
      expect(entry?.appointmentId).toBe(id);
      if (caller === w.desk) expect(entry).not.toHaveProperty('visit');
      else expect(entry?.visit).toMatchObject(seen);
    }
    expect(mine(await mineOf(w, doctor.cookie)).card?.inRoom?.visit).toMatchObject(seen);
    const inRoomOf = async (cookie: string) =>
      (await snapshot(w, cookie)).cards.find((c) => c.doctor.memberId === doctor.membershipId)
        ?.inRoom;
    expect((await inRoomOf(assistant.cookie))?.visit).toMatchObject(seen);
    expect(await inRoomOf(w.desk.cookie)).not.toHaveProperty('visit');
  });
});

describe('opening by request', () => {
  it('answers the appointment’s visit, never a second', async () => {
    const { appointmentId, patientId, visitId } = await inRoom(w, doctor, '09:40');
    const body = { appointmentId, patientId, branchId: w.clinic.branchId };
    const res = await Promise.all([openOf(w, doctor.cookie, body), openOf(w, doctor.cookie, body)]);
    expect(res.map((r) => visited(r).id)).toEqual([visitId, visitId]);
    expect(await visitsOf(w.clinic.clinicId, appointmentId)).toHaveLength(1);
  });

  it('refuses an appointment not in the room, another doctor’s, and a wrong chart', async () => {
    const booking = await slotAt(w, doctor.membershipId, '10:00');
    const row = { patientId: booking.patient.id, branchId: w.clinic.branchId };
    const early = await openOf(w, doctor.cookie, { ...row, appointmentId: booking.id });
    expect(early.statusCode).toBe(400);
    expect(early.json()).toMatchObject({
      error: { details: [{ reason: 'appointment_not_in_room' }] },
    });
    const theirs = await openOf(w, other.cookie, { ...row, appointmentId: booking.id });
    expect(theirs.statusCode).toBe(404);
    const wrong = await openOf(w, doctor.cookie, {
      ...row,
      patientId: await chartId(w.world, w.clinic),
      appointmentId: booking.id,
    });
    expect(wrong.statusCode).toBe(404);
    expect(await visitsOf(w.clinic.clinicId, booking.id)).toEqual([]);
  });

  it('opens «زيارة بدون موعد» as its doctor, several for one chart', async () => {
    const patientId = await chartId(w.world, w.clinic);
    const body = { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId };
    const first = visited(await openOf(w, doctor.cookie, body));
    expect(first).toMatchObject({
      appointment: null,
      reasonForVisit: null,
      state: 'draft',
      empty: true,
      doctor: { memberId: doctor.membershipId, active: true },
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
    });
    const second = visited(await openOf(w, other.cookie, body));
    expect(second.id).not.toBe(first.id);
    expect((await treating(patientId)).sort()).toEqual(
      expect.arrayContaining([doctor.membershipId, other.membershipId]),
    );
  });

  it('requires a type without an appointment, one this doctor offers', async () => {
    const patientId = await chartId(w.world, w.clinic);
    const none = await openOf(w, doctor.cookie, { patientId, branchId: w.clinic.branchId });
    expect(none.statusCode).toBe(400);
    expect(none.json()).toMatchObject({ error: { details: [{ reason: 'visit_type_required' }] } });
    const unknown = await openOf(w, doctor.cookie, {
      patientId,
      visitTypeId: randomUUID(),
      branchId: w.clinic.branchId,
    });
    expect(unknown.statusCode).toBe(404);
    const theirs = await createType(w.world.app, w.owner, { doctorIds: [other.membershipId] });
    const res = await openOf(w, doctor.cookie, {
      patientId,
      visitTypeId: theirs.id,
      branchId: w.clinic.branchId,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({
      error: { details: [{ path: 'body.visitTypeId', reason: 'not_offered' }] },
    });
  });

  it('hides a chart outside «my patients only» and one merged away', async () => {
    const body = { visitTypeId: w.typeId, branchId: w.clinic.branchId };
    const patientId = await chartId(w.world, w.clinic);
    await setMyPatientsOnly(w.world, w.clinic, true);
    const hidden = await openOf(w, doctor.cookie, { ...body, patientId });
    await setMyPatientsOnly(w.world, w.clinic, false);
    expect(hidden.statusCode).toBe(404);
    await merged(w.world, w.owner, await chartId(w.world, w.clinic), patientId);
    expect((await openOf(w, doctor.cookie, { ...body, patientId })).statusCode).toBe(404);
  });

  it('answers a repeated command with the same visit and refuses its id elsewhere', async () => {
    const commandId = randomUUID();
    const patientId = await chartId(w.world, w.clinic);
    const body = { commandId, patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId };
    const first = visited(await openOf(w, doctor.cookie, body));
    const count = (await all()).length;
    expect(visited(await openOf(w, doctor.cookie, body)).id).toBe(first.id);
    expect(await all()).toHaveLength(count);
    expect(await commandRow(commandId)).toHaveLength(1);
    const taken = await openOf(w, other.cookie, body);
    expect([taken.statusCode, errorOf(taken).code]).toEqual([409, 'command_id_taken']);
    // The same id for another patient is another write.
    const another = await openOf(w, doctor.cookie, {
      ...body,
      patientId: await chartId(w.world, w.clinic),
    });
    expect([another.statusCode, errorOf(another).code]).toEqual([409, 'command_id_taken']);
  });

  it('is for a doctor of the branch who reads notes', async () => {
    const patientId = await chartId(w.world, w.clinic);
    const body = { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId };
    for (const cookie of [w.desk.cookie, w.owner, blind.cookie]) {
      const res = await openOf(w, cookie, body);
      expect([res.statusCode, errorOf(res).code]).toEqual([403, 'forbidden']);
    }
    const unknown = await openOf(w, doctor.cookie, { ...body, branchId: randomUUID() });
    expect(unknown.statusCode).toBe(404);
    const away = await openOf(w, visiting.cookie, body);
    expect([away.statusCode, errorOf(away).code]).toEqual([403, 'branch_not_held']);
    // A tenant-wide doctor holds every branch.
    expect((await openOf(w, doctor.cookie, { ...body, branchId: elsewhere })).statusCode).toBe(200);
  });
});
