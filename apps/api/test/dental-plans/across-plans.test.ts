// What crosses the slices of B-02 (its audit of 2026-12-30): a treatment whose record was carried out by
// other work, or whose tooth is gone, is neither accepted, agreed nor booked again; one that is on an
// invoice is not asked about, and no new offer leaves it out.
import { randomUUID } from 'node:crypto';
import type { DentalPlan } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jobScope, TenantDb } from '../../src/access/index.ts';
import { PLAN_CURRENCIES_PORT, type PlanCurrenciesPort } from '../../src/modules/billing/index.ts';
import { issueOf, parsed, voidOf } from '../billing/invoices-support.ts';
import { previewOf } from './app-support.ts';
import {
  agreed,
  agreeRaw,
  atWork,
  type ChargeWorld,
  chargeRows,
  chargeWorld,
  ended,
  invoiceNow,
  itemReviews,
  linesOf,
  onlyInvoice,
  planOfWork,
  reviewsFor,
  scheduleOf,
  WEEK,
} from './charge-support.ts';
import {
  answerRaw,
  item,
  made,
  mouthWith,
  offered,
  offerRaw,
  planNow,
  planned,
  refusal,
  said,
  saved,
  saving,
  savingItems,
  states,
} from './support.ts';

let w: ChargeWorld;
beforeAll(async () => {
  w = await chargeWorld(2030_05_02);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const CROWN = ['crown', 16, 'crown_zirconia'] as const;
const OUT = ['extracted', 48, 'extraction'] as const;
const now = (plan: DentalPlan, patientId: string) =>
  planNow(w, w.dentist.cookie, patientId, plan.id);
const issueNow = async (id: string) =>
  parsed(await issueOf(w.money, await invoiceNow(w, id), w.accountant.cookie));

/** A crown of 16 offered as zirconia or metal, not answered. */
async function choices() {
  const record = planned('crown', 16);
  const patientId = await mouthWith(w, [record]);
  const me = w.dentist.cookie;
  const draft = await made(w, me, patientId, [[record.recordId, 'crown_zirconia']]);
  const [one] = savingItems(draft);
  if (!one) throw new Error('no treatment');
  const groupId = randomUUID();
  const as = (recommended: boolean) => ({ choice: { groupId, recommended } });
  const { crown_metal: serviceId } = w.service;
  const items = [
    { ...one, ...as(true) },
    { ...one, id: randomUUID(), serviceId, ...as(false) },
  ];
  const plan = await offered(w, me, await saved(w, me, draft, { items }), WEEK);
  return { plan, patientId, record: record.recordId };
}

describe('a treatment whose record another work carried out', () => {
  it('refused here, then done by another plan: no yes, no agreement', async () => {
    const { plan, patientId, records } = await planOfWork(w, [CROWN, OUT], { yes: 1 });
    const me = w.dentist.cookie;
    const [crown, out] = [item(plan, 0).id, item(plan, 1).id];
    const first = await said(w, me, plan, [[out, 'no']]);
    const theirs = await made(w, me, patientId, [[records[1] ?? '', 'extraction']]);
    const second = await offered(w, me, theirs, WEEK);
    await said(w, me, second, [[item(second).id, 'yes']]);
    const work = await atWork(w, patientId, w.dentist);
    expect(await work.done(records[1] ?? '', 48)).toMatchObject([{ how: 'added' }]);

    const after = await now(first, patientId);
    expect(states(after)).toEqual(['accepted', 'declined']);
    expect(item(after, 1).allowed).not.toContain('answer');
    const copy = await previewOf(w, me, plan.id);
    expect(copy.items.map((i) => i.mayAnswer)).toEqual([true, false]);
    for (const answer of ['yes', 'open'] as const) {
      expect(refusal(await answerRaw(w, me, after, [[out, answer]]))).toEqual([409, 'stale']);
    }
    const parts = [scheduleOf('SYP', '80000')];
    const res = await agreeRaw(w, after, [out], parts);
    expect(refusal(res)).toEqual([409, 'item_not_accepted']);
    // What still waits is answered as before.
    expect(states(await said(w, me, after, [[crown, 'yes']]))).toEqual(['accepted', 'declined']);
  });

  it('done as work of no plan: neither choice is offered any more, and the plan is over', async () => {
    const { plan, patientId, record } = await choices();
    const me = w.dentist.cookie;
    const work = await atWork(w, patientId, w.dentist);
    expect(await work.done(record, 16)).toMatchObject([
      { how: 'waits_for_review', planItemId: null },
    ]);
    const after = await now(plan, patientId);
    expect([after.state, states(after)]).toEqual(['completed', ['impossible', 'impossible']]);
    expect(refusal(await answerRaw(w, me, after, [[item(after).id, 'yes']]))).toEqual([
      ...[409, 'stale'],
    ]);
    const [waits] = await reviewsFor(w, patientId);
    if (!waits) throw new Error('nothing waits');
    const { crown_zirconia: serviceId } = w.service;
    await ended(w, waits.id, { how: 'charge', serviceId, price: '15000', currency: 'USD' });
    expect(states(await now(plan, patientId))).toEqual(['impossible', 'impossible']);
    // Taken back, it waits for an answer again.
    await work.undo(record, 16);
    const back = await now(plan, patientId);
    expect([back.state, states(back)]).toEqual(['offered', ['offered', 'offered']]);
  });
});

describe('one of several choices done without a recorded yes', () => {
  it('is the choice: the others are not asked about, and the plan is done', async () => {
    const { plan, patientId, record } = await choices();
    const me = w.dentist.cookie;
    const work = await atWork(w, patientId, w.dentist);
    const charges = [{ planItemId: item(plan).id }];
    await work.done(record, 16, { ask: true, charges });
    const after = await now(plan, patientId);
    expect([after.state, states(after)]).toEqual(['completed', ['done', 'declined']]);
    expect(item(after, 1).allowed).not.toContain('answer');
    const copy = await previewOf(w, me, plan.id);
    expect(copy).toMatchObject({ state: 'completed', mayAnswer: false, whyNot: null });
    expect(refusal(await answerRaw(w, me, after, [[item(after, 1).id, 'yes']]))).toEqual([
      ...[409, 'item_done'],
    ]);
  });
});

describe('a refused treatment whose tooth is gone (criterion 15)', () => {
  it('is not accepted any more', async () => {
    const { plan, patientId, records } = await planOfWork(w, [ROOT, CROWN], { yes: 1 });
    const ends = records;
    const me = w.dentist.cookie;
    const first = await said(w, me, plan, [[item(plan, 1).id, 'no']]);
    const work = await atWork(w, patientId, w.dentist);
    await work.chair('extracted', 16, { reasonText: 'كسر', ends });
    const after = await now(first, patientId);
    expect(states(after)).toEqual(['accepted', 'declined']);
    expect(item(after, 1).allowed).not.toContain('answer');
    expect(refusal(await answerRaw(w, me, after, [[item(after, 1).id, 'yes']]))).toEqual([
      ...[409, 'stale'],
    ]);
  });
});

describe('a treatment that is on an invoice', () => {
  /** Done without a yes, issued, then taken back: the invoice still charges it. */
  async function charged() {
    const { plan, patientId, records } = await planOfWork(w, [ROOT, CROWN], { yes: 0 });
    const [root = '', crown = ''] = records;
    const work = await atWork(w, patientId, w.dentist);
    await work.done(root, 36);
    const { id } = await issueNow((await onlyInvoice(w, work.visitId)).id);
    await work.undo(root, 36);
    return { plan: await now(plan, patientId), patientId, work, root, crown, invoiceId: id };
  }

  it('is not asked about, and does not stop the answer to the others', async () => {
    const { plan, patientId } = await charged();
    const me = w.dentist.cookie;
    const [root, crown] = [item(plan, 0), item(plan, 1)];
    expect([root.state, root.charged?.by, root.allowed.includes('answer')]).toEqual([
      ...['offered', 'visit', false],
    ]);
    expect(crown.allowed).toContain('answer');
    const copy = await previewOf(w, me, plan.id);
    expect(copy.items.map((i) => [i.charged, i.mayAnswer])).toEqual([
      [true, false],
      [false, true],
    ]);
    // As the app sends the whole offer: what is on an invoice as it stands.
    const after = await said(w, me, plan, [
      [root.id, 'open'],
      [crown.id, 'yes'],
    ]);
    expect(states(after)).toEqual(['offered', 'accepted']);
    const no = await answerRaw(w, me, after, [[root.id, 'no']]);
    expect(refusal(no)).toEqual([409, 'item_charged']);
    expect((await now(after, patientId)).state).toBe('part');
  });

  it('agreed on: neither the clinic nor the patient is offered another answer', async () => {
    const { plan, patientId } = await planOfWork(w, [ROOT]);
    await agreed(w, plan, [item(plan).id], [scheduleOf('SYP', '300000')]);
    const after = await now(plan, patientId);
    expect(item(after).allowed).not.toContain('answer');
    expect(after.allowed).not.toContain('answer');
    const copy = await previewOf(w, w.dentist.cookie, plan.id);
    expect([copy.state, copy.mayAnswer, copy.whyNot]).toEqual(['answered', false, null]);
  });

  it('stays in the plan whatever is offered next, and is done again on its charge', async () => {
    const { plan, patientId, work, root, crown, invoiceId } = await charged();
    const me = w.dentist.cookie;
    // The draft of a new offer has only what still waits.
    const { items } = saving(plan);
    const wants = items
      .filter((i) => i.id !== item(plan).id)
      .map((i) => ({ ...i, discount: null }));
    const less = { kind: 'percent', value: '10' };
    const body = { items: wants.map((i) => ({ ...i, discount: less })) };
    const draft = await saved(w, me, plan, body);
    const next = await offered(w, me, draft, WEEK);
    expect(next.items.map((i) => i.id).toSorted()).toEqual(plan.items.map((i) => i.id).toSorted());
    expect(await work.done(root, 36)).toMatchObject([{ how: 'added', invoiceId }]);
    await work.done(crown, 16);
    const after = await now(plan, patientId);
    expect([after.state, states(after)]).toEqual(['completed', ['done', 'done']]);
    expect(await itemReviews(item(plan).id)).toEqual([['not_done', 1, 'gone']]);
    expect(await chargeRows(w.clinic.clinicId, item(plan).id)).toHaveLength(1);
  });

  it('taken off its invoice, it waits again beside a draft that was made without it', async () => {
    const { plan, patientId } = await charged();
    const me = w.dentist.cookie;
    const items = saving(plan).items.filter((i) => i.id !== item(plan).id);
    const less = { kind: 'percent', value: '10' };
    await saved(w, me, plan, { items: items.map((i) => ({ ...i, discount: less })) });
    const [waits] = await reviewsFor(w, patientId);
    if (!waits) throw new Error('nothing waits');
    await ended(w, waits.id, { how: 'reduce', reason: 'لم يُنجز', excessAs: null });
    const after = await now(plan, patientId);
    expect(after.draftOf?.items.map((i) => i.id).toSorted()).toEqual(
      plan.items.map((i) => i.id).toSorted(),
    );
    const again = await offerRaw(w, me, after, WEEK);
    expect(again.statusCode).toBe(200);
    expect(states(await now(after, patientId))).toEqual(['offered', 'offered']);
  });
});

describe('a plan with nothing left but what is on an invoice', () => {
  it('is not «stopped» while a member has yet to say what becomes of it', async () => {
    const { plan, patientId, records } = await planOfWork(w, [CROWN]);
    await agreed(w, plan, [item(plan).id], [scheduleOf('USD', '15000')]);
    const work = await atWork(w, patientId, w.dentist);
    await work.chair('extracted', 16, { reasonText: 'كسر', ends: records });
    const after = await now(plan, patientId);
    expect([after.state, states(after)]).toEqual(['accepted', ['impossible']]);
    expect((await previewOf(w, w.dentist.cookie, plan.id)).state).toBe('answered');
    expect(await itemReviews(item(plan).id)).toEqual([['impossible', 1, null]]);
  });
});

describe('a currency that work waits to be charged in', () => {
  it('is not switched off', async () => {
    const { plan, patientId, records } = await planOfWork(w, [['crown', 26, 'crown_metal']]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 26);
    const { id } = await issueNow((await onlyInvoice(w, work.visitId)).id);
    const inv = await invoiceNow(w, id);
    expect((await voidOf(w.money, inv, { reopenWithLines: false })).statusCode).toBe(200);
    const [waits] = await reviewsFor(w, patientId);
    expect(waits).toMatchObject({ cause: 'not_charged' });
    const { clinicId: tenantId, branchId } = w.clinic;
    const { app } = w.world.app;
    // Asked as the settings do; an open cash session of the branch would refuse it before.
    const held = await app.get(TenantDb).run(jobScope({ tenantId }), (tx) =>
      app.get<PlanCurrenciesPort>(PLAN_CURRENCIES_PORT).holding(tx, [
        { branchId, currency: 'USD' },
        { branchId, currency: 'TRY' },
      ]),
    );
    expect(held.filter((h) => h.planId === plan.id)).toMatchObject([{ branchId, currency: 'USD' }]);
    expect(linesOf(inv)).toHaveLength(1);
  });
});
