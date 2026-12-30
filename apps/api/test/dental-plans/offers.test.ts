// Spec B-02a criteria 8, 11, 12, 14, 15 (slice B-02-02): an offer keeps the prices it was made with,
// whatever the list, the chart or the day do after; a new version asks about what is left alone.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { signedMouth } from '../clinical/teeth-papers-support.ts';
import { add, dentalAudit } from '../clinical/teeth-support.ts';
import { DAY, jumpTo, NEXT_DAY } from '../queue/support.ts';
import {
  discardRaw,
  figures,
  item,
  made,
  makeRaw,
  mouthWith,
  offered,
  offerRaw,
  type PlanWorld,
  planNow,
  planned,
  planOf,
  plansOf,
  planWorld,
  refusal,
  said,
  saved,
  saveRaw,
  savingItems,
  seenOf,
  setBilling,
  setPrice,
  states,
  stopRaw,
} from './support.ts';

let w: PlanWorld;
let me: string;
beforeAll(async () => {
  w = await planWorld(2030_01_02);
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const WEEK = addDays(DAY, 7);
/** A root canal and an extraction on a new chart, in a plan. */
async function draft() {
  const root = planned('root_canal', 36);
  const pull = planned('extracted', 48);
  const patientId = await mouthWith(w, [root, pull]);
  const plan = await made(w, me, patientId, [
    [root.recordId, 'root_molar'],
    [pull.recordId, 'extraction'],
  ]);
  return { plan, patientId, root, pull };
}
const now = (plan: { id: string }, patientId: string) => planNow(w, me, patientId, plan.id);
const swap = async (key: Parameters<typeof setPrice>[1], price: string, back: string) => {
  expect((await setPrice(w, key, price)).statusCode).toBe(200);
  return async () => {
    expect((await setPrice(w, key, back)).statusCode).toBe(200);
  };
};

describe('an offer', () => {
  it('is a numbered document with a last day, made once for a command', async () => {
    const { plan, patientId } = await draft();
    const body = { commandId: randomUUID(), validUntil: WEEK, seen: seenOf(plan) };
    const first = await offered(w, me, plan, WEEK, body);
    expect(first).toMatchObject({
      ...{ version: 2, state: 'offered', draftOf: null, renewal: null, answersVersion: 0 },
      offer: { validUntil: WEEK },
      allowed: ['write', 'answer', 'send', 'stop'],
    });
    expect(first.offer?.number).toMatch(/\d/);
    expect(states(first)).toEqual(['offered', 'offered']);
    expect((await offered(w, me, plan, WEEK, body)).offer).toEqual(first.offer);
    const rows = (await dentalAudit(w.clinic.clinicId, 'dental.plan_offered')).filter(
      (r) => r.targetId === plan.id,
    );
    expect(rows.map((r) => r.data)).toEqual([
      {
        ...{ patientId, version: 2, offer: 1, documentId: first.offer?.documentId },
        ...{ treatments: 2, validUntil: WEEK },
      },
    ]);
  });

  it('is refused with nothing in it, past days, and prices the member did not see', async () => {
    const { plan } = await draft();
    const empty = await saved(w, me, plan, { items: [] });
    expect(refusal(await offerRaw(w, me, empty, WEEK))).toEqual([
      ...[400, 'validation_failed', 'empty_plan'],
    ]);
    const { plan: other } = await draft();
    for (const day of [addDays(DAY, -1), addDays(DAY, 366)]) {
      expect(refusal(await offerRaw(w, me, other, day))).toEqual([
        ...[400, 'validation_failed', 'range'],
      ]);
    }
    expect(refusal(await offerRaw(w, me, other, WEEK, { seen: [] }))).toEqual([409, 'stale']);
    const back = await swap('extraction', '90000', '80000');
    try {
      expect(refusal(await offerRaw(w, me, other, WEEK))).toEqual([409, 'stale']);
      expect(refusal(await offerRaw(w, w.other.cookie, other, WEEK))).toEqual([403, 'forbidden']);
    } finally {
      await back();
    }
    expect((await offered(w, me, other, DAY)).offer?.validUntil).toBe(DAY);
  });

  it('keeps its prices, words and discount whatever the list does (criteria 8, 11)', async () => {
    const { plan, patientId } = await draft();
    const whole = [{ currency: 'SYP', kind: 'percent', value: '10' }];
    const priced = await saved(w, me, plan, { totalDiscounts: whole });
    const first = await offered(w, me, priced, WEEK);
    expect(first.items.map((i) => i.net?.minor)).toEqual(['270000', '72000']);
    const accepted = await said(w, me, first, [[item(first).id, 'yes']]);
    const back = await swap('root_molar', '500000', '300000');
    try {
      const later = await now(first, patientId);
      expect(later.items).toEqual(accepted.items);
      expect(later.totals).toEqual([
        {
          currency: 'SYP',
          before: { currency: 'SYP', minor: '380000' },
          net: { currency: 'SYP', minor: '342000' },
          accepted: { currency: 'SYP', minor: '270000' },
        },
      ]);
    } finally {
      await back();
    }
  });
});

describe('a new version (criterion 11)', () => {
  it('asks only about what is not accepted; the offer stands until it is made', async () => {
    const { plan, patientId } = await draft();
    const first = await offered(w, me, plan, WEEK);
    const accepted = await said(w, me, first, [[item(first).id, 'yes']]);
    const clean = {
      ...{ id: randomUUID(), serviceId: w.service.scaling, recordIds: [], phase: 0 },
      ...{ discount: null, choice: null },
    };
    const items = [...savingItems(accepted), clean];
    expect(items.map((i) => i.id)).toEqual([item(first, 1).id, clean.id]);
    const change = await saved(w, me, accepted, { items });
    expect(change).toMatchObject({ state: 'part', offer: first.offer });
    expect(change.items).toHaveLength(2);
    expect(change.draftOf?.items.map((i) => [i.id, i.state])).toEqual([
      [item(first, 1).id, 'draft'],
      [clean.id, 'draft'],
    ]);
    expect(change.draftOf?.totals?.map((t) => [t.net.minor, t.accepted.minor])).toEqual([
      ['430000', '300000'],
    ]);
    // What is accepted is settled: no save takes it back.
    const settled = [...savingItems(first), clean];
    expect(refusal(await saveRaw(w, me, change, { items: settled }))).toEqual([
      ...[400, 'validation_failed', 'item_settled'],
    ]);
    const second = await offered(w, me, change, addDays(DAY, 20));
    expect(states(second)).toEqual(['accepted', 'offered', 'offered']);
    expect(second.offer?.number).not.toBe(first.offer?.number);
    expect(second.answers.map((a) => a.offerNumber)).toEqual([first.offer?.number]);
    expect((await plansOf(w, me, patientId)).plans).toHaveLength(1);
  });

  it('a change dropped leaves the offer as it is; one left out is off the plan', async () => {
    const { plan, patientId, pull } = await draft();
    const first = await offered(w, me, plan, WEEK);
    const change = await saved(w, me, first, { items: savingItems(first).slice(0, 1) });
    const dropped = planOf(await discardRaw(w, me, change));
    expect(dropped).toMatchObject({ draftOf: null, offer: first.offer, state: 'offered' });
    const again = await saved(w, me, dropped, { items: savingItems(first).slice(0, 1) });
    const second = await offered(w, me, again, WEEK);
    expect(second.items.map((i) => i.id)).toEqual([item(first).id]);
    // Its record is free for another plan.
    expect((await plansOf(w, me, patientId)).free.map((f) => f.recordIds)).toEqual([
      [pull.recordId],
    ]);
  });

  it('a refused one stays refused at its terms, until it is asked again', async () => {
    const { plan } = await draft();
    const first = await offered(w, me, plan, WEEK);
    const refused = await said(w, me, first, [
      [item(first).id, 'yes'],
      [item(first, 1).id, 'no'],
    ]);
    expect(refused.state).toBe('part');
    const [no] = savingItems(refused);
    const kept = await saved(w, me, refused, { items: [no] });
    expect(kept.draftOf?.items.map((i) => i.state)).toEqual(['declined']);
    expect(refusal(await offerRaw(w, me, kept, WEEK))).toEqual([
      ...[400, 'validation_failed', 'empty_plan'],
    ]);
    const asked = await saved(w, me, kept, { items: [{ ...no, again: true }] });
    const second = await offered(w, me, asked, WEEK);
    expect(states(second)).toEqual(['accepted', 'offered']);
  });
});

describe('what the chart and the list did meanwhile (criteria 14, 15)', () => {
  it('a treatment whose tooth was pulled is impossible, and is not offered again', async () => {
    const { plan, patientId, root } = await draft();
    const first = await offered(w, me, plan, WEEK);
    const gone = add('extracted', 36, 1, { status: 'done_here', ends: [root.recordId] });
    await signedMouth(w, w.dentist, [gone.sent], patientId);
    const later = await now(first, patientId);
    expect(states(later)).toEqual(['impossible', 'offered']);
    expect(later.totals?.[0]?.net.minor).toBe('80000');
    const change = await saved(w, me, later, { items: savingItems(first) });
    const res = await offerRaw(w, me, change, WEEK);
    expect(refusal(res)).toEqual([409, 'record_ended']);
    expect(figures(res)['itemIds']).toEqual([item(first).id]);
    const without = await saved(w, me, change, { items: savingItems(first).slice(1) });
    expect((await offerRaw(w, me, without, WEEK)).statusCode).toBe(200);
  });

  it('one whose currency the branch no longer takes is not offered', async () => {
    const crown = planned('crown', 16);
    const patientId = await mouthWith(w, [crown]);
    const plan = await made(w, me, patientId, [[crown.recordId, 'crown_zirconia']]);
    const { branchId } = w.clinic;
    const off = await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY'] }] });
    expect(off.statusCode).toBe(200);
    try {
      const res = await offerRaw(w, me, plan, WEEK);
      expect(refusal(res)).toEqual([409, 'service_off']);
      expect(figures(res)['itemIds']).toEqual([item(plan).id]);
      const none = await makeRaw(w, me, patientId, [[crown.recordId, 'crown_zirconia']]);
      expect(refusal(none)).toEqual([400, 'validation_failed', 'no_price']);
    } finally {
      await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY', 'USD'] }] });
    }
    // Accepted, it holds the currency on until it is done or taken off (criterion 12 of A-06a).
    const first = await offered(w, me, plan, WEEK);
    const yes = await said(w, me, first, [[item(first).id, 'yes']]);
    const held = await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY'] }] });
    expect(refusal(held)).toEqual([409, 'currency_in_use']);
    expect(figures(held)['plans']).toMatchObject([{ planId: plan.id, currency: 'USD' }]);
    const stopped = planOf(await stopRaw(w, me, yes, { items: [item(yes).id], reason: 'عدل عنه' }));
    expect(states(stopped)).toEqual(['cancelled']);
    for (const enabled of [
      ['SYP', 'TRY'],
      ['SYP', 'TRY', 'USD'],
    ]) {
      expect((await setBilling(w, { branches: [{ branchId, enabled }] })).statusCode).toBe(200);
    }
  });
});

describe('the last day (criterion 12), after which nothing more is lived here', () => {
  it('passes for what is not accepted alone; a new offer is at the prices of its day', async () => {
    const { plan, patientId, pull } = await draft();
    const first = await offered(w, me, plan, DAY);
    const accepted = await said(w, me, first, [[item(first).id, 'yes']]);
    const { plan: other, patientId: elsewhere } = await draft();
    await offered(w, me, other, DAY);
    expect(accepted.renewal).toBeNull();
    await jumpTo(w, '09:00', NEXT_DAY);
    expect((await setPrice(w, 'extraction', '95000')).statusCode).toBe(200);
    expect((await setPrice(w, 'root_molar', '350000')).statusCode).toBe(200);
    const later = await now(first, patientId);
    expect(states(later)).toEqual(['accepted', 'expired']);
    expect(later.state).toBe('part');
    expect(item(later).net?.minor).toBe('300000');
    expect(later.renewal?.items.map((i) => [i.id, i.net?.minor])).toEqual([
      [item(first, 1).id, '95000'],
    ]);
    // Its record is held no more; the accepted one's is.
    expect((await plansOf(w, me, patientId)).free.map((f) => f.recordIds)).toEqual([
      [pull.recordId],
    ]);
    expect((await now(other, elsewhere)).state).toBe('expired');
    const second = await offered(w, me, later, addDays(NEXT_DAY, 5));
    expect(second.items.map((i) => [i.state, i.net?.minor])).toEqual([
      ['accepted', '300000'],
      ['offered', '95000'],
    ]);
  });
});
