// Spec B-02a criteria 17 to 19 (slice B-02-04): the patient answers a plan from the app. What is
// taken, who may say it, every refusal with the plan as it is now, one answer for a repeat or for two
// phones at once, and that nothing is charged, booked or cancelled by it.
import { randomUUID } from 'node:crypto';
import { ConsentCode, PlanCopy } from '@shifa/contracts';
import { chartLink, dentalAppAnswer, dentalPlanItem, invoice, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import {
  CROWN,
  confirmedBy,
  KNOWS,
  offeredAgain,
  type PlanApps,
  PULL,
  papersOf,
  planAgain,
  planApps,
  ROOT,
  readPlan,
  releaseOf,
  say,
  sayRaw,
  sendRaw,
  sentPlan,
  sentTo,
  withdrawRaw,
} from '../dental-plans/app-support.ts';
import { bookingOf, bookRaw } from '../dental-plans/booking-support.ts';
import {
  answerRows,
  bornOn,
  figures,
  made,
  mouthWith,
  offered,
  planned,
  refusal,
  said as saidAtClinic,
  saved,
  setBilling,
  stopRaw,
} from '../dental-plans/support.ts';
import { Browser } from '../online-booking/support.ts';
import { DAMASCUS_DAY, DAY, jumpTo } from '../queue/support.ts';
import { App, auditOf, db, LAILA, ok, withOwnChart } from './support.ts';

let w: PlanApps;
let me: string;
beforeAll(async () => {
  w = await planApps(2030_02_03);
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const appAnswers = (planId: string) =>
  db().select().from(dentalAppAnswer).where(eq(dentalAppAnswer.planId, planId));
/** The refusal, and what the plan is now. */
const refusedWith = (res: LightMyRequestResponse) => {
  const { planCopy } = figures(res);
  return [...refusal(res), planCopy === undefined ? null : PlanCopy.parse(planCopy).state];
};
const states = (copy: PlanCopy) => copy.items.map((i) => i.state);

describe('what the clinic has to look at first', () => {
  it('a tooth another plan took since, and a currency that is off, write nothing', async () => {
    const one = await sentPlan(w);
    const [root = '', pull = ''] = one.ids;
    const none = [
      [root, 'no'],
      [pull, 'no'],
    ] as const;
    const { plan } = await say(one.app, one.paperId, await readPlan(one.app, one.paperId), none);
    const [recordId = ''] = one.plan.items[0]?.recordIds ?? [];
    await made(w, me, one.patientId, [[recordId, 'root_molar']]);
    const held = await sayRaw(one.app, one.paperId, plan, [[root, 'yes']]);
    expect(refusal(held)).toEqual([409, 'record_held']);
    // Nothing of the other plan is told.
    expect(Object.keys(figures(held)).sort()).toEqual(['code', 'message']);
    expect(await answerRows(one.plan.id)).toHaveLength(1);

    const two = await sentPlan(w, [CROWN]);
    const { branchId } = w.clinic;
    const copy = await readPlan(two.app, two.paperId);
    ok(await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY'] }] }));
    try {
      const res = await sayRaw(two.app, two.paperId, copy, [[two.ids[0] ?? '', 'yes']]);
      expect(refusal(res)).toEqual([409, 'currency_off']);
      expect(await answerRows(two.plan.id)).toEqual([]);
    } finally {
      await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY', 'USD'] }] });
    }
  });

  it('taken back while it is being booked: booked and named, or not booked', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = ''] = ids;
    const { plan: copy } = await say(app, paperId, await readPlan(app, paperId), [[root, 'yes']]);
    const [said, card] = await Promise.all([
      say(app, paperId, copy, [[root, 'no']]),
      bookRaw(w, { patientId, itemIds: [root], time: '11:20' }),
    ]);
    const { appointment } = (await planAgain(w, { plan, patientId })).items[0] ?? {};
    if (card.statusCode === 201) {
      expect(said.stillBooked.map((s) => s.appointment.id)).toEqual([appointment?.id]);
    } else {
      expect(refusal(card)).toEqual([409, 'item_not_accepted']);
      expect([said.stillBooked, appointment]).toEqual([[], null]);
    }
  });
});

describe('an answer', () => {
  it('is taken for what it says, leaves the rest open, and can be changed', async () => {
    const { app, me: self, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = '', pull = ''] = ids;
    const copy = await readPlan(app, paperId);
    const { plan: after, stillBooked } = await say(app, paperId, copy, [[root, 'yes']]);
    expect(stillBooked).toEqual([]);
    expect(after).toMatchObject({ state: 'open', answersVersion: 1, mayAnswer: true });
    expect(states(after)).toEqual(['accepted', 'offered']);
    expect(after.totals).toMatchObject([
      { net: { minor: '380000' }, accepted: { minor: '300000' }, waiting: { minor: '80000' } },
    ]);
    // The clinic has it at once, by the phone's hand and nobody's name.
    const now = await planAgain(w, { plan, patientId });
    expect(now.answers).toMatchObject([
      { how: 'app', byName: null, offerNumber: plan.offer?.number },
    ]);
    expect(now.items.map((i) => i.state)).toEqual(['accepted', 'offered']);
    const next = await say(app, paperId, after, [
      [root, 'no'],
      [pull, 'open'],
    ]);
    expect(states(next.plan)).toEqual(['declined', 'offered']);
    expect(await appAnswers(plan.id)).toMatchObject([
      { accountId: app.accountId, personId: self.id, lock: 'off' },
      { accountId: app.accountId, personId: self.id, lock: 'off' },
    ]);
    expect(await db().$count(invoice, eq(invoice.patientId, patientId))).toBe(0);
    const rows = (await auditOf(patientId, 'dental.plan_answered')).concat(
      await auditOf(plan.id, 'dental.plan_answered'),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ actorId: null });
    expect(rows[0]?.data).toMatchObject({ how: 'app', accountId: app.accountId, lock: 'off' });
    expect(JSON.stringify(rows.map((r) => r.data))).not.toMatch(
      /ليلى|300000|عصب|\+963|:36[,}]|"36"/,
    );
  });

  it('says that the phone’s lock was passed; one that was not is refused', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const all = [[ids[0] ?? '', 'yes']] as const;
    const locked = await sayRaw(app, paperId, copy, all, { lockProven: false });
    expect(refusal(locked)).toEqual([403, 'lock_needed']);
    expect(await answerRows(plan.id)).toEqual([]);
    await say(app, paperId, copy, all, { lockProven: true });
    expect(await appAnswers(plan.id)).toMatchObject([{ lock: 'proven' }]);
  });

  it('takes one of several for one place', async () => {
    const own = await withOwnChart(w);
    own.app.browser.version = KNOWS;
    const crown = planned('crown', 45);
    await mouthWith(w, [crown], own.chart.id);
    const draft = await made(w, me, own.chart.id, []);
    const groupId = randomUUID();
    const items = (['crown_zirconia', 'crown_metal'] as const).map((key, i) => ({
      ...{ id: randomUUID(), serviceId: w.service[key], recordIds: [crown.recordId], phase: 0 },
      ...{ discount: null, choice: { groupId, recommended: i === 0 } },
    }));
    const plan = await offered(w, me, await saved(w, me, draft, { items }), addDays(DAY, 7));
    releaseOf(await sendRaw(w, me, plan));
    const paperId = (await papersOf(own.app))[0]?.id ?? '';
    const copy = await readPlan(own.app, paperId);
    const [a = '', b = ''] = copy.items.map((i) => i.id);
    const both = await sayRaw(own.app, paperId, copy, [
      [a, 'yes'],
      [b, 'yes'],
    ]);
    expect(refusal(both)).toEqual([400, 'validation_failed', 'one_of_choice']);
    const { plan: after } = await say(own.app, paperId, copy, [[b, 'yes']]);
    expect(after.items.find((i) => i.id === b)?.state).toBe('accepted');
    expect(after.state).toBe('answered');
  });

  it('nothing of another plan', async () => {
    const { app, paperId } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    expect((await sayRaw(app, paperId, copy, [[randomUUID(), 'yes']])).statusCode).toBe(400);
  });

  it('that takes back a booked treatment says that the appointment stands', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = ''] = ids;
    const first = await say(app, paperId, await readPlan(app, paperId), [[root, 'yes']]);
    const card = await bookingOf(w, { patientId, itemIds: [root], time: '09:00' });
    const seen = await readPlan(app, paperId);
    expect(seen.items[0]?.appointment).toEqual({ id: card.id, startsAt: card.start });
    const { plan: after, stillBooked } = await say(app, paperId, first.plan, [[root, 'no']]);
    expect(stillBooked).toEqual([
      { appointment: { id: card.id, startsAt: card.start }, itemIds: [root] },
    ]);
    expect(states(after)).toEqual(['declined', 'offered']);
    expect((await planAgain(w, { plan, patientId })).items[0]?.state).toBe('declined');
  });
});

