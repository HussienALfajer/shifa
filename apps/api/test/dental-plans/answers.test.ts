// Spec B-02a criteria 7, 10, 13, 24 (slice B-02-02): what the patient says of an offer, treatment by
// treatment, signed or said; what refuses it; and what a stop leaves.
import { randomUUID } from 'node:crypto';
import { storedFile } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { documentOf } from '../clinical/prescriptions-support.ts';
import { dentalAudit } from '../clinical/teeth-support.ts';
import { DAY } from '../queue/support.ts';
import {
  answered,
  answerNow,
  answerRaw,
  answerRows,
  bornOn,
  figures,
  item,
  made,
  mouthWith,
  offered,
  type PlanWorld,
  planNow,
  planned,
  planOf,
  planWorld,
  refusal,
  SIGNED,
  said,
  saidAtDesk,
  saved,
  saveRaw,
  savingItems,
  setBilling,
  states,
  stopRaw,
} from './support.ts';

let w: PlanWorld;
let me: string;
let garage: TestGarage;
beforeAll(async () => {
  garage = await startGarage();
  w = await planWorld(2030_01_03, { storage: garage.config });
  me = w.dentist.cookie;
}, 240_000);
afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const WEEK = addDays(DAY, 7);
async function offer() {
  const root = planned('root_canal', 36);
  const pull = planned('extracted', 48);
  const patientId = await mouthWith(w, [root, pull]);
  const draft = await made(w, me, patientId, [
    [root.recordId, 'root_molar'],
    [pull.recordId, 'extraction'],
  ]);
  const plan = await offered(w, me, draft, WEEK);
  return { plan, patientId, root, pull, a: item(plan).id, b: item(plan, 1).id };
}
/** Two crowns for one tooth, one of them recommended. */
async function choices() {
  const crown = planned('crown', 45);
  const patientId = await mouthWith(w, [crown]);
  const draft = await made(w, me, patientId, []);
  const groupId = randomUUID();
  const items = (['crown_zirconia', 'crown_metal'] as const).map((key, i) => ({
    ...{ id: randomUUID(), serviceId: w.service[key], recordIds: [crown.recordId], phase: 0 },
    ...{ discount: null, choice: { groupId, recommended: i === 0 } },
  }));
  const plan = await offered(w, me, await saved(w, me, draft, { items }), WEEK);
  return { plan, patientId, a: item(plan).id, b: item(plan, 1).id };
}
const signatures = () =>
  superuserDb(workerDatabaseName()).$count(
    storedFile,
    and(eq(storedFile.tenantId, w.clinic.clinicId), eq(storedFile.purpose, 'plan_signature')),
  );

