// Spec A-11b criteria 22, 23 and its Permissions (slice A-11b-03; contract row `A11bRelease`): a
// file of the chart is shown to the patient only by a doctor who treats them, and leaves with the
// chart's own hiding of it.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { archive, registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { addBranch, useMemberLink } from '../team/support.ts';
import { attached, attachNow, hideOf, restoreOf } from './attachments-support.ts';
import { enableList } from './diagnoses-support.ts';
import { type Body, refused, visitFor } from './prescriptions-support.ts';
import {
  APP_SINCE,
  issuedOn,
  paperOf,
  released,
  releaseOf,
  setRaw,
  versionsOf,
} from './releases-support.ts';

let garage: TestGarage;
let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2027_04_13, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
    storage: garage.config,
    patientAppSince: APP_SINCE,
  });
  await enableList('drugs', '2026.1');
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const code = (res: Parameters<typeof refused>[0]) => {
  const { status, code: name } = refused(res);
  return [status, name];
};
const set = (id: string, shown: boolean, version: number, m = doctor, body: Body = {}) =>
  setRaw(w, m.cookie, 'attachments', id, shown, version, body);
/** A file on the chart of a visit of the doctor's. */
const filed = async () => {
  const { patientId, visitId } = await visitFor(w, doctor);
  return { patientId, visitId, id: (await attachNow(w, doctor.cookie, patientId)).id };
};
const seen = async (visitId: string, m = doctor) =>
  (await releaseOf(w, m.cookie, visitId)).attachments.map((a) => [
    a.id,
    a.release.state,
    a.release.allowed,
  ]);

describe('a file of the chart', () => {
  it('never appears by itself; its doctor shows it and takes it back', async () => {
    const { id, visitId } = await filed();
    expect(await seen(visitId)).toEqual([[id, 'hidden', ['show']]]);
    expect(await versionsOf(id)).toEqual([]);
    expect(released(await set(id, false, 0)).version).toBe(0);
    const commandId = randomUUID();
    const shown = released(await set(id, true, 0, doctor, { commandId }));
    expect(shown).toMatchObject({ state: 'waiting_account', how: 'by_doctor', version: 1 });
    expect(released(await set(id, true, 0, doctor, { commandId }))).toEqual(shown);
    expect(code(await set(id, false, 0))).toEqual([409, 'stale']);
    expect(await seen(visitId)).toEqual([[id, 'waiting_account', ['hide']]]);
    expect(released(await set(id, false, 1))).toMatchObject({ state: 'withdrawn', version: 2 });
  });

  it('is changed by who treats the patient alone', async () => {
    const { id, visitId, patientId } = await filed();
    expect(await seen(visitId, other)).toEqual([[id, 'hidden', []]]);
    for (const m of [other, assistant, w.desk]) {
      expect(code(await set(id, true, 0, m))).toEqual([403, 'forbidden']);
    }
    expect(code(await set(randomUUID(), true, 0))).toEqual([404, 'not_found']);
    // A visit of their own makes them one of the patient's doctors.
    await visitFor(w, other, patientId);
    expect(released(await set(id, true, 0, other)).version).toBe(1);
  });

  it('hidden in the chart, leaves the app; restored, it waits for the doctor again', async () => {
    const { id, visitId } = await filed();
    released(await set(id, true, 0));
    expect((await hideOf(w, doctor.cookie, id)).statusCode).toBe(200);
    expect(await seen(visitId)).toEqual([]);
    expect(code(await set(id, true, 2))).toEqual([409, 'file_hidden']);
    attached(await restoreOf(w, doctor.cookie, id));
    expect(await seen(visitId)).toEqual([[id, 'withdrawn', ['show']]]);
    expect((await versionsOf(id)).map((v) => v.state)).toEqual(['shown', 'withdrawn']);
    // One nobody saw is hidden in the chart without a word here.
    const quiet = await filed();
    expect((await hideOf(w, doctor.cookie, quiet.id)).statusCode).toBe(200);
    expect(await versionsOf(quiet.id)).toEqual([]);
  });

  it('of an archived chart is taken back, and no other is shown', async () => {
    const chart = await registered(w.world, w.owner);
    const { visitId } = await visitFor(w, doctor, chart.id);
    const { id } = await attachNow(w, doctor.cookie, chart.id);
    released(await set(id, true, 0));
    const { statusCode } = await archive(w.world, w.owner, chart.id, chart.updatedAt);
    expect(statusCode).toBe(200);
    expect(await seen(visitId)).toEqual([[id, 'waiting_account', ['hide']]]);
    expect(code(await set(id, false, 1, other))).toEqual([403, 'forbidden']);
    expect(released(await set(id, false, 1))).toMatchObject({ state: 'withdrawn', allowed: [] });
    expect(code(await set(id, true, 2))).toEqual([409, 'patient_archived']);
    expect(await seen(visitId)).toEqual([[id, 'withdrawn', []]]);
  });

  it('is not listed to who reads the visit and not the chart, unless it is the visit’s', async () => {
    const { visitId, patientId, id } = await filed();
    const own = await attachNow(w, doctor.cookie, patientId, { visitId });
    const old = await paperOf(w, doctor.cookie, visitId);
    await issuedOn(old.id, '2025-11-05');
    const next = await visitFor(w, doctor, patientId);
    const roles = [
      { role: 'assistant', branchId: w.clinic.branchId },
      { role: 'doctor', branchId: await addBranch(w.clinic.clinicId) },
    ];
    const invited = { name: 'موظف تجريبي', phone: w.world.phone(), roles, permissions: [] };
    const added = await post(w.world.app, '/team/members', invited, w.owner);
    expect(added.statusCode, added.body).toBe(201);
    const { url } = added.json<{ link: { url: string } }>().link;
    const cookie = await useMemberLink(w.world.app, url);
    const { clinicId, branchId } = w.clinic;
    const at = await post(w.world.app, '/me/switch', { tenantId: clinicId, branchId }, cookie);
    expect(at.statusCode, at.body).toBe(200);
    const reads = async () => {
      const first = await releaseOf(w, cookie, visitId);
      const { older } = await releaseOf(w, cookie, next.visitId);
      return [first.documents, first.attachments, older].map((list) => list.map((l) => l.id));
    };
    const [papers, files, older] = await reads();
    expect([papers, new Set(files), older]).toEqual([[old.id], new Set([id, own.id]), [old.id]]);
    // «مرضاي فقط»: as a doctor elsewhere the chart is not theirs; as this branch's assistant they
    // read its visits.
    await setMyPatientsOnly(w.world, w.clinic, true);
    expect(await reads()).toEqual([[old.id], [own.id], []]);
    await setMyPatientsOnly(w.world, w.clinic, false);
  });
});