describe('once', () => {
  it('a repeat is one answer, and other words under its command are refused', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const commandId = randomUUID();
    const yes = [[ids[0] ?? '', 'yes']] as const;
    const first = await say(app, paperId, copy, yes, { commandId });
    expect(await say(app, paperId, copy, yes, { commandId })).toEqual(first);
    const other = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'no']], { commandId });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
    expect(await answerRows(plan.id)).toHaveLength(1);
    // Even once the plan is over: what was said was taken.
    await stopRaw(w, me, await planAgain(w, { plan, patientId }), { reason: 'تجربة' });
    expect((await say(app, paperId, copy, yes, { commandId })).plan).toMatchObject({
      ...{ state: 'stopped', answersVersion: 2 },
    });
  });

  it('of two phones at once one answers and the other reads what it said', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const second = await w.phoneApp(app.phone);
    second.browser.version = KNOWS;
    const copy = await readPlan(app, paperId);
    const [root = ''] = ids;
    const both = await Promise.all([
      sayRaw(app, paperId, copy, [[root, 'yes']]),
      sayRaw(second, paperId, copy, [[root, 'no']]),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const lost = both.find((r) => r.statusCode === 409);
    expect(lost && refusedWith(lost)).toEqual([409, 'stale', 'open']);
    expect(await answerRows(plan.id)).toHaveLength(1);
  });
});

