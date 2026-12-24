// Spec A-11b criteria 24, 53, 54 and its Permissions (slice A-11b-03; contract row `A11bRelease`): a
// file of the chart is shown to the patient only by a doctor who treats them, and leaves with the
// chart's own hiding of it.
import { randomUUID } from 'node:crypto';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { archive, registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { attached, attachNow, hideOf, restoreOf } from './attachments-support.ts';
import { type Body, refused, visitFor } from './prescriptions-support.ts';
import { APP_SINCE, released, releaseOf, setRaw, versionsOf } from './releases-support.ts';

let garage: TestGarage;
let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2027_04_13, { storage: garage.config, patientAppSince: APP_SINCE });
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

  it('of an archived chart stays as it is', async () => {
    const chart = await registered(w.world, w.owner);
    const { visitId } = await visitFor(w, doctor, chart.id);
    const { id } = await attachNow(w, doctor.cookie, chart.id);
    const { statusCode } = await archive(w.world, w.owner, chart.id, chart.updatedAt);
    expect(statusCode).toBe(200);
    expect(code(await set(id, true, 0))).toEqual([409, 'patient_archived']);
    expect(await seen(visitId)).toEqual([[id, 'hidden', []]]);
  });
});
