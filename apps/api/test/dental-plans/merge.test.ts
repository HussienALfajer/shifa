// Spec B-02a criterion 22 (slice B-02-02): a merge of two charts takes every plan along, with its
// offers and answers; what was planned in both stays in both.
import { dentalPlan } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { documentOf } from '../clinical/prescriptions-support.ts';
import { dentalAudit } from '../clinical/teeth-support.ts';
import { merged } from '../patients/merge-support.ts';
import { DAY } from '../queue/support.ts';
import {
  answerRaw,
  item,
  made,
  mouthWith,
  newChart,
  offered,
  type PlanWorld,
  planned,
  plansOf,
  planWorld,
  refusal,
  said,
  states,
} from './support.ts';

let w: PlanWorld;
let me: string;
beforeAll(async () => {
  w = await planWorld(2030_01_06);
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const WEEK = addDays(DAY, 7);
async function offer(tooth: number) {
  const root = planned('root_canal', tooth);
  const patientId = await mouthWith(w, [root]);
  const draft = await made(w, me, patientId, [[root.recordId, 'root_molar']]);
  return { patientId, plan: await offered(w, me, draft, WEEK) };
}

describe('two charts of one patient', () => {
  it('each with its plan: both are in the kept one, and the moved one goes on there', async () => {
    const [keep, left] = [await offer(36), await offer(46)];
    const yes = await said(w, me, left.plan, [[item(left.plan).id, 'yes']]);
    await merged(w.world, w.owner, keep.patientId, left.patientId);
    const { plans, held } = await plansOf(w, me, keep.patientId);
    expect(new Set(plans.map((p) => p.id))).toEqual(new Set([keep.plan.id, left.plan.id]));
    expect(held).toHaveLength(2);
    const now = plans.find((p) => p.id === left.plan.id);
    if (!now) throw new Error('the plan was left behind');
    expect(now).toMatchObject({ offer: yes.offer, answersVersion: 1, version: yes.version + 1 });
    expect(states(now)).toEqual(['accepted']);
    expect(now.answers).toEqual(yes.answers);
    const paper = await documentOf(w, me, now.offer?.documentId ?? '');
    expect(paper.document.number).toBe(yes.offer?.number);
    const open = await said(w, me, now, [[item(now).id, 'open']]);
    expect(states(open)).toEqual(['offered']);
    const [row] = await superuserDb(workerDatabaseName())
      .select()
      .from(dentalPlan)
      .where(eq(dentalPlan.id, now.id));
    expect(row).toMatchObject({ patientId: keep.patientId, fromPatientId: left.patientId });
    const audit = (await dentalAudit(w.clinic.clinicId, 'dental.plan_moved')).map((r) => [
      r.targetId,
      r.data,
    ]);
    expect(audit).toEqual([
      [now.id, { patientId: keep.patientId, fromPatientId: left.patientId }],
    ]);
  });

  it('answers after a second merge as after one, by who read the plan before it', async () => {
    const left = await offer(26);
    const [middle, last] = [await newChart(w), await newChart(w)];
    await merged(w.world, w.owner, middle, left.patientId);
    await merged(w.world, w.owner, last, middle);
    const [now] = (await plansOf(w, me, last)).plans;
    expect(now?.id).toBe(left.plan.id);
    const res = await answerRaw(w, w.desk.cookie, left.plan, [[item(left.plan).id, 'yes']]);
    expect(res.statusCode, res.body).toBe(200);
    const early = await answerRaw(w, w.desk.cookie, left.plan, [[item(left.plan).id, 'no']]);
    expect(refusal(early)).toEqual([409, 'stale']);
  });
});
