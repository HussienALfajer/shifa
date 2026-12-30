// Lines that reception, the visit's type or a doctor's card put on an invoice for a service that is then
// done on the teeth (spec B-02b criteria 1, 3, 9, 11; audit of B-02, second look): they give way once, come
// back when the work is undone, and no approval, price or review is lost between the two.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  invoiceError,
  issueOf,
  parsed,
  putOf,
  voided,
  voidOf,
} from '../billing/invoices-support.ts';
import { addServiceOf, removeServiceOf } from '../clinical/extras-support.ts';
import { ask } from '../clinical/teeth-support.ts';
import {
  agreed,
  atWork,
  type ChargeWorld,
  chargeWorld,
  ended,
  invoiceNow,
  invoicesOf,
  itemOf,
  itemReviews,
  linesOf,
  onlyInvoice,
  planOfWork,
  previewStop,
  pricesNow,
  reviewsFor,
  reviewsOf,
  scheduleOf,
  stopCharged,
  type Working,
} from './charge-support.ts';
import { type Body, planNow, saved, savingItems, setBilling, setPrice } from './support.ts';

let w: ChargeWorld;
beforeAll(async () => {
  w = await chargeWorld(2030_05_11);
  expect((await setPrice(w, 'crown_metal', '600000', 'SYP')).statusCode).toBe(200);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const OUT = ['extracted', 38, 'extraction'] as const;
const OUT_TOO = ['extracted', 48, 'extraction'] as const;
const SUM = scheduleOf('SYP', '80000');
const linesIn = async (work: Working) => (await invoicesOf(w, work.visitId)).map(linesOf);
const issueNow = async (id: string) =>
  parsed(await issueOf(w.money, await invoiceNow(w, id), w.accountant.cookie));
const card = async (work: Working, quantity = 1, serviceId = w.service.extraction) => {
  const input = { serviceId, quantity };
  const res = await addServiceOf(w, w.dentist.cookie, work.visitId, input);
  expect(res.statusCode).toBeLessThan(300);
};
const saving = async (work: Working, off: Body, line: Body = {}) => {
  const draft = await onlyInvoice(w, work.visitId);
  const lines = draft.lines.map(({ id, serviceId, quantity }) => ({
    ...{ id, serviceId, quantity, ...line },
  }));
  return parsed(await putOf(w.money, draft, { lines, ...off }, w.owner));
};
const as = (serviceId: string) => ({ ask: true, charges: [{ serviceId }] });
const typedAs = (units: number, minor: string) => [w.service.extraction, units, minor, null];
const doneAs = (minor: string, treatment = 'plan') => [w.service.extraction, 1, minor, treatment];
async function twoOut() {
  const { patientId, records } = await planOfWork(w, [OUT, OUT_TOO]);
  const work = await atWork(w, patientId, w.dentist);
  return { patientId, work, first: records[0] ?? '', second: records[1] ?? '' };
}

describe('typed lines and the work', () => {
  it('two typed and issued between the two works: the second waits, nothing is charged thrice', async () => {
    const { work, first, second } = await twoOut();
    await card(work, 2);
    await work.done(first, 38);
    await issueNow((await onlyInvoice(w, work.visitId)).id);
    expect(await work.done(second, 48)).toMatchObject([{ how: 'waits_for_review' }]);
    expect(await linesIn(work)).toEqual([[typedAs(1, '80000'), doneAs('80000')]]);
    expect(await reviewsOf(work.visitId)).toEqual([['not_charged', 1, null]]);
  });

  it('come back when the work is undone, and give way once however often it is done', async () => {
    const { work, first, second } = await twoOut();
    await card(work, 2);
    for (let round = 0; round < 2; round += 1) {
      await work.done(first, 38);
      expect(await linesIn(work)).toEqual([[typedAs(1, '80000'), doneAs('80000')]]);
      await work.undo(first, 38);
      expect(await linesIn(work)).toEqual([[typedAs(2, '160000')]]);
    }
    await work.done(first, 38);
    await work.done(second, 48);
    expect(await linesIn(work)).toEqual([[doneAs('80000'), doneAs('80000')]]);
    await work.undo(second, 48);
    expect((await linesIn(work)).flat()).toEqual(
      expect.arrayContaining([typedAs(1, '80000'), doneAs('80000')]),
    );
  });

  it('go to the work that takes the place of another, and come back with their discount', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work);
    const off = { discount: { kind: 'percent', value: '25' } };
    await saving(work, { discountReasonCode: 'other' }, off);
    const { extraction } = w.service;
    const said = { reasonText: 'كسر', ...as(extraction) };
    const out = await work.chair('extracted', 38, said);
    const change = async (body: Body) =>
      work.charged(ask('change', out.recordId, 38, await work.versionOf(38), body));
    await change({ reasonText: 'كسر عميق', ...as(extraction) });
    expect(await linesIn(work)).toEqual([[doneAs('60000', 'chair')]]);
    await work.charged(ask('remove', out.recordId, 38, await work.versionOf(38)));
    expect(await linesIn(work)).toEqual([[typedAs(1, '60000')]]);
  });

  it('of two at a share off each, the one that is done has it too', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work, 2);
    const off = { discount: { kind: 'percent', value: '25' } };
    await saving(work, { discountReasonCode: 'other' }, off);
    await work.chair('extracted', 38, { reasonText: 'كسر', ...as(w.service.extraction) });
    expect(await linesIn(work)).toEqual([[typedAs(1, '60000'), doneAs('60000', 'chair')]]);
  });

  it('are taken once by the work of an agreement, done and undone', async () => {
    const { patientId, records, plan } = await planOfWork(w, [OUT, ROOT]);
    await agreed(w, plan, [itemOf(plan)], [SUM]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work, 3);
    for (let round = 0; round < 2; round += 1) {
      await work.done(records[0] ?? '', 38);
      expect(await linesIn(work)).toEqual([[typedAs(2, '160000')]]);
      await work.undo(records[0] ?? '', 38);
      expect(await linesIn(work)).toEqual([[typedAs(2, '160000')]]);
    }
  });
});