describe('refused with the plan as it is now', () => {
  it('the clinic answered, offered again, sent it, did a treatment, stopped it, took it back', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = '', pull = ''] = ids;
    const copy = await readPlan(app, paperId);
    const yes = [[root, 'yes']] as const;
    await saidAtClinic(w, me, plan, [[pull, 'yes']]);
    expect(refusedWith(await sayRaw(app, paperId, copy, yes))).toEqual([409, 'stale', 'open']);
    const next = await offeredAgain(w, plan, patientId, (body) => ({
      items: body.items.map((i) => ({ ...i, discount: { kind: 'percent', value: '10' } })),
    }));
    const seen = await readPlan(app, paperId);
    expect(refusedWith(await sayRaw(app, paperId, seen, yes))).toEqual([
      ...[409, 'newer_not_sent', 'newer_not_sent'],
    ]);
    releaseOf(await sendRaw(w, me, next));
    expect(refusedWith(await sayRaw(app, paperId, seen, yes))).toEqual([
      ...[409, 'offer_changed', 'open'],
    ]);
    // The refusal showed it: the dentist reads that it was opened.
    expect((await planAgain(w, { plan, patientId })).app.openedAt).not.toBeNull();
    const now = await readPlan(app, paperId);
    await stopRaw(w, me, await planAgain(w, { plan, patientId }), { reason: 'تجربة' });
    expect(refusedWith(await sayRaw(app, paperId, now, yes))).toEqual([
      ...[409, 'plan_stopped', 'stopped'],
    ]);
    releaseOf(await withdrawRaw(w, me, plan.id, { expectVersion: 2 }));
    expect(refusal(await sayRaw(app, paperId, now, yes))).toEqual([410, 'withdrawn']);
    expect(await answerRows(plan.id)).toHaveLength(1);
  });

  it('what is cancelled or done', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = '', pull = ''] = ids;
    await saidAtClinic(w, me, plan, [[root, 'yes']]);
    await stopRaw(w, me, await planAgain(w, { plan, patientId }), {
      ...{ items: [root], reason: 'تجربة' },
    });
    const copy = await readPlan(app, paperId);
    const both = [
      [root, 'no'],
      [pull, 'yes'],
    ] as const;
    // Not offered any more, as at the clinic.
    expect(refusedWith(await sayRaw(app, paperId, copy, both))).toEqual([409, 'stale', 'open']);
    const again = await sentPlan(w);
    const [done = '', other = ''] = again.ids;
    await saidAtClinic(w, me, again.plan, [[done, 'yes']]);
    await db().update(dentalPlanItem).set({ doneOn: DAY }).where(eq(dentalPlanItem.id, done));
    const res = await sayRaw(again.app, again.paperId, await readPlan(again.app, again.paperId), [
      [done, 'no'],
      [other, 'yes'],
    ]);
    expect(refusedWith(res)).toEqual([409, 'item_done', 'open']);
    expect(figures(res)).toMatchObject({ itemIds: [done] });
    expect(await answerRows(again.plan.id)).toHaveLength(1);
  });
});