describe('yes, no and not yet', () => {
  it('a third choice refused: the first left counts, and the paper recommends it', async () => {
    const crown = planned('crown', 45);
    const patientId = await mouthWith(w, [crown]);
    const draft = await made(w, me, patientId, []);
    const groupId = randomUUID();
    const items = (['crown_zirconia', 'crown_metal', 'crown_metal'] as const).map((key, i) => ({
      ...{ id: randomUUID(), serviceId: w.service[key], recordIds: [crown.recordId], phase: 0 },
      ...{ discount: null, choice: { groupId, recommended: i === 0 } },
    }));
    const first = await offered(w, me, await saved(w, me, draft, { items }), WEEK);
    const plan = await said(w, me, first, [[item(first).id, 'no']]);
    const second = await offered(w, me, await saved(w, me, plan), WEEK);
    const { page } = await documentOf(w, me, second.offer?.documentId ?? '');
    expect(page.offer?.items.map((i) => i.choice?.recommended)).toEqual([true, false]);
    expect(page.offer?.totals[0]?.net.minor).toBe('6000');
    // Its recommended one taken off instead: what is left is saved as it is.
    const off = planOf(
      await stopRaw(w, me, second, { items: [item(second).id], reason: 'لا يلزم' }),
    );
    expect(savingItems(off)).toHaveLength(2);
    expect((await saveRaw(w, me, off)).statusCode).toBe(200);
  });

  it('each is of one treatment, stays until it is said again, and is kept with who recorded it', async () => {
    const { plan, a, b } = await offer();
    const one = await said(w, me, plan, [[a, 'yes']]);
    expect([one.state, ...states(one)]).toEqual(['part', 'accepted', 'offered']);
    expect(one).toMatchObject({ answersVersion: 1, version: 3 });
    const two = await said(w, me, one, [[b, 'no']]);
    expect([two.state, ...states(two)]).toEqual(['part', 'accepted', 'declined']);
    const three = await said(w, me, two, [
      [a, 'open'],
      [b, 'yes'],
    ]);
    expect(states(three)).toEqual(['offered', 'accepted']);
    expect(three.answers.map((r) => [r.how, r.byName !== null, r.items.length])).toEqual([
      ['spoken', true, 2],
      ['spoken', true, 1],
      ['spoken', true, 1],
    ]);
    const none = await said(w, me, three, [
      [a, 'no'],
      [b, 'no'],
    ]);
    expect(none.state).toBe('declined');
    const rows = (await dentalAudit(w.clinic.clinicId, 'dental.plan_answered')).filter(
      (r) => r.targetId === plan.id,
    );
    expect(rows).toHaveLength(4);
    expect(rows[2]?.data).toMatchObject({ yes: 1, no: 0, open: 1, how: 'spoken', guardian: false });
  });

  it('a yes to one choice is a no to the others, never to two', async () => {
    const { plan, a, b } = await choices();
    const both = [
      [a, 'yes'],
      [b, 'yes'],
    ] as const;
    expect(refusal(await answerRaw(w, me, plan, both))).toEqual([
      ...[400, 'validation_failed', 'one_of_choice'],
    ]);
    const metal = await said(w, me, plan, [[b, 'yes']]);
    expect([metal.state, ...states(metal)]).toEqual(['accepted', 'declined', 'accepted']);
    expect(metal.totals?.map((t) => [t.net.minor, t.accepted.minor])).toEqual([['6000', '6000']]);
    const zirconia = await said(w, me, metal, [[a, 'yes']]);
    expect(states(zirconia)).toEqual(['accepted', 'declined']);
    // Taken off, so that no currency is held for the tests below.
    expect((await stopRaw(w, me, zirconia, { reason: 'عدل عنه' })).statusCode).toBe(200);
  });

  it('takes a treatment that waits out of the draft, and puts it back', async () => {
    const { plan, a, b } = await offer();
    const change = await saved(w, me, plan, { items: savingItems(plan) });
    const yes = await said(w, me, change, [[a, 'yes']]);
    expect(yes.draftOf?.items.map((i) => i.id)).toEqual([b]);
    const open = await said(w, me, yes, [[a, 'open']]);
    expect(open.draftOf?.items.map((i) => i.id)).toEqual([b, a]);
  });
});

