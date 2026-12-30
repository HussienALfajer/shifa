// Spec B-02a criteria 20, 22, 25 (slice B-02-04): the plans as reception reads them, without anything
// of the chart; «ردود جديدة من التطبيق» with whom to call, what was taken back with an appointment
// first, and one member who followed it up; the home page's line.
import { randomUUID } from 'node:crypto';
import { AnswerHandled } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { homeOf } from '../home/support.ts';
import { auditOf } from '../patient-app/support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { get } from '../queue/support.ts';
import { addBranchViaApi, openBranchLimit } from '../scheduling/support.ts';
import { activeMember } from '../team/support.ts';
import {
  CROWN,
  deskOf,
  deskRaw,
  handleRaw,
  listOf,
  listRaw,
  offeredAgain,
  offeredPlan,
  type PlanApps,
  PULL,
  planAgain,
  planApps,
  ROOT,
  readPlan,
  releaseOf,
  rowOf,
  say,
  sendRaw,
  sentPlan,
} from './app-support.ts';
import { bookingOf } from './booking-support.ts';
import {
  figures,
  item,
  made,
  mouthWith,
  planned,
  refusal,
  said,
  saidAtDesk,
  stopRaw,
} from './support.ts';

let w: PlanApps;
let me: string;
let desk: string;
beforeAll(async () => {
  w = await planApps(2030_02_04);
  me = w.dentist.cookie;
  desk = w.desk.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

/** Fields and words of the chart that reception may never read here. */
const HIDDEN =
  /recordId|serviceId|consentGroup|"changed"|draft|renewal|stopped|reason|nerve|diagnosis|note|سبب داخلي/i;
type Sent = Awaited<ReturnType<typeof sentPlan>>;
const answeredBy = async (of: Sent, answers: Parameters<typeof say>[3]) =>
  say(of.app, of.paperId, await readPlan(of.app, of.paperId), answers);

describe('the plans at reception', () => {
  it('are what was offered, with prices and nothing of the chart', async () => {
    const { plan, patientId } = await offeredPlan(w, [ROOT, PULL]);
    const [a, b] = [item(plan).id, item(plan, 1).id];
    const again = await saidAtDesk(w, desk, plan, [[a, 'yes']]);
    const [read, ...more] = await deskOf(w, desk, patientId);
    expect(more).toEqual([]);
    expect(read).toEqual(again);
    expect(read).toMatchObject({
      ...{ id: plan.id, state: 'part', dentistMemberId: w.dentist.membershipId },
      answered: { how: 'spoken' },
    });
    expect(read?.items).toMatchObject([
      { id: a, state: 'accepted', net: { minor: '300000' }, before: null, appointment: null },
      { id: b, state: 'offered', net: { minor: '80000' }, doneOn: null, missedAt: null },
    ]);
    const now = await said(w, me, { ...plan, answersVersion: 1 }, [[b, 'yes']]);
    await stopRaw(w, me, now, { items: [b], reason: 'سبب داخلي' });
    expect(JSON.stringify(await deskOf(w, desk, patientId))).not.toMatch(HIDDEN);
    const views = (await auditOf(patientId, 'dental.chart_viewed')).filter(
      (v) => v.actorId === w.desk.userId,
    );
    expect(views).toHaveLength(2);
    expect(views[0]?.data).toMatchObject({ part: 'desk_plans' });
    expect(JSON.stringify(views.map((v) => v.data))).not.toMatch(/300000|عصب/);
  });

  it('a draft is not there', async () => {
    const root = planned('root_canal', 36);
    const patientId = await mouthWith(w, [root]);
    await made(w, me, patientId, [[root.recordId, 'root_molar']]);
    expect(await deskOf(w, desk, patientId)).toEqual([]);
  });

  it('for the owner, reception and accounting; not for others, nor another clinic', async () => {
    const { patientId } = await offeredPlan(w, [ROOT]);
    for (const cookie of [w.owner, w.accountant.cookie])
      expect(await deskOf(w, cookie, patientId)).toHaveLength(1);
    const assistant = await w.member('assistant');
    expect(refusal(await deskRaw(w, assistant.cookie, patientId))).toEqual([403, 'forbidden']);
    const theirs = (await w.world.clinic()).owner.cookie;
    expect([403, 404]).toContain((await deskRaw(w, theirs, patientId)).statusCode);
    expect((await deskRaw(w, desk, randomUUID())).statusCode).toBe(404);
  });
});

describe('answers from the app', () => {
  it('wait with whom to call and what was said last, until a member followed them up', async () => {
    const one = await sentPlan(w);
    const [a = '', b = ''] = one.ids;
    await answeredBy(one, [
      [a, 'yes'],
      [b, 'yes'],
    ]);
    const whole = await rowOf(w, desk, one.plan.id);
    expect(whole).toMatchObject({ whole: true, asked: 2, open: [], no: [], takesBack: null });
    await answeredBy(one, [[b, 'no']]);
    const row = await rowOf(w, desk, one.plan.id);
    expect(row).toMatchObject({
      patient: { id: one.chart.id, name: one.chart.displayName, sex: 'female' },
      ...{ phone: one.app.phone, whole: false, guardian: null },
      ...{ yes: [{ id: a, teeth: [36] }], no: [{ id: b, teeth: [48] }], open: [] },
    });
    expect(row?.id).not.toBe(whole?.id);
    expect(JSON.stringify(row)).not.toMatch(HIDDEN);
    // What the clinic wrote down itself is no answer from the app.
    const own = await offeredPlan(w, [ROOT]);
    await said(w, me, own.plan, [[item(own.plan).id, 'yes']]);
    expect(await rowOf(w, desk, own.plan.id)).toBeUndefined();

    const commandId = randomUUID();
    const done = await handleRaw(w, desk, row?.id ?? '', commandId);
    const by = AnswerHandled.parse(done.json());
    expect(by.byName).not.toBeNull();
    expect(await rowOf(w, desk, one.plan.id)).toBeUndefined();
    expect((await handleRaw(w, desk, row?.id ?? '', commandId)).json()).toEqual(by);
    // The one before it went with it, and the other member hears who was first.
    for (const id of [row?.id ?? '', whole?.id ?? '']) {
      const late = await handleRaw(w, w.owner, id);
      expect(refusal(late)).toEqual([409, 'already_handled']);
      expect(figures(late)).toMatchObject({ answerHandled: by });
    }
    // A new answer is a new line, of that answer alone.
    await answeredBy(one, [[b, 'yes']]);
    expect(await rowOf(w, desk, one.plan.id)).toMatchObject({ yes: [{ id: b }], no: [] });
  });

  it('that took back a booked treatment come first, with the appointment that stands', async () => {
    const [early, back] = [await sentPlan(w), await sentPlan(w)];
    await answeredBy(early, [[early.ids[0] ?? '', 'yes']]);
    const [a = ''] = back.ids;
    await answeredBy(back, [[a, 'yes']]);
    const card = await bookingOf(w, { patientId: back.patientId, itemIds: [a], time: '09:00' });
    await answeredBy(back, [[a, 'no']]);
    const { rows, count } = await listOf(w, desk);
    expect(count).toBe(rows.length);
    expect(rows[0]).toMatchObject({
      ...{ planId: back.plan.id, takesBack: { id: card.id, startsAt: card.start } },
    });
    // Those of today's test clinic are in order of the oldest answer after it.
    const rest = rows.filter((r) => r.takesBack === null).map((r) => r.at);
    expect(rest).toEqual([...rest].sort());

    const home = await homeOf(w.world.app, desk);
    expect(home.planAnswers).toMatchObject({
      ...{ count, takesBack: 1, nextBooked: card.start, oldestAt: rest[0] },
      branches: [{ branchId: w.clinic.branchId, count }],
    });
    expect((await homeOf(w.world.app, me)).planAnswers).toBeNull();
    expect((await homeOf(w.world.app, w.accountant.cookie)).planAnswers).toBeNull();
  });

  it('count the ways for one place as one: taking one refuses nothing (B-02-05)', async () => {
    const one = await sentPlan(w, [ROOT, CROWN]);
    const groupId = randomUUID();
    const plan = await offeredAgain(w, one.plan, one.patientId, ({ items }) => {
      const crown = items.at(-1);
      if (!crown) throw new Error('no crown');
      const metal = { ...crown, id: randomUUID(), serviceId: w.service.crown_metal };
      const way = (of: typeof crown, recommended: boolean) => ({
        ...of,
        choice: { groupId, recommended },
      });
      return { items: [...items.slice(0, -1), way(crown, true), way(metal, false)] };
    });
    releaseOf(await sendRaw(w, me, plan));
    const [root = '', zirconia = '', metal = ''] = plan.items.map((i) => i.id);
    await answeredBy(one, [
      [root, 'yes'],
      [zirconia, 'no'],
      [metal, 'yes'],
    ]);
    expect(await rowOf(w, desk, plan.id)).toMatchObject({
      ...{ whole: true, asked: 2, yes: [{ id: root }, { id: metal }], no: [], open: [] },
    });
    // Refused after it was booked: the place once, by the way that is taken back.
    const card = await bookingOf(w, {
      ...{ patientId: one.patientId, itemIds: [metal], time: '09:40' },
    });
    await answeredBy(one, [
      [zirconia, 'no'],
      [metal, 'no'],
    ]);
    expect(await rowOf(w, desk, plan.id)).toMatchObject({
      ...{ whole: false, asked: 2, yes: [{ id: root }], no: [{ id: metal }], open: [] },
      takesBack: { id: card.id },
    });
    // Changed for the other way: the booked one is still what is taken back, whatever else was refused.
    await answeredBy(one, [
      [root, 'no'],
      [zirconia, 'yes'],
      [metal, 'no'],
    ]);
    expect(await rowOf(w, desk, plan.id)).toMatchObject({
      ...{ yes: [{ id: zirconia }], no: [{ id: root }, { id: metal }] },
      takesBack: { id: card.id },
    });
  });

  it('are written down as read, once a day for a member and a patient', async () => {
    const one = await sentPlan(w);
    await answeredBy(one, [[one.ids[0] ?? '', 'yes']]);
    const read = async () =>
      (await auditOf(one.patientId, 'dental.chart_viewed'))
        .filter((v) => (v.data as { part?: string }).part === 'plan_answers')
        .map((v) => v.actorId);
    expect(await read()).toEqual([]);
    for (let i = 0; i < 2; i += 1) await listOf(w, desk);
    expect(await read()).toEqual([w.desk.userId]);
    await listOf(w, w.owner);
    expect(await read()).toHaveLength(2);
  });

  it('that the clinic heard otherwise since take nothing back', async () => {
    const one = await sentPlan(w);
    const [a = ''] = one.ids;
    await answeredBy(one, [[a, 'no']]);
    const now = await planAgain(w, one);
    await said(w, me, now, [[a, 'yes']]);
    await bookingOf(w, { patientId: one.patientId, itemIds: [a], time: '09:20' });
    expect(await rowOf(w, desk, one.plan.id)).toMatchObject({ no: [{ id: a }], takesBack: null });
  });

  it('of patients the member does not see are neither listed nor followed up by them', async () => {
    const one = await sentPlan(w);
    await answeredBy(one, [[one.ids[0] ?? '', 'yes']]);
    const row = await rowOf(w, w.other.cookie, one.plan.id);
    expect(row).toBeDefined();
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      expect(await rowOf(w, w.other.cookie, one.plan.id)).toBeUndefined();
      expect((await handleRaw(w, w.other.cookie, row?.id ?? '')).statusCode).toBe(404);
      expect(await rowOf(w, me, one.plan.id)).toBeDefined();
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
  });

  it('are for who takes answers, in the branches they work in', async () => {
    const one = await sentPlan(w);
    await answeredBy(one, [[one.ids[0] ?? '', 'yes']]);
    const row = await rowOf(w, desk, one.plan.id);
    const accountant = w.accountant.cookie;
    expect(refusal(await listRaw(w, accountant))).toEqual([403, 'forbidden']);
    expect(refusal(await handleRaw(w, accountant, row?.id ?? ''))).toEqual([403, 'forbidden']);
    await openBranchLimit(w.world, w.clinic.clinicId);
    const { id: second } = await addBranchViaApi(w.world.app, w.owner, 'فرع تجريبي');
    const there = await activeMember(w.world, w.clinic, [
      { role: 'receptionist', branchId: second },
    ]);
    expect((await listOf(w, there.cookie)).rows).toEqual([]);
    expect((await handleRaw(w, there.cookie, row?.id ?? '')).statusCode).toBe(404);
    expect(refusal(await listRaw(w, there.cookie, `?branchId=${w.clinic.branchId}`))).toEqual([
      ...[403, 'branch_not_held'],
    ]);
    expect((await listOf(w, w.owner, `?branchId=${second}`)).rows).toEqual([]);
    const theirs = (await w.world.clinic()).owner.cookie;
    expect([403, 404]).toContain((await handleRaw(w, theirs, row?.id ?? '')).statusCode);
    expect(await rowOf(w, desk, one.plan.id)).toBeDefined();
  });

  it('name nobody to a support session, which follows nothing up', async () => {
    const one = await sentPlan(w);
    await answeredBy(one, [[one.ids[0] ?? '', 'yes']]);
    const { tab } = await supportTabOn(w.world, w.clinic);
    const res = await get(w.world.app, '/billing/plan-answers', tab);
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(one.plan.id);
    expect(res.body).not.toContain(one.app.phone.slice(-9));
    expect(res.body).not.toContain('ليلى');
    // The patient reads that support saw it, once for this visit of theirs.
    await get(w.world.app, '/billing/plan-answers', tab);
    const views = (await auditOf(one.patientId, 'dental.chart_viewed')).map((v) => v.data);
    expect(views.filter((v) => (v as { grantId?: string }).grantId !== undefined)).toMatchObject([
      { part: 'plan_answers' },
    ]);
    const row = await rowOf(w, desk, one.plan.id);
    expect((await handleRaw(w, tab, row?.id ?? '')).statusCode).toBe(403);
  });
});