describe('what is not kept', () => {
  it('the same said again, and more than fifty answers to a plan in a day', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const [root = ''] = ids;
    const first = await readPlan(app, paperId);
    expect((await say(app, paperId, first, [[root, 'open']])).plan.answersVersion).toBe(0);
    let { plan: copy } = await say(app, paperId, first, [[root, 'yes']]);
    expect((await say(app, paperId, copy, [[root, 'yes']])).plan).toEqual(copy);
    expect(await answerRows(plan.id)).toHaveLength(1);
    for (let i = 1; i < 50; i += 1) {
      if (i % 25 === 0) w.clock.advanceBy(61_000);
      copy = (await say(app, paperId, copy, [[root, i % 2 === 0 ? 'yes' : 'no']])).plan;
    }
    w.clock.advanceBy(61_000);
    expect(refusal(await sayRaw(app, paperId, copy, [[root, 'yes']]))).toEqual([
      ...[429, 'rate_limited'],
    ]);
    expect(await answerRows(plan.id)).toHaveLength(50);
  }, 60_000);
});

describe('who may', () => {
  /** A child of seven has these. */
  const FIRST_MOLARS = [
    [ROOT[0], 36, ROOT[2]],
    [PULL[0], 46, PULL[2]],
  ] as const;
  const RELATIVE = { sex: 'male', birthDate: '1980-01-01' };
  it('a parent for a child until it turns 18, named as the guardian', async () => {
    const year = Number(DAMASCUS_DAY.slice(0, 4)) - 7;
    const who = { ...LAILA, given: 'سامي' };
    const app = await w.phoneApp();
    app.browser.version = KNOWS;
    await app.self({ ...LAILA, given: 'خالد' }, RELATIVE);
    const child = { phone: app.phone, who, birthDate: `${String(year)}-01-01`, sex: 'male' };
    const chart = await w.chart(child);
    const person = await app.add('child', child.birthDate);
    await app.linkNamed('سامي', person.id, year);
    const { paperId, plan, ids } = await sentTo(w, app, chart.id, FIRST_MOLARS);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ mayAnswer: true, whyNot: null });
    await say(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    const now = await planAgain(w, { plan, patientId: chart.id });
    expect(now.answers[0]?.guardian).toEqual({ name: 'خالد سعيد التجريبي', relation: 'father' });
    // Eighteen today: the file closes before anything of it is read or said.
    const adult = `${String(Number(DAMASCUS_DAY.slice(0, 4)) - 18)}${DAMASCUS_DAY.slice(4)}`;
    await bornOn(chart.id, adult);
    const late = await sayRaw(app, paperId, { ...copy, answersVersion: 1 }, [
      [ids[1] ?? '', 'yes'],
    ]);
    expect(late.statusCode).toBe(404);
    expect(await answerRows(plan.id)).toHaveLength(1);
  });

  it('not another adult who reads the file by consent', async () => {
    const { app: giver, paperId, plan, ids } = await sentPlan(w);
    const app = await w.phoneApp();
    app.browser.version = KNOWS;
    await app.self({ ...LAILA, given: 'خالد' }, RELATIVE);
    const wife = await app.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    const { code } = ConsentCode.parse(
      ok(await giver.raw('POST', '/patient/consents/codes', { commandId: randomUUID() })),
    );
    const consent = { commandId: randomUUID(), code };
    ok(await app.raw('POST', `/patient/persons/${wife.id}/consent`, consent));
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ state: 'open', mayAnswer: false, whyNot: 'other_adult' });
    expect(copy.items.every((i) => !i.mayAnswer)).toBe(true);
    expect((await papersOf(app)).map((p) => p.mark)).toEqual([null]);
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'other_adult']);
    expect(await answerRows(plan.id)).toEqual([]);
    expect((await readPlan(giver, paperId)).mayAnswer).toBe(true);
  });

  it('not a brother or sister who has the child’s file', async () => {
    const birthDate = `${String(Number(DAMASCUS_DAY.slice(0, 4)) - 7)}-01-01`;
    const app = await w.phoneApp();
    app.browser.version = KNOWS;
    await app.self({ ...LAILA, given: 'خالد' }, RELATIVE);
    const who = { ...LAILA, given: 'سامي' };
    const chart = await w.chart({ phone: app.phone, who, birthDate, sex: 'male' });
    const person = await app.add('sibling', birthDate);
    await app.linkNamed('سامي', person.id, Number(birthDate.slice(0, 4)));
    const { paperId, plan, ids } = await sentTo(w, app, chart.id, FIRST_MOLARS);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ state: 'open', mayAnswer: false, whyNot: 'guardian_needed' });
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'guardian_needed']);
    expect(await answerRows(plan.id)).toEqual([]);
  });

  it('not a holder under 18', async () => {
    const birthDate = `${String(Number(DAMASCUS_DAY.slice(0, 4)) - 16)}-01-01`;
    const { app, paperId, ids } = await sentPlan(w, [ROOT, CROWN], { birthDate });
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ mayAnswer: false, whyNot: 'guardian_needed' });
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'guardian_needed']);
  });

  it('not a phone that only a clinic confirmed', async () => {
    const { app, paperId, ids } = await sentPlan(w, [ROOT, PULL]);
    await confirmedBy(app, w.clinic.clinicId);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ mayAnswer: false, whyNot: 'phone_unproven' });
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'phone_unproven']);
    await confirmedBy(app, null);
    expect((await readPlan(app, paperId)).mayAnswer).toBe(true);
  });

  it('nobody while the clinic is suspended: it could not read the answer', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const is = (status: 'active' | 'suspended') =>
      db().update(tenant).set({ status }).where(eq(tenant.id, w.clinic.clinicId));
    await is('suspended');
    try {
      expect(await readPlan(app, paperId)).toMatchObject({
        ...{ state: 'open', mayAnswer: false, whyNot: 'call_clinic' },
      });
      expect((await papersOf(app)).map((p) => p.mark)).toEqual([null]);
      const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
      expect(refusal(res)).toEqual([409, 'call_clinic']);
      expect(await answerRows(plan.id)).toEqual([]);
    } finally {
      await is('active');
    }
  });

  it('nobody of another account, nor a link that ended, nor without a session', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const yes = [[ids[0] ?? '', 'yes']] as const;
    const stranger = await withOwnChart(w);
    stranger.app.browser.version = KNOWS;
    expect((await sayRaw(stranger.app, paperId, copy, yes)).statusCode).toBe(404);
    await db()
      .update(chartLink)
      .set({ endedAt: w.clock.now() })
      .where(eq(chartLink.accountId, app.accountId));
    expect((await sayRaw(app, paperId, copy, yes)).statusCode).toBe(404);
    const nobody = new App({
      accountId: app.accountId,
      phone: app.phone,
      browser: new Browser(w.app, 'app'),
    });
    expect((await sayRaw(nobody, paperId, copy, yes)).statusCode).toBe(401);
    expect(await answerRows(plan.id)).toEqual([]);
  });

  it('so many times a minute', async () => {
    const { app, paperId, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const tries: number[] = [];
    for (let i = 0; i < 31; i += 1)
      tries.push(
        (await sayRaw(app, paperId, { ...copy, answersVersion: 9 }, [[ids[0] ?? '', 'yes']]))
          .statusCode,
      );
    expect(tries.slice(0, 5)).toEqual([409, 409, 409, 409, 409]);
    expect(tries.at(-1)).toBe(429);
  });
});

describe('after the last day', () => {
  it('nothing is taken, and what was said stays', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const [root = ''] = ids;
    await say(app, paperId, await readPlan(app, paperId), [[root, 'yes']]);
    await jumpTo(w, '08:00', addDays(DAY, 8));
    const copy = await readPlan(app, paperId);
    expect(refusedWith(await sayRaw(app, paperId, copy, [[root, 'no']]))).toEqual([
      ...[409, 'offer_expired', 'expired'],
    ]);
    expect(await answerRows(plan.id)).toHaveLength(1);
  });
});
