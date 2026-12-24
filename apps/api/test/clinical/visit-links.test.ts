// Slice A-07-02's edges with other modules (spec A-07 criteria 1, 28, 31; A-03 criterion 8): the
// staff realtime token names the channels of the open visits the member may read and no other; a
// chart merge moves the visits to the kept chart, notes as written; an empty draft follows an
// appointment that moved to another doctor, a written one stays its author's.
import { randomUUID } from 'node:crypto';
import { RealtimeToken } from '@shifa/contracts';
import { appointment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { chartId } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { backOf, callEntryOf, called, carded } from '../queue/call-support.ts';
import {
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  get,
  type Member,
  moveTo,
} from '../queue/support.ts';
import { outboxOf, staffChannel } from '../realtime/support.ts';
import { addOf, changeOf, diagnosed, removeOf, typed } from './diagnoses-support.ts';
import { bookOf, followUpBody } from './extras-support.ts';
import {
  clinicalAudit,
  inRoom,
  noted,
  queueOf,
  saveOf,
  section,
  textOf,
  visited,
  visitOf,
  visitsOf,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_73, {
    realtime: {
      config: {
        apiUrl: 'http://127.0.0.1:9',
        apiKey: 'test-only-api-key',
        tokenSecret: 'test-only-token-secret-of-32-characters',
        wsPath: '/connection/websocket',
      },
    },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  await moveTo(w, '08:40');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tokenOf = (cookie: string, visitIds: string) =>
  get(w.world.app, `/realtime/token?visitIds=${visitIds}`, cookie);
const channelsOf = async (cookie: string, visitIds: string) => {
  const res = await tokenOf(cookie, visitIds);
  if (res.statusCode !== 200) throw new Error(`token: ${String(res.statusCode)} ${res.body}`);
  return RealtimeToken.parse(res.json()).channels;
};

describe('the realtime token’s visits', () => {
  it('adds the channels of the visits the member may read', async () => {
    const { visitId } = await inRoom(w, doctor, '09:00');
    const branch = staffChannel(w.clinic.clinicId, w.clinic.branchId);
    const channel = `clinical:${w.clinic.clinicId}:${visitId}`;
    const views = (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).length;
    // Every member also holds the channel of their own membership (A-09-02).
    const own: unknown = expect.stringMatching(
      new RegExp(`^member:${w.clinic.clinicId}:[0-9a-f-]{36}$`),
    );
    expect(await channelsOf(doctor.cookie, `${visitId},${visitId},${randomUUID()}`)).toEqual([
      branch,
      channel,
      own,
    ]);
    // Reception does not read notes: no visit.
    expect(await channelsOf(w.desk.cookie, visitId)).toEqual([branch, own]);
    await setMyPatientsOnly(w.world, w.clinic, true);
    expect(await channelsOf(other.cookie, visitId)).toEqual([branch, own]);
    await setMyPatientsOnly(w.world, w.clinic, false);
    expect(await channelsOf(other.cookie, visitId)).toEqual([branch, channel, own]);
    // A channel carries ids and versions: no read of the chart.
    expect(await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).toHaveLength(views);
  });

  it('refuses more than five visits and anything but ids', async () => {
    const six = Array.from({ length: 6 }, () => randomUUID()).join(',');
    for (const list of [six, 'x', `${randomUUID()};`]) {
      const res = await tokenOf(doctor.cookie, list);
      expect([res.statusCode, errorOf(res).code]).toEqual([400, 'validation_failed']);
    }
  });
});

describe('a diagnosis added, changed and removed (A-07-04)', () => {
  it('tells the visit’s open screens each time', async () => {
    const v = await inRoom(w, doctor, '11:40');
    const versions = async () =>
      (await outboxOf(w.clinic.clinicId))
        .map((s) => s.payload as { kind: string; visitId?: string; version?: number })
        .filter((p) => p.kind === 'clinical.visit' && p.visitId === v.visitId)
        .map((p) => p.version);
    const before = await versions();
    const { version } = visited(await visitOf(w, doctor.cookie, v.visitId));
    const added = diagnosed(await addOf(w, doctor.cookie, v.visitId, typed('ربو')));
    const change = { expectVersion: added.version, certainty: 'provisional' };
    const changed = diagnosed(await changeOf(w, doctor.cookie, v.visitId, added.id, change));
    expect((await removeOf(w, doctor.cookie, v.visitId, changed)).statusCode).toBe(204);
    expect((await versions()).slice(before.length)).toEqual([
      version + 1,
      version + 2,
      version + 3,
    ]);
  });
});

describe('a chart merge', () => {
  it('moves the other chart’s visits to the kept chart, notes as written', async () => {
    const v = await inRoom(w, doctor, '09:20');
    noted(await saveOf(w, doctor.cookie, v.visitId, [section('plan', 'متابعة')]));
    const before = visited(await visitOf(w, doctor.cookie, v.visitId));
    const keep = await chartId(w.world, w.clinic);
    await merged(w.world, w.owner, keep, v.patientId);
    const after = visited(await visitOf(w, doctor.cookie, v.visitId));
    expect(after.patient.id).toBe(keep);
    expect(textOf(after, 'plan')).toBe('متابعة');
    expect(after.version).toBeGreaterThan(before.version);
    // Kept in the audit log (a merge cannot be undone), and an open screen is told.
    const moved = await clinicalAudit(w.clinic.clinicId, 'clinical.visit_moved');
    expect(moved.map((r) => [r.targetId, r.data])).toEqual([
      [v.visitId, { patientId: keep, fromPatientId: v.patientId }],
    ]);
    expect((await outboxOf(w.clinic.clinicId)).map((s) => s.payload)).toContainEqual({
      kind: 'clinical.visit',
      visitId: v.visitId,
      version: after.version,
    });
  });

  it('and a save at the same moment both finish', async () => {
    const v = await inRoom(w, doctor, '09:40');
    const keep = await chartId(w.world, w.clinic);
    const [save] = await Promise.all([
      saveOf(w, doctor.cookie, v.visitId, [section('plan', 'في اللحظة نفسها')]),
      merged(w.world, w.owner, keep, v.patientId),
    ]);
    noted(save);
    const after = visited(await visitOf(w, doctor.cookie, v.visitId));
    expect([after.patient.id, textOf(after, 'plan')]).toEqual([keep, 'في اللحظة نفسها']);
  });
});

describe('an appointment that moved to another doctor before returning to the room', () => {
  const moveToOther = async (id: string) => {
    carded(await backOf(w, w.desk.cookie, id));
    await superuserDb(workerDatabaseName())
      .update(appointment)
      .set({ memberId: other.membershipId })
      .where(eq(appointment.id, id));
    const { version } = await queueOf(w, other);
    called(await callEntryOf(w, w.desk.cookie, id, version));
    const [row] = await visitsOf(w.clinic.clinicId, id);
    return row;
  };

  it('takes its empty draft with it', async () => {
    const v = await inRoom(w, doctor, '10:00');
    const row = await moveToOther(v.appointmentId);
    expect(row).toMatchObject({ id: v.visitId, doctorMemberId: other.membershipId, version: 2 });
  });

  it('leaves a written draft with the doctor who wrote it', async () => {
    const v = await inRoom(w, doctor, '10:20');
    noted(await saveOf(w, doctor.cookie, v.visitId, [section('plan', 'كتبها الأول')]));
    const row = await moveToOther(v.appointmentId);
    expect(row).toMatchObject({ id: v.visitId, doctorMemberId: doctor.membershipId });
  });

  it('leaves a draft with only a diagnosis with the doctor who made it (A-07-04)', async () => {
    const v = await inRoom(w, doctor, '10:40');
    diagnosed(await addOf(w, doctor.cookie, v.visitId, typed('ألم الركبة')));
    const row = await moveToOther(v.appointmentId);
    expect(row).toMatchObject({ id: v.visitId, doctorMemberId: doctor.membershipId });
  });

  it('leaves a draft with only a follow-up with the doctor who booked it (A-07-06)', async () => {
    const v = await inRoom(w, doctor, '11:00');
    const { visitId, patientId } = v;
    const booking = { doctorId: doctor.membershipId, patientId, visitId };
    const day = addDays(DAY, 7);
    const booked = await bookOf(w, doctor.cookie, followUpBody(w, booking, day, '09:00'));
    expect(booked.statusCode, booked.body).toBe(201);
    const row = await moveToOther(v.appointmentId);
    expect(row).toMatchObject({ id: visitId, doctorMemberId: doctor.membershipId });
  });
});