describe('typed lines and work above what was agreed', () => {
  it('are back when it is undone, but for those the agreement has', async () => {
    const { patientId, records, plan } = await planOfWork(w, [OUT, ROOT]);
    const itemId = itemOf(plan);
    await agreed(w, plan, [itemId], [SUM]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work, 2);
    const two = { charges: [{ planItemId: itemId, count: 2 }] };
    for (let round = 0; round < 2; round += 1) {
      await work.done(records[0] ?? '', 38, two);
      expect(await linesIn(work)).toEqual([[doneAs('80000')]]);
      await work.undo(records[0] ?? '', 38);
      expect(await linesIn(work)).toEqual([[typedAs(1, '80000')]]);
    }
  });
});

describe('typed lines and work that is corrected', () => {
  it('to a service typed too: that line gives way, and the first comes back', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const { filling_two: two } = w.service;
    const said = { surfaces: ['O', 'D'] };
    await card(work, 1, two);
    const filled = await work.chair('filling', 24, { ...said, ...as(two) });
    expect(await linesIn(work)).toEqual([[[two, 1, '100000', 'chair']]]);
    // One more is typed after it: the same filling corrected takes neither it nor its own line again.
    await card(work, 1, two);
    const change = { surfaces: ['O', 'M'], ...as(two) };
    await work.charged(ask('change', filled.recordId, 24, await work.versionOf(24), change));
    const both = (await linesIn(work)).flat();
    expect(both).toHaveLength(2);
    expect(both).toEqual(
      expect.arrayContaining([
        [two, 1, '100000', null],
        [two, 1, '100000', 'chair'],
      ]),
    );

    const crown = await atWork(w, patientId, w.dentist);
    const { crown_metal: metal, crown_zirconia: zirconia } = w.service;
    await card(crown, 1, metal);
    const made = await crown.chair('crown', 25, { detail: 'metal', ...as(metal) });
    await card(crown, 1, zirconia);
    const to = { detail: 'zirconia', ...as(zirconia) };
    await crown.charged(ask('change', made.recordId, 25, await crown.versionOf(25), to));
    expect((await linesIn(crown)).flat()).toEqual(
      expect.arrayContaining([
        [metal, 1, '600000', null],
        [zirconia, 1, '15000', 'chair'],
      ]),
    );
    expect((await linesIn(crown)).flat()).toHaveLength(2);
  });

  it('in another visit: they come back where they were, and that one gets no invoice', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work);
    const said = { reasonText: 'كسر', ...as(w.service.extraction) };
    const out = await work.chair('extracted', 38, said);
    const next = await atWork(w, patientId, w.other);
    const wrong = { wrongReason: 'سُجّل على سن أخرى' };
    await next.charged(ask('mark_wrong', out.recordId, 38, await next.versionOf(38), wrong));
    expect(await linesIn(work)).toEqual([[typedAs(1, '80000')]]);
    expect(await linesIn(next)).toEqual([]);
  });

  it('a card comes back as the doctor’s own, who may take it off', async () => {
    const { work, first } = await twoOut();
    await card(work);
    await work.done(first, 38);
    await work.undo(first, 38);
    const [line] = (await onlyInvoice(w, work.visitId)).lines;
    const res = await removeServiceOf(w, w.dentist.cookie, work.visitId, line?.id ?? '');
    expect(res.statusCode).toBe(204);
    expect(await linesIn(work)).toEqual([[]]);
  });
});

