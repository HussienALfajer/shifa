// Spec A-07 Permissions, criteria 15, 28, 47 (slice A-07-05): who reaches a chart's clinical record.
// Reception and accounting read none of it; an owner whose switch is off is told so; a member whose
// reading was switched off neither reads nor writes it; "my patients only" and another clinic answer
// 404; visits are those of the branches the member reads, the history is the patient's; an archived
// or merged chart takes no write; a support session reads, audited with its grant, and offers and
// writes nothing.
import { randomUUID } from 'node:crypto';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId, memberWith } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { readPage, setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { archive, registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  addItemOf,
  agentsOf,
  alerts,
  alertsOf,
  briefOf,
  changeItemOf,
  confirmOf,
  endItemOf,
  history,
  historyOf,
  item,
  itemRows,
  reviewOf,
  revisionsOfItem,
  stateNoneOf,
  summary,
  summaryOf,
  timeline,
  timelineOf,
} from './history-support.ts';
import { clinicalAudit, openOf, visited } from './support.ts';

let w: DayWorld;
let doctor: Member;
let elsewhere: Member;
let patientId: string;
let visitId: string;
let itemId: string;

beforeAll(async () => {
  w = await dayWorld(2026_12_93);
  doctor = await w.doctor();
  const branchId = await addBranch(w.clinic.clinicId, 'فرع آخر');
  elsewhere = await activeMember(w.world, w.clinic, [{ role: 'doctor', branchId }]);
  for (const m of [elsewhere, w.world.admin]) w.cookies.add(m.cookie);
  patientId = await chartId(w.world, w.clinic);
  const opening = { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId };
  visitId = visited(await openOf(w, doctor.cookie, opening)).id;
  itemId = item(
    await addItemOf(w, doctor.cookie, patientId, { type: 'allergy', agent: 'البيض' }),
  ).id;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const refusal = (res: LightMyRequestResponse) => [res.statusCode, errorOf(res).code];
const views = () => clinicalAudit(w.clinic.clinicId, 'clinical.chart_viewed');

const readAll = async (cookie: string, chart = patientId): Promise<LightMyRequestResponse[]> => [
  await alertsOf(w, cookie, chart),
  await summaryOf(w, cookie, chart),
  await timelineOf(w, cookie, chart),
  await historyOf(w, cookie, chart),
];
const writeAll = async (cookie: string, chart = patientId): Promise<LightMyRequestResponse[]> => [
  await addItemOf(w, cookie, chart, { type: 'social', text: 'x' }),
  await stateNoneOf(w, cookie, chart),
  await reviewOf(w, cookie, chart),
];
const changeAll = async (cookie: string): Promise<LightMyRequestResponse[]> => [
  await changeItemOf(w, cookie, itemId, { expectVersion: 1, flagged: true }),
  await endItemOf(w, cookie, itemId, { expectVersion: 1, on: '2026-12-01', reason: 'x' }),
  await confirmOf(w, cookie, itemId),
];

describe('who is refused', () => {
  it('reception and accounting: 403 without a reason, and no row of a read', async () => {
    const before = (await views()).length;
    for (const { cookie } of [w.desk, await w.member('accountant')]) {
      const all = [
        ...(await readAll(cookie)),
        await briefOf(w, cookie, visitId),
        await revisionsOfItem(w, cookie, itemId),
        ...(await writeAll(cookie)),
        ...(await changeAll(cookie)),
        await agentsOf(w, cookie),
      ];
      for (const res of all) {
        expect(refusal(res)).toEqual([403, 'forbidden']);
        expect(res.json<{ error: object }>().error).not.toHaveProperty('accessReason');
      }
    }
    expect(await views()).toHaveLength(before);
  });

  it('an owner whose clinical switch is off is told so (criterion 47)', async () => {
    for (const res of [...(await readAll(w.owner)), await briefOf(w, w.owner, visitId)]) {
      expect(res.statusCode).toBe(403);
      expect(res.json<{ error: object }>().error).toMatchObject({
        code: 'forbidden',
        accessReason: 'clinical_toggle_off',
      });
    }
    // A write is refused for the role, not the switch.
    const [res] = await writeAll(w.owner);
    expect(res?.json<{ error: object }>().error).not.toHaveProperty('accessReason');
  });

  it('an assistant whose reading was switched off neither reads nor writes', async () => {
    const { cookie } = await memberWith(w.world, w.clinic, 'assistant', [
      { key: 'clinical.notes.view', granted: false },
    ]);
    const all = [
      ...(await readAll(cookie)),
      ...(await writeAll(cookie)),
      ...(await changeAll(cookie)),
    ];
    for (const res of all) expect(refusal(res)).toEqual([403, 'forbidden']);
    expect(await itemRows(patientId)).toHaveLength(1);
  });

  it('a doctor of «مرضاي فقط» who does not treat the patient, and another clinic: 404', async () => {
    const all = async (cookie: string) => [
      ...(await readAll(cookie)),
      await revisionsOfItem(w, cookie, itemId),
      await briefOf(w, cookie, visitId),
    ];
    const other = await w.doctor();
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      const writes = [...(await writeAll(other.cookie)), ...(await changeAll(other.cookie))];
      for (const res of [...(await all(other.cookie)), ...writes]) {
        expect(refusal(res)).toEqual([404, 'not_found']);
      }
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
    const { tab } = await supportTabOn(w.world, await w.world.clinic());
    for (const res of await all(tab)) expect(refusal(res)).toEqual([404, 'not_found']);
    for (const res of await readAll(doctor.cookie, randomUUID())) {
      expect(res.statusCode).toBe(404);
    }
  });
});

describe('a doctor of another branch', () => {
  it('reads the patient’s history, but not the visits of a branch they do not hold', async () => {
    const { cookie } = elsewhere;
    expect(history(await historyOf(w, cookie, patientId)).items).toHaveLength(1);
    expect(alerts(await alertsOf(w, cookie, patientId)).alerts).toHaveLength(1);
    expect(summary(await summaryOf(w, cookie, patientId)).lastVisits).toEqual([]);
    expect(timeline(await timelineOf(w, cookie, patientId))).toEqual({
      items: [],
      doctors: [],
      next: null,
    });
    expect((await briefOf(w, cookie, visitId)).statusCode).toBe(404);
  });
});

describe('a chart that takes no write', () => {
  it('archived: read as it was, 409 on a write', async () => {
    const chart = await registered(w.world, w.owner);
    const added = item(
      await addItemOf(w, doctor.cookie, chart.id, { type: 'social', text: 'مدخن' }),
    );
    expect((await archive(w.world, w.owner, chart.id, chart.updatedAt)).statusCode).toBe(200);
    const body = history(await historyOf(w, doctor.cookie, chart.id));
    expect([body.items[0]?.allowed, body.allowed]).toEqual([[], []]);
    const change = { expectVersion: 1, flagged: true };
    for (const res of [
      ...(await writeAll(doctor.cookie, chart.id)),
      await changeItemOf(w, doctor.cookie, added.id, change),
    ]) {
      expect(refusal(res)).toEqual([409, 'patient_archived']);
    }
  });

  it('merged: its id reads the kept chart, 409 on a write', async () => {
    const [keep, left] = [await chartId(w.world, w.clinic), await chartId(w.world, w.clinic)];
    await addItemOf(w, doctor.cookie, left, { type: 'social', text: 'مدخن' });
    await merged(w.world, w.owner, keep, left);
    const body = history(await historyOf(w, doctor.cookie, left));
    expect([body.patientId, body.items.length]).toEqual([keep, 1]);
    expect(alerts(await alertsOf(w, doctor.cookie, left)).patient.id).toBe(keep);
    expect((await views()).at(-1)?.targetId).toBe(keep);
    for (const res of await writeAll(doctor.cookie, left)) {
      expect(refusal(res)).toEqual([409, 'patient_merged']);
    }
  });
});

describe('a support session (criterion 28, OD-245)', () => {
  it('reads each part, one row each with its grant, and is offered and writes nothing', async () => {
    const { grantId, tab } = await supportTabOn(w.world, w.clinic);
    const before = (await views()).length;
    for (const res of await readAll(tab)) expect(res.statusCode, res.body).toBe(200);
    expect((await revisionsOfItem(w, tab, itemId)).statusCode).toBe(200);
    const rows = (await views()).slice(before);
    expect(rows.map((r) => (r.data as { part: string }).part)).toEqual([
      'alerts',
      'summary',
      'timeline',
      'history',
      'history_revisions',
    ]);
    for (const row of rows) {
      expect(row.targetId).toBe(patientId);
      expect(row.data).toMatchObject({ grantId });
    }
    const body = history(await historyOf(w, tab, patientId));
    expect([body.allowed, body.items[0]?.allowed]).toEqual([[], []]);
    expect(summary(await summaryOf(w, tab, patientId)).allowed).toEqual([]);
    for (const res of [...(await writeAll(tab)), ...(await changeAll(tab))]) {
      expect(refusal(res)).toEqual([403, 'support_read_only']);
    }
    // The owner sees every opening in the chart's read log.
    const log = await readPage(w.world, w.owner, patientId);
    expect(log.supportTotal).toBe(7);
  });
});
