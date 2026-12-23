// Spec A-07 criteria 2, 8–10, 28, 43–45 (slice A-07-03; contract rows «العلامات الحيوية»): the
// assistant records vitals before or during the visit; the first set of an arrived appointment opens
// it; several sets per visit; values outside the limits, of another scale or a time that cannot be
// refused; BMI and the marks are the server's; sets kept offline arrive late with their real time;
// a repeated command writes nothing (vitals-context.test.ts has the dialog's context and merges).
import { randomUUID } from 'node:crypto';
import { RANGED_VITALS, VITALS } from '@shifa/clinical-templates';
import { RangedVital, VitalName, VitalValuesInput } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { registered } from '../patients/support.ts';
import { called as calledIn, nextOf } from '../queue/call-support.ts';
import {
  arrived,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  slotAt,
} from '../queue/support.ts';
import { outboxCursor } from '../realtime/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  clinicalAudit,
  commandRow,
  inRoom,
  openOf,
  queueOf,
  signDirectly,
  treating,
  visited,
  visitOf,
  visitsOf,
} from './support.ts';
import {
  contextOf,
  contextual,
  recorded,
  recordOf,
  valuesWith,
  vitalRows,
} from './vitals-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;
let elsewhere: Member;
let accountant: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_75);
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  accountant = await w.member('accountant');
  const branchId = await addBranch(w.clinic.clinicId, 'فرع بعيد');
  elsewhere = await activeMember(w.world, w.clinic, [{ role: 'assistant', branchId }]);
  w.cookies.add(elsewhere.cookie);
  // The clock stays at the real time: a support grant is checked against the database's.
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

/** An arrived patient of `doctor`, not called in yet. */
async function waiting(time: string) {
  const booking = await slotAt(w, doctor.membershipId, time);
  await arrived(w, booking.id);
  return { appointmentId: booking.id, patientId: booking.patient.id };
}