describe('what was approved or entered', () => {
  it('is not approved in another currency', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const { crown_zirconia: zirconia, crown_metal: metal } = w.service;
    const crown = await work.chair('crown', 25, { detail: 'metal', ...as(metal) });
    await setBilling(w, { discountLimitPct: '10' });
    try {
      const half = { discount: { kind: 'percent', value: '50' }, discountReasonCode: 'other' };
      expect((await saving(work, half)).totals.total.minor).toBe('300000');
      const body = { detail: 'zirconia', ...as(zirconia) };
      await work.charged(ask('change', crown.recordId, 25, await work.versionOf(25), body));
      const now = await onlyInvoice(w, work.visitId);
      expect([now.currency, now.totals.total.minor]).toEqual(['USD', '7500']);
      const res = await issueOf(w.money, now);
      expect([res.statusCode, invoiceError(res).code]).toEqual([403, 'discount_above_limit']);
    } finally {
      await setBilling(w, { discountLimitPct: '100' });
    }
  });

  it('is what a reviewed work is charged, whatever was off the line it replaces', async () => {
    const { patientId, work, first } = await twoOut();
    await card(work);
    await issueNow((await onlyInvoice(w, work.visitId)).id);
    await work.done(first, 38);
    await card(work);
    const draftNow = async () =>
      (await invoicesOf(w, work.visitId)).find((i) => i.state === 'draft');
    const draft = await draftNow();
    if (!draft) throw new Error('no second draft');
    const lines = draft.lines.map(({ id, serviceId, quantity }) => ({
      ...{ id, serviceId, quantity, discount: { kind: 'percent', value: '25' } },
    }));
    parsed(await putOf(w.money, draft, { lines, discountReasonCode: 'other' }, w.owner));
    const [row] = await reviewsFor(w, patientId);
    const id = row?.id ?? '';
    const { extraction: serviceId } = w.service;
    const price = (await pricesNow(w, id)).find((p) => p.serviceId === serviceId)?.amount;
    expect(price?.minor).toBe('80000');
    await ended(w, id, { how: 'charge', serviceId, price: '80000', currency: 'SYP' });
    expect(linesOf(await draftNow())).toEqual([doneAs('80000')]);
  });

  it('of a plan’s total, is off what is still asked alone', async () => {
    const { plan, patientId, records } = await planOfWork(w, [ROOT, OUT], { yes: 0 });
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    await issueNow((await onlyInvoice(w, work.visitId)).id);
    await work.undo(records[0] ?? '', 36);
    const me = w.dentist.cookie;
    const now = await planNow(w, me, patientId, plan.id);
    const items = savingItems(now).filter((i) => i.recordIds[0] === records[1]);
    const totalDiscounts = [{ currency: 'SYP', kind: 'amount', value: '40000' }];
    const draft = await saved(w, me, now, { items, totalDiscounts, discountReasonCode: 'other' });
    const [asked] = (draft.draftOf ?? draft).items.filter((i) => i.recordIds[0] === records[1]);
    expect(asked?.net?.minor).toBe('40000');
  });
});

describe('an agreement of a stopped plan, its work undone and its invoice voided', () => {
  it('is not on the draft that opens again, and nothing waits of it', async () => {
    const { plan, patientId, records } = await planOfWork(w, [OUT, ROOT]);
    const itemId = itemOf(plan);
    const [inv] = await agreed(w, plan, [itemId], [SUM]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 38);
    await stopCharged(w, plan.id, await previewStop(w, plan.id));
    await work.undo(records[0] ?? '', 38);
    const res = await voidOf(w.money, await invoiceNow(w, inv?.id ?? ''), {
      reopenWithLines: true,
    });
    const { replacement } = voided(res);
    expect(replacement?.lines ?? []).toEqual([]);
    expect(await itemReviews(itemId)).toEqual([['not_done', 1, 'gone']]);
  });
});
