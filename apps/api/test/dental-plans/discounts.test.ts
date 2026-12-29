// Spec B-02a criteria 8, 11, 12 (slice B-02-02): a discount above the clinic's limit stands for the
// money and the share it was given for, whoever writes the plan after; one within the limit is never
// measured again; and what is no number is refused before anything is worked out from it.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { DAY, jumpTo, NEXT_DAY } from '../queue/support.ts';
import { patch } from '../team/support.ts';
import {
  discardRaw,
  item,
  made,
  newChart,
  offered,
  offerRaw,
  type PlanWorld,
  planNow,
  planOf,
  planWorld,
  refusal,
  said,
  saved,
  saveRaw,
  savingItems,
  setPrice,
  takeOverRaw,
} from './support.ts';

let w: PlanWorld;
let me: string;
/** May give a discount above the limit. */
let giver: string;
beforeAll(async () => {
  w = await planWorld(2030_01_07);
  me = w.dentist.cookie;
  giver = w.other.cookie;
  const permissions = [{ key: 'billing.discount.above_limit', granted: true }];
  okBody(
    await patch(w.world.app, `/team/members/${w.other.membershipId}`, { permissions }, w.owner),
  );
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const WEEK = addDays(DAY, 7);
const fresh = (key: keyof PlanWorld['service'], extra: object = {}) => ({
  ...{ id: randomUUID(), serviceId: w.service[key], recordIds: [] as string[], phase: 0 },
  ...{ discount: null, choice: null },
  ...extra,
});
const HALF = { kind: 'percent', value: '50' };
const LIMIT = [403, 'discount_limit'];

describe('one above the limit (criterion 8)', () => {
  /** Half off a scaling, given by who may, in a plan that is `me`'s by now. */
  async function approved() {
    const patientId = await newChart(w);
    const plan = await made(w, giver, patientId, []);
    const items = [fresh('scaling', { discount: HALF })];
    const given = await saved(w, giver, plan, { items, discountReasonCode: 'humanitarian' });
    expect(given.discountReasonCode).toBe('humanitarian');
    return { patientId, plan: planOf(await takeOverRaw(w, me, given)) };
  }

  it('stands for who takes the plan over, as it was given, and is read on after the offer', async () => {
    const { plan } = await approved();
    expect((await saved(w, me, plan, { name: 'اسم آخر' })).discountReasonCode).toBe('humanitarian');
    const less = { items: [{ ...savingItems(plan)[0], count: 1 }], name: plan.name };
    const now = await saved(w, me, { ...plan, version: plan.version + 1 }, less);
    expect((await offered(w, me, now, WEEK)).discountReasonCode).toBe('humanitarian');
  });

  it('covers neither more of it, nor another treatment, nor what comes after the offer', async () => {
    const { plan } = await approved();
    const [one] = savingItems(plan);
    const larger = [
      [{ ...one, count: 50 }],
      [one, fresh('scaling', { discount: HALF })],
      // A larger share.
      [fresh('scaling', { discount: { kind: 'percent', value: '60' } })],
    ];
    for (const items of larger) {
      const body = { items, discountReasonCode: 'humanitarian' };
      expect(refusal(await saveRaw(w, me, plan, body))).toEqual(LIMIT);
    }
    const first = await offered(w, me, plan, WEEK);
    expect(first).toMatchObject({ discountReasonCode: 'humanitarian' });
    // What was offered goes on; a new one at the same share is not covered by it.
    const same = await saved(w, me, first, { items: [...savingItems(first), fresh('scaling')] });
    expect(same.draftOf?.items.map((i) => i.net?.minor)).toEqual(['25000', '50000']);
    const more = [...savingItems(first), fresh('scaling', { discount: HALF })];
    expect(refusal(await saveRaw(w, me, same, { items: more }))).toEqual(LIMIT);
    const second = await offered(w, me, same, WEEK);
    expect(second).toMatchObject({ discountReasonCode: 'humanitarian' });
  });

  it('is asked again when the price it was given for went up before the offer', async () => {
    const { plan, patientId } = await approved();
    expect((await setPrice(w, 'scaling', '60000')).statusCode).toBe(200);
    try {
      const now = await planNow(w, me, patientId, plan.id);
      expect(item(now).net?.minor).toBe('30000');
      expect(refusal(await offerRaw(w, me, now, WEEK))).toEqual(LIMIT);
    } finally {
      expect((await setPrice(w, 'scaling', '50000')).statusCode).toBe(200);
    }
    expect((await offerRaw(w, me, plan, WEEK)).statusCode).toBe(200);
  });
});

describe('what is no discount', () => {
  it('is refused where it stands, of a treatment and of a total', async () => {
    const plan = await made(w, me, await newChart(w), []);
    const wrong = [
      ...['1.5', 'x', '', '-1', '01'].map((value) => ({ kind: 'amount', value })),
      ...['x', '100.01', '7,5'].map((value) => ({ kind: 'percent', value })),
    ];
    for (const discount of wrong) {
      const own = await saveRaw(w, me, plan, { items: [fresh('scaling', { discount })] });
      expect(refusal(own), discount.value).toEqual([400, 'validation_failed', 'discount_value']);
      const whole = await saveRaw(w, me, plan, {
        items: [fresh('scaling')],
        totalDiscounts: [{ currency: 'SYP', ...discount }],
      });
      expect(refusal(whole), discount.value).toEqual([400, 'validation_failed', 'discount_value']);
    }
  });
});

describe('one within the limit, offered already (criteria 11, 12)', () => {
  const TEN = [{ currency: 'USD', kind: 'percent', value: '10' }];

  it('is not measured again: not what is left beside an accepted one, nor its rounding', async () => {
    // 10% of 33.35 is 3.335, taken off as 3.34: 10.015% when measured again.
    expect((await setPrice(w, 'scaling', '3335', 'USD')).statusCode).toBe(200);
    const patientId = await newChart(w);
    const draft = await made(w, me, patientId, []);
    const items = [fresh('scaling')];
    const plan = await saved(w, me, draft, { items, totalDiscounts: TEN });
    const first = await offered(w, me, plan, DAY);
    const net = item(first).net?.minor;
    expect(net).toBe('3001');
    const same = await saved(w, me, first);
    expect(same.draftOf?.items.map((i) => i.net?.minor)).toEqual([net]);
    // A second discount on the total is measured with the first.
    expect(refusal(await saveRaw(w, me, same, { totalDiscounts: TEN }))).toEqual(LIMIT);
    await discardRaw(w, me, same);

    const [a, b] = [
      fresh('scaling'),
      fresh('scaling', { discount: { kind: 'percent', value: '10' } }),
    ];
    const totalDiscounts = [{ currency: 'USD', kind: 'percent', value: '5' }];
    const two = await made(w, me, await newChart(w), []);
    const both = await saved(w, me, two, { items: [a, b], totalDiscounts });
    const yes = await said(w, me, await offered(w, me, both, DAY), [[a.id, 'yes']]);
    // Alone it has more than 14% off.
    expect((await saveRaw(w, me, yes)).statusCode).toBe(200);

    await jumpTo(w, '09:00', NEXT_DAY);
    const over = await planNow(w, me, patientId, first.id);
    expect(over.renewal?.items.map((i) => i.net?.minor)).toEqual([net]);
    expect((await offerRaw(w, me, over, addDays(NEXT_DAY, 5))).statusCode).toBe(200);
  });
});