/** A visit without an appointment, of `patientId` or a new adult chart. */
async function direct(patientId?: string) {
  const id = patientId ?? (await chartId(w.world, w.clinic));
  const visit = visited(
    await openOf(w, doctor.cookie, {
      patientId: id,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
  return { patientId: id, visitId: visit.id };
}

const audit = () => clinicalAudit(w.clinic.clinicId, 'clinical.vitals_recorded');

describe('the lists', () => {
  it('of the contracts are the engine’s', () => {
    expect(VitalName.options).toEqual([...VITALS]);
    expect(RangedVital.options).toEqual([...RANGED_VITALS]);
    expect(VitalValuesInput.safeParse({}).success).toBe(false);
  });
});

describe('recording by the assistant (criteria 2, 8, 10)', () => {
  it('opens the visit of a waiting patient, and «دخل عند الطبيب» finds it', async () => {
    const { appointmentId, patientId } = await waiting('09:00');
    expect(await visitsOf(w.clinic.clinicId, appointmentId)).toEqual([]);
    const values = { systolic: '128', diastolic: '82', pulse: '76', temperature: '37' };
    const { visitId, set } = recorded(
      await recordOf(w, assistant.cookie, { appointmentId, patientId, values }),
    );
    const [visit] = await visitsOf(w.clinic.clinicId, appointmentId);
    expect(visit).toMatchObject({
      id: visitId,
      state: 'draft',
      doctorMemberId: doctor.membershipId,
      createdBy: assistant.userId,
    });
    expect(await treating(patientId)).toContain(doctor.membershipId);
    expect(set).toMatchObject({
      recordedBy: { memberId: assistant.membershipId },
      values: valuesWith({ ...values, temperature: '37.0' }),
      bmi: null,
      marks: {
        systolic: 'normal',
        diastolic: 'normal',
        pulse: 'normal',
        temperature: 'normal',
        spo2: null,
        bmi: null,
      },
      rangeSet: { source: 'platform', version: '2026.1' },
      syncedLate: false,
      version: 1,
    });
    const rows = (await audit()).filter((r) => r.targetId === visitId);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.actorId).toBe(assistant.userId);
    // Which vitals, never a value.
    expect(rows[0]?.data).toEqual({
      patientId,
      vitalSetId: set.id,
      version: 1,
      vitals: ['systolic', 'diastolic', 'pulse', 'temperature'],
    });
    const { queueId } = await queueOf(w, doctor);
    const { card } = calledIn(await nextOf(w, assistant.cookie, queueId));
    expect(card.inRoom).toMatchObject({
      appointmentId,
      visit: { id: visitId, state: 'draft', hasVitals: true },
    });
    expect(await visitsOf(w.clinic.clinicId, appointmentId)).toHaveLength(1);
  });

  it('keeps several sets of one visit, newest first, each with who took it', async () => {
    const { visitId, patientId, appointmentId } = await inRoom(w, doctor, '09:10');
    const { queueId } = await queueOf(w, doctor);
    const outbox = outboxCursor(w.clinic.clinicId);
    const moves = async () =>
      (await outbox.fresh()).filter((r) => r.payload['queueId'] === queueId).length;
    await moves();
    const first = recorded(
      await recordOf(w, assistant.cookie, { visitId, patientId, values: { pulse: '101' } }),
    );
    // The queue card says «قيست العلامات» from the first set on: its queue moves once.
    expect(await moves()).toBe(1);
    w.clock.advanceBy(60_000);
    const second = recorded(
      await recordOf(w, doctor.cookie, { appointmentId, patientId, values: { pulse: '59' } }),
    );
    expect(await moves()).toBe(0);
    expect(second.visitId).toBe(visitId);
    expect([first.set.marks.pulse, second.set.marks.pulse]).toEqual(['high', 'low']);
    const body = visited(await visitOf(w, doctor.cookie, visitId));
    expect(body.vitals).toEqual([second.set, first.set]);
    expect(body.vitals.map((s) => s.recordedBy.memberId)).toEqual([
      doctor.membershipId,
      assistant.membershipId,
    ]);
    expect(body.empty).toBe(false);
    // Opened at 1, then one step per set.
    expect(body.version).toBe(3);
  });

  it('is not for a patient who has not arrived, nor for a wrong chart', async () => {
    const booking = await slotAt(w, doctor.membershipId, '09:20');
    const body = { appointmentId: booking.id, values: { pulse: '70' } };
    const early = await recordOf(w, assistant.cookie, { ...body, patientId: booking.patient.id });
    expect(early.statusCode).toBe(400);
    expect(errorOf(early).details).toEqual([
      { path: 'body.appointmentId', code: 'custom', reason: 'appointment_not_arrived' },
    ]);
    await arrived(w, booking.id);
    const wrong = await recordOf(w, assistant.cookie, {
      ...body,
      patientId: await chartId(w.world, w.clinic),
    });
    expect(wrong.statusCode).toBe(404);
    expect(await visitsOf(w.clinic.clinicId, booking.id)).toEqual([]);
  });

  it('names a visit or an appointment, never both or none', async () => {
    const { visitId, patientId } = await direct();
    for (const target of [{}, { visitId, appointmentId: randomUUID() }]) {
      const res = await recordOf(w, assistant.cookie, {
        ...target,
        patientId,
        values: { pulse: '70' },
      });
      expect(errorOf(res).details).toEqual([
        { path: 'body.visitId', code: 'custom', reason: 'visit_or_appointment' },
      ]);
    }
  });
});

describe('who records', () => {
  it('a member with the permission in the visit’s branch, never a support session', async () => {
    const { visitId, patientId } = await direct();
    const body = { visitId, patientId, values: { pulse: '70' } };
    for (const cookie of [w.owner, w.desk.cookie, accountant.cookie]) {
      expect((await recordOf(w, cookie, body)).statusCode).toBe(403);
      expect((await contextOf(w, cookie, patientId)).statusCode).toBe(403);
    }
    expect((await recordOf(w, elsewhere.cookie, body)).statusCode).toBe(404);
    expect((await contextOf(w, elsewhere.cookie, patientId, visitId)).statusCode).toBe(404);
    const { tab } = await supportTabOn(w.world, w.clinic);
    const support = await recordOf(w, tab, body);
    expect([support.statusCode, errorOf(support).code]).toEqual([403, 'support_read_only']);
    expect((await contextOf(w, tab, patientId)).statusCode).toBe(403);
    expect(await vitalRows(visitId)).toEqual([]);
    // Not only the doctor's own visit.
    expect((await recordOf(w, other.cookie, body)).statusCode).toBe(200);
  });

  it('only on charts they see when the clinic shows doctors their patients only', async () => {
    const { visitId, patientId } = await direct();
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      const body = { visitId, patientId, values: { pulse: '70' } };
      expect((await recordOf(w, other.cookie, body)).statusCode).toBe(404);
      expect((await contextOf(w, other.cookie, patientId)).statusCode).toBe(404);
      expect((await recordOf(w, assistant.cookie, body)).statusCode).toBe(200);
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
  });
});

describe('the values (criteria 8, 9, 44)', () => {
  it('outside the limits are refused with the limits, and nothing is opened', async () => {
    const { appointmentId, patientId } = await waiting('09:30');
    const res = await recordOf(w, assistant.cookie, {
      appointmentId,
      patientId,
      values: { temperature: '3.7', systolic: '1200', pulse: '70' },
    });
    expect([res.statusCode, errorOf(res).code]).toEqual([400, 'vital_implausible']);
    expect(errorOf(res).fields).toEqual([
      { name: 'systolic', min: '40', max: '300' },
      { name: 'temperature', min: '25.0', max: '45.0' },
    ]);
    expect(res.body).not.toContain('1200');
    expect(await visitsOf(w.clinic.clinicId, appointmentId)).toEqual([]);
  });

  it('of another scale, or a systolic not above the diastolic, are refused', async () => {
    const { visitId, patientId } = await direct();
    const problems = async (values: Record<string, string>) =>
      errorOf(await recordOf(w, assistant.cookie, { visitId, patientId, values })).details;
    expect(await problems({ temperature: '36.65', pulse: '70.5' })).toEqual([
      { path: 'body.values.pulse', code: 'custom', reason: 'scale' },
      { path: 'body.values.temperature', code: 'custom', reason: 'scale' },
    ]);
    expect(await problems({ systolic: '80', diastolic: '80' })).toEqual([
      { path: 'body.values.systolic', code: 'custom', reason: 'systolic_not_above' },
    ]);
    expect(
      (await recordOf(w, assistant.cookie, { visitId, patientId, values: {} })).statusCode,
    ).toBe(400);
    expect(await vitalRows(visitId)).toEqual([]);
  });

  it('give an adult a BMI with its category and mark', async () => {
    const { visitId, patientId } = await direct();
    const { set } = recorded(
      await recordOf(w, assistant.cookie, {
        visitId,
        patientId,
        values: { weight: '64', height: '160' },
      }),
    );
    expect(set.bmi).toEqual({ value: '25.0', formulaVersion: 1, category: 'overweight' });
    expect(set.marks.bmi).toBe('high');
    // One value alone gives none.
    const alone = await recordOf(w, assistant.cookie, {
      visitId,
      patientId,
      values: { weight: '64' },
    });
    expect(recorded(alone).set.bmi).toBeNull();
  });

  it('give a child a BMI without a category, and no mark before the advisor’s ranges', async () => {
    const child = await registered(w.world, w.owner, {
      birthDate: undefined,
      age: { value: 7, unit: 'years' },
    });
    const { visitId, patientId } = await direct(child.id);
    const { set } = recorded(
      await recordOf(w, assistant.cookie, {
        visitId,
        patientId,
        values: { weight: '22.5', height: '121', pulse: '140' },
      }),
    );
    expect(set.bmi).toEqual({ value: '15.4', formulaVersion: 1, category: null });
    expect([set.marks.bmi, set.marks.pulse]).toEqual(['unclassified', 'unclassified']);
    const context = contextual(await contextOf(w, assistant.cookie, patientId, visitId));
    expect(context.ageBand).toBe('child');
    expect(context.ranges.map((r) => [r.vital, r.low, r.source])).toEqual([
      ['systolic', null, 'pending_review'],
      ['diastolic', null, 'pending_review'],
      ['pulse', null, 'pending_review'],
      ['temperature', null, 'pending_review'],
      ['spo2', null, 'pending_review'],
      ['bmi', null, 'not_classified'],
    ]);
  });
});

describe('the time measured, offline and again', () => {
  it('is not ahead of now nor before the visit’s day', async () => {
    const { visitId, patientId } = await direct();
    const now = w.clock.now().getTime();
    for (const [offset, status] of [
      [6 * 60_000, 400],
      [-48 * 3_600_000, 400],
      [4 * 60_000, 200],
    ] as const) {
      const res = await recordOf(w, assistant.cookie, {
        visitId,
        patientId,
        takenAt: new Date(now + offset).toISOString(),
        values: { pulse: '70' },
      });
      expect(res.statusCode).toBe(status);
      if (status === 400) {
        expect(errorOf(res).details).toEqual([
          { path: 'body.takenAt', code: 'custom', reason: 'taken_at' },
        ]);
      }
    }
  });

  it('a set kept offline is marked late, keeps its time, and a replay writes nothing', async () => {
    const { visitId, patientId } = await direct();
    const takenAt = w.clock.now().toISOString();
    w.clock.advanceBy(3 * 60_000);
    const body = {
      commandId: randomUUID(),
      deviceTime: takenAt,
      takenAt,
      visitId,
      patientId,
      values: { spo2: '97' },
    };
    const first = recorded(await recordOf(w, assistant.cookie, body));
    expect(first.set).toMatchObject({ syncedLate: true, takenAt });
    const before = (await audit()).length;
    // Sent again, the device's time may have moved on.
    const again = await recordOf(w, assistant.cookie, {
      ...body,
      deviceTime: w.clock.now().toISOString(),
    });
    expect(recorded(again)).toEqual(first);
    expect(await vitalRows(visitId)).toHaveLength(1);
    expect(await audit()).toHaveLength(before);
    const [command] = await commandRow(body.commandId);
    expect(command).toMatchObject({ kind: 'vitals_record', targetId: first.set.id });
    expect(JSON.stringify(command)).not.toContain('"97"');
    for (const res of [
      await recordOf(w, assistant.cookie, { ...body, values: { spo2: '96' } }),
      await recordOf(w, doctor.cookie, body),
    ]) {
      expect([res.statusCode, errorOf(res).code]).toEqual([409, 'command_id_taken']);
    }
  });

  it('is refused once the visit is signed', async () => {
    const { visitId, patientId } = await direct();
    await signDirectly(visitId);
    const res = await recordOf(w, assistant.cookie, {
      visitId,
      patientId,
      values: { pulse: '70' },
    });
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'visit_signed']);
  });
});