describe('what refuses an answer', () => {
  it('another answer first, an older offer, a treatment of another plan, a stopped plan', async () => {
    const { plan, a, b } = await offer();
    const { a: foreign } = await offer();
    const other = await answerRaw(w, me, plan, [[foreign, 'yes']]);
    expect(refusal(other).slice(0, 2)).toEqual([400, 'validation_failed']);
    const one = await said(w, me, plan, [[a, 'yes']]);
    expect(refusal(await answerRaw(w, me, plan, [[b, 'yes']]))).toEqual([409, 'stale']);
    const second = await offered(w, me, await saved(w, me, one), WEEK);
    const old = { ...second, offer: plan.offer };
    expect(refusal(await answerRaw(w, me, old, [[b, 'yes']]))).toEqual([409, 'offer_changed']);
    const stopped = planOf(await stopRaw(w, me, second, { reason: 'انتقل إلى مدينة أخرى' }));
    expect(states(stopped)).toEqual(['cancelled', 'cancelled']);
    expect(refusal(await answerRaw(w, me, stopped, [[b, 'yes']]))).toEqual([409, 'plan_stopped']);
    expect(await answerRows(plan.id)).toHaveLength(1);
  });

  it('two at the same moment: one is recorded', async () => {
    const { plan, a, b } = await offer();
    const both = await Promise.all([
      answerRaw(w, me, plan, [[a, 'yes']]),
      answerRaw(w, w.desk.cookie, plan, [[b, 'no']]),
    ]);
    expect(both.map((r) => r.statusCode).toSorted()).toEqual([200, 409]);
    expect(await answerRows(plan.id)).toHaveLength(1);
  });

  it('a yes to a record another plan has since taken, and to a currency switched off', async () => {
    const { plan, patientId, a, root } = await offer();
    const none = await said(w, me, plan, [
      [a, 'no'],
      [item(plan, 1).id, 'no'],
    ]);
    const next = await made(w, me, patientId, [[root.recordId, 'root_molar']]);
    const res = await answerRaw(w, me, none, [[a, 'yes']]);
    expect(refusal(res)).toEqual([409, 'record_held']);
    expect(figures(res)['held']).toMatchObject([{ recordId: root.recordId, planId: next.id }]);
    const { plan: crowns, a: crown } = await choices();
    const { branchId } = w.clinic;
    const off = await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY'] }] });
    expect(off.statusCode, off.body).toBe(200);
    try {
      const yes = await answerRaw(w, me, crowns, [[crown, 'yes']]);
      expect(refusal(yes)).toEqual([409, 'currency_off']);
      expect(states(await said(w, me, crowns, [[crown, 'no']]))).toEqual(['declined', 'offered']);
    } finally {
      await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY', 'USD'] }] });
    }
  });

  it('the same command is one answer; it answers the plan as it is by then', async () => {
    const { plan, a, b } = await offer();
    const commandId = randomUUID();
    const one = await said(w, me, plan, [[a, 'yes']], { commandId });
    const two = await said(w, me, one, [[b, 'yes']]);
    expect(await said(w, me, plan, [[a, 'yes']], { commandId })).toEqual(two);
    const other = await answerRaw(w, me, plan, [[a, 'no']], { commandId });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
    expect(await answerRows(plan.id)).toHaveLength(2);
  });
});

describe('how much of it the server takes', () => {
  it('thirty answers a minute of a member, and a signature of a hand’s length', async () => {
    const { plan, a } = await offer();
    const many = { points: Array.from({ length: 200 }, (_, i) => (i % 2 === 0 ? i : 90)) };
    const long = { how: 'signed', signature: { strokes: Array.from({ length: 51 }, () => many) } };
    expect((await answerRaw(w, me, plan, [[a, 'yes']], long)).statusCode).toBe(400);
    const before = await signatures();
    const { cookie } = await w.member('receptionist');
    const none = { ...plan, id: randomUUID() };
    const said = [];
    for (let i = 0; i < 31; i += 1) {
      said.push((await answerNow(w, cookie, none, [[a, 'yes']], SIGNED)).statusCode);
    }
    expect(said).toEqual([...Array.from({ length: 30 }, () => 404), 429]);
    expect(await signatures()).toBe(before);
  });
});

