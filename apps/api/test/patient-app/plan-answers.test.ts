// Spec B-02a criteria 17 to 19 (slice B-02-04): the patient answers a plan from the app. What is
// taken, who may say it, every refusal with the plan as it is now, one answer for a repeat or for two
// phones at once, and that nothing is charged, booked or cancelled by it.
import { randomUUID } from 'node:crypto';
import { PlanCopy } from '@shifa/contracts';
import { dentalAppAnswer, dentalPlanItem, invoice, releaseOpening } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import {
  CROWN,
  KNOWS,
  offeredAgain,
  type PlanApps,
  papersOf,
  planAgain,
  planApps,
  readPlan,
  releaseOf,
  say,
  sayRaw,
  sendRaw,
  sentPlan,
  withdrawRaw,
} from '../dental-plans/app-support.ts';
import { bookingOf, bookRaw } from '../dental-plans/booking-support.ts';
import { agreed, scheduleOf } from '../dental-plans/charge-support.ts';
import {
  answerRows,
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
import { DAY, jumpTo } from '../queue/support.ts';
import { auditOf, db, ok, withOwnChart } from './support.ts';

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
      /ليلى|300000|عصب|\+963|(?<![0-9a-f-])36(?![0-9a-f-])/,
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

  it('a repeat after a newer offer was sent shows it, and that is a reading of it', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const commandId = randomUUID();
    const yes = [[ids[0] ?? '', 'yes']] as const;
    await say(app, paperId, copy, yes, { commandId });
    const next = await offeredAgain(w, plan, patientId);
    const { version } = releaseOf(await sendRaw(w, me, next));
    const { plan: now } = await say(app, paperId, copy, yes, { commandId });
    expect(now.offerNumber).not.toBe(copy.offerNumber);
    expect(version).toBeGreaterThan(1);
    const opened = db().select().from(releaseOpening);
    expect(await opened.where(eq(releaseOpening.releaseId, paperId))).toContainEqual(
      expect.objectContaining({ version }),
    );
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

  it('what is on an invoice: the plan comes with it, and takes the rest', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = '', pull = ''] = ids;
    const both = [
      [root, 'no'],
      [pull, 'yes'],
    ] as const;
    await saidAtClinic(w, me, plan, [[root, 'yes']]);
    const copy = await readPlan(app, paperId);
    // While they read, reception agrees with them on installments of it.
    const { net } = (await planAgain(w, { plan, patientId })).items[0] ?? {};
    if (!net) throw new Error('no price');
    const now = await planAgain(w, { plan, patientId });
    await agreed(w, now, [root], [scheduleOf(net.currency, net.minor, '0')]);
    const res = await sayRaw(app, paperId, copy, both);
    expect(refusedWith(res)).toEqual([409, 'item_charged', 'open']);
    const after = PlanCopy.parse(figures(res)['planCopy']);
    expect(after.items.map((i) => [i.charged, i.mayAnswer])).toEqual([
      [true, false],
      [false, true],
    ]);
    const { plan: taken } = await say(app, paperId, after, [[pull, 'yes']]);
    expect(states(taken)).toEqual(['accepted', 'accepted']);
  });
});

describe('what is not kept', () => {
  it('the same said again, and more than fifty answers to a plan in a day', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const [root = ''] = ids;
    const first = await readPlan(app, paperId);
    // «Not yet» is an answer the first time.
    let { plan: copy } = await say(app, paperId, first, [[root, 'open']]);
    expect(copy.answersVersion).toBe(1);
    expect((await say(app, paperId, copy, [[root, 'open']])).plan).toEqual(copy);
    copy = (await say(app, paperId, copy, [[root, 'yes']])).plan;
    expect((await say(app, paperId, copy, [[root, 'yes']])).plan).toEqual(copy);
    expect(await answerRows(plan.id)).toHaveLength(2);
    for (let i = 1; i < 49; i += 1) {
      if (i % 25 === 0) w.clock.advanceBy(61_000);
      copy = (await say(app, paperId, copy, [[root, i % 2 === 0 ? 'yes' : 'no']])).plan;
    }
    w.clock.advanceBy(61_000);
    expect(refusal(await sayRaw(app, paperId, copy, [[root, 'no']]))).toEqual([
      ...[429, 'rate_limited'],
    ]);
    expect(await answerRows(plan.id)).toHaveLength(50);
  }, 60_000);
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
