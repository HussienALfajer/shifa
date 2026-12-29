// Spec B-02a, Permissions and criteria 4, 22 (slice B-02-02): who reads a plan, its prices, writes it
// and records an answer; the clinic without the pack, «مرضاي فقط», another clinic, a support session.
import { randomUUID } from 'node:crypto';
import { PlanTreatments } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { dentalAudit, dentalPack } from '../clinical/teeth-support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { DAY, get } from '../queue/support.ts';
import {
  answerRaw,
  item,
  made,
  makeRaw,
  mouthWith,
  newChart,
  offered,
  offerRaw,
  type PlanWorld,
  planned,
  planOf,
  plansOf,
  plansRaw,
  planWorld,
  refusal,
  saidAtDesk,
  saveRaw,
  stopRaw,
  takeOverRaw,
} from './support.ts';

let w: PlanWorld;
let me: string;
beforeAll(async () => {
  w = await planWorld(2030_01_04);
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const WEEK = addDays(DAY, 7);
async function draft() {
  const root = planned('root_canal', 36);
  const patientId = await mouthWith(w, [root]);
  return { patientId, plan: await made(w, me, patientId, [[root.recordId, 'root_molar']]) };
}
const offer = async () => {
  const { plan, patientId } = await draft();
  return { patientId, plan: await offered(w, me, plan, WEEK) };
};
const servicesRaw = (cookie: string) =>
  get(w.world.app, `/clinical/dental-services?branchId=${w.clinic.branchId}`, cookie);
/** Every write of a plan, asked by `cookie`. */
async function writes(cookie: string, { plan, patientId }: Awaited<ReturnType<typeof offer>>) {
  return Promise.all([
    makeRaw(w, cookie, patientId, []),
    saveRaw(w, cookie, plan),
    takeOverRaw(w, cookie, plan),
    offerRaw(w, cookie, plan, WEEK),
    stopRaw(w, cookie, plan, { reason: 'تجربة' }),
  ]);
}

describe('who writes a plan (criterion 4)', () => {
  it('a dentist alone: neither another doctor, nor the owner, the desk, an assistant, accounting', async () => {
    const one = await offer();
    const others = [
      (await w.doctor()).cookie,
      w.owner,
      w.desk.cookie,
      (await w.member('assistant')).cookie,
      w.accountant.cookie,
    ];
    for (const cookie of others) {
      for (const res of await writes(cookie, one)) {
        expect(refusal(res)).toEqual([403, 'forbidden']);
      }
    }
    const [plan] = (await plansOf(w, me, one.patientId)).plans;
    expect(plan).toEqual(one.plan);
  });

  it('a doctor who is no dentist reads it, and may write none of it', async () => {
    const { patientId, plan } = await offer();
    const read = await plansOf(w, (await w.doctor()).cookie, patientId);
    expect(read.mayWrite).toBe(false);
    expect(read.plans).toMatchObject([{ id: plan.id, allowed: ['answer'] }]);
    const other = await plansOf(w, w.other.cookie, patientId);
    expect([other.mayWrite, other.plans[0]?.allowed]).toEqual([true, ['answer', 'take_over']]);
  });
});

describe('who reads it, and its prices', () => {
  it('without `billing.view` no amount is anywhere in the answer, and nothing is written', async () => {
    const { patientId, plan } = await offer();
    const { cookie: blind } = await w.member('assistant');
    const read = await plansOf(w, blind, patientId);
    expect(read.plans[0]).toMatchObject({ id: plan.id, state: 'offered' });
    const raw = JSON.stringify(read);
    for (const field of [
      'net',
      'unitPrice',
      'price',
      'part',
      'totals',
      'totalDiscounts',
      'minor',
    ]) {
      expect(raw).not.toContain(`"${field}"`);
    }
    const listed = PlanTreatments.parse(okBody(await servicesRaw(blind)));
    expect(listed.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(listed)).not.toContain('"price"');
    // One that has something to show: only the prices are missing.
    const { plan: open } = await draft();
    const paper = `/clinical/plans/${open.id}/paper`;
    expect((await get(w.world.app, paper, me)).statusCode).toBe(200);
    expect(refusal(await get(w.world.app, paper, blind))).toEqual([403, 'forbidden']);
  });

  it('nobody without the notes: the desk, accounting; one read is one row', async () => {
    const { patientId } = await offer();
    for (const { cookie } of [w.desk, w.accountant]) {
      expect(refusal(await plansRaw(w, cookie, patientId))).toEqual([403, 'forbidden']);
      expect(refusal(await servicesRaw(cookie))).toEqual([403, 'forbidden']);
    }
    const views = async () =>
      (await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed')).filter(
        (r) => r.targetId === patientId,
      ).length;
    const before = await views();
    await plansOf(w, me, patientId);
    expect(await views()).toBe(before + 1);
  });

  it('a write sent again, or with nothing to change, reads the plan: a row each time', async () => {
    const root = planned('root_canal', 36);
    const patientId = await mouthWith(w, [root]);
    const make = { commandId: randomUUID() };
    const plan = await made(w, me, patientId, [[root.recordId, 'root_molar']], make);
    const save = { commandId: randomUUID(), name: 'خطة' };
    const once = planOf(await saveRaw(w, me, plan, save));
    const views = async () =>
      (await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed'))
        .filter((r) => r.targetId === patientId)
        .map((r) => r.data);
    const before = (await views()).length;
    const taken = planOf(await takeOverRaw(w, w.other.cookie, once));
    expect((await views()).length).toBe(before);
    // By the dentist who has it no more, and by its own.
    expect((await saveRaw(w, me, plan, save)).statusCode).toBe(200);
    await made(w, me, patientId, [[root.recordId, 'root_molar']], make);
    expect((await takeOverRaw(w, w.other.cookie, taken)).statusCode).toBe(200);
    const rows = await views();
    expect(rows).toHaveLength(before + 3);
    expect(rows.at(-1)).toMatchObject({ part: 'plans' });
  });

  it('«مرضاي فقط», another clinic and what is not there: 404, which reveals nothing', async () => {
    const { patientId, plan } = await offer();
    const yes = [[item(plan).id, 'yes']] as const;
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      const { cookie } = w.other;
      for (const res of [
        await plansRaw(w, cookie, patientId),
        await makeRaw(w, cookie, patientId, []),
        await takeOverRaw(w, cookie, plan),
        await answerRaw(w, cookie, plan, yes),
        await get(w.world.app, `/clinical/plans/${plan.id}/paper`, cookie),
      ]) {
        expect(refusal(res)).toEqual([404, 'not_found']);
      }
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
    const elsewhere = await w.world.clinic();
    await dentalPack(w, true, elsewhere.clinicId);
    const foreign = await answerRaw(w, elsewhere.owner.cookie, plan, yes);
    expect(refusal(foreign)).toEqual([404, 'not_found']);
    expect(refusal(await saveRaw(w, me, { ...plan, id: randomUUID() }))).toEqual([
      ...[404, 'not_found'],
    ]);
  });

  it('a support session reads, and writes and answers nothing', async () => {
    const one = await offer();
    const { tab } = await supportTabOn(w.world, w.clinic);
    const read = await plansOf(w, tab, one.patientId);
    expect(read).toMatchObject({ mayWrite: false, plans: [{ allowed: [] }] });
    const all = await writes(tab, one);
    all.push(await answerRaw(w, tab, one.plan, [[item(one.plan).id, 'yes']]));
    for (const res of all) expect(refusal(res)).toEqual([403, 'support_read_only']);
  });
});

describe('who records an answer', () => {
  it('the desk and the owner, of an offered plan; not accounting, nor of a draft', async () => {
    const { plan } = await offer();
    const yes = [[item(plan).id, 'yes']] as const;
    expect((await saidAtDesk(w, w.owner, plan, yes)).state).toBe('accepted');
    expect(refusal(await answerRaw(w, w.accountant.cookie, plan, yes))).toEqual([
      ...[403, 'forbidden'],
    ]);
    const { plan: unseen } = await draft();
    const early = await answerRaw(w, w.desk.cookie, { ...unseen, offer: plan.offer }, yes);
    expect(refusal(early)).toEqual([404, 'not_found']);
  });
});

describe('the clinic without `pack.dental` (criterion 1)', () => {
  it('reads the plans it has; writes, offers and answers nothing', async () => {
    const one = await offer();
    await dentalPack(w, false);
    try {
      const all = await writes(me, one);
      all.push(await answerRaw(w, w.desk.cookie, one.plan, [[item(one.plan).id, 'yes']]));
      all.push(await servicesRaw(me));
      for (const res of all) expect(refusal(res)).toEqual([403, 'feature_unavailable']);
      const read = await plansOf(w, me, one.patientId);
      expect(read).toMatchObject({ mayWrite: false, treatments: [], plans: [{ allowed: [] }] });
      expect(read.plans[0]?.items).toHaveLength(1);
    } finally {
      await dentalPack(w, true);
    }
    expect((await plansOf(w, me, await newChart(w))).mayWrite).toBe(true);
  });
});