describe('who says it (criterion 13)', () => {
  it('a child’s guardian is named, and the paper says who', async () => {
    const { plan, patientId, a } = await offer();
    await bornOn(patientId, addDays(DAY, -365 * 10));
    expect(refusal(await answerRaw(w, me, plan, [[a, 'yes']]))).toEqual([
      ...[400, 'validation_failed', 'guardian_needed'],
    ]);
    const guardian = { name: 'وليّ تجريبي', relation: 'father' };
    const yes = await said(w, me, plan, [[a, 'yes']], { guardian });
    expect(yes.answers[0]?.guardian).toEqual(guardian);
  });

  it('an age that was typed is a child’s until it is surely 18', async () => {
    const { plan, patientId, a } = await offer();
    const typed = (years: number) =>
      bornOn(patientId, `${String(Number(DAY.slice(0, 4)) - years)}${DAY.slice(4)}`, true);
    // «17» typed today: they turn 18 within a year, on a day nobody knows (OD-345).
    await typed(17);
    expect(refusal(await answerRaw(w, me, plan, [[a, 'yes']]))).toEqual([
      ...[400, 'validation_failed', 'guardian_needed'],
    ]);
    // «18» typed today is 18 at least.
    await typed(18);
    expect((await said(w, me, plan, [[a, 'yes']])).answers[0]?.guardian).toBeNull();
  });

  it('a signature is kept as a picture of the answer, once, and not at all when it is refused', async () => {
    const { plan, patientId, a, b } = await offer();
    const before = await signatures();
    const dot = { how: 'signed', signature: { strokes: [{ points: [10, 10, 12, 12] }] } };
    expect(refusal(await answerRaw(w, me, plan, [[a, 'yes']], dot))).toEqual([
      ...[400, 'validation_failed', 'signature_short'],
    ]);
    const body = { ...SIGNED, commandId: randomUUID() };
    const yes = await said(w, me, plan, [[a, 'yes']], body);
    expect(yes.answers[0]?.how).toBe('signed');
    await said(w, me, plan, [[a, 'yes']], body);
    expect(refusal(await answerRaw(w, me, plan, [[b, 'yes']], SIGNED))).toEqual([409, 'stale']);
    expect(await signatures()).toBe(before + 1);
    const [row] = await answerRows(plan.id);
    expect(row?.signatureFileId).not.toBeNull();
    expect((await planNow(w, me, patientId, plan.id)).answers).toHaveLength(1);
    const unsigned = await answerRaw(w, me, yes, [[b, 'yes']], { ...SIGNED, signature: null });
    expect(unsigned.statusCode).toBe(400);
  });

  it('reception records it and reads the plan without what is the dentist’s', async () => {
    const { plan, a } = await offer();
    const desk = await saidAtDesk(w, w.desk.cookie, plan, [[a, 'yes']]);
    expect(desk).toMatchObject({
      ...{ id: plan.id, state: 'part', answersVersion: 1, documentId: plan.offer?.documentId },
      offerNumber: plan.offer?.number,
      totals: [{ currency: 'SYP', accepted: { minor: '300000' } }],
    });
    const raw = JSON.stringify(desk);
    for (const field of ['recordIds', 'serviceId', 'discount', 'draftOf', 'stopped', 'plain']) {
      expect(raw).not.toContain(`"${field}"`);
    }
    expect(
      answered(await answerRaw(w, w.other.cookie, { ...plan, answersVersion: 1 }, [[a, 'no']])),
    ).toMatchObject({ plan: { state: 'offered' }, desk: null });
  });
});

describe('a stop of some treatments (criterion 10)', () => {
  it('needs a reason, keeps the others, and is refused twice', async () => {
    const { plan, a, b } = await offer();
    const yes = await said(w, me, plan, [[a, 'yes']]);
    expect((await stopRaw(w, me, yes, { items: [a] })).statusCode).toBe(400);
    const gone = planOf(await stopRaw(w, me, yes, { items: [a], reason: 'لم يعد يلزم' }));
    expect(gone).toMatchObject({ state: 'offered', stopped: null, answersVersion: 2 });
    expect(states(gone)).toEqual(['cancelled', 'offered']);
    expect(refusal(await stopRaw(w, me, gone, { items: [a], reason: 'ثانية' }))).toEqual([
      ...[409, 'stale'],
    ]);
    expect(refusal(await answerRaw(w, me, gone, [[a, 'yes']]))).toEqual([409, 'stale']);
    expect(
      (await stopRaw(w, me, gone, { items: [randomUUID()], reason: 'غير موجود' })).statusCode,
    ).toBe(404);
    expect((await said(w, me, gone, [[b, 'yes']])).state).toBe('accepted');
  });
});
