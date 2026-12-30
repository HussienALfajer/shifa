// What crosses the money of B-02 (its audit of 2026-12-30): a service charged by an agreement, by the
// visit's type, by a doctor's card or by reception is charged once when the work is done; what
// reception took off an invoice stays off when the work is corrected; an agreement whose plan was
// stopped waits to be reviewed once its work is taken back.
import { ServiceDetail } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { invoiceError, issueOf, openOf, parsed, putOf } from '../billing/invoices-support.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { addServiceOf } from '../clinical/extras-support.ts';
import { ask, draftOf } from '../clinical/teeth-support.ts';
import { put } from '../entitlements/support.ts';
import { get } from '../queue/support.ts';
import { createType } from '../scheduling/support.ts';
import { bookingOf } from './booking-support.ts';
import {
  agreed,
  agreedOne,
  atWork,
  type ChargeWorld,
  chargeWorld,
  invoiceNow,
  invoicesOf,
  itemOf,
  itemReviews,
  linesOf,
  onlyInvoice,
  planOfWork,
  previewStop,
  reviewsOf,
  scheduleOf,
  stopCharged,
  type Working,
  workIn,
} from './charge-support.ts';
import { planNow, setBilling } from './support.ts';

let w: ChargeWorld;
/** «قلع سن», whose own service is the extraction. */
let extractionType: string;
beforeAll(async () => {
  w = await chargeWorld(2030_05_03);
  extractionType = (await createType(w.world.app, w.owner, { name: 'قلع سن' })).id;
  const path = `/billing/services/${w.service.extraction}`;
  const { version } = ServiceDetail.parse(okBody(await get(w.world.app, path, w.owner)));
  const body = { expectVersion: version, appointmentTypeIds: [extractionType] };
  okBody(await put(w.world.app, path, body, w.owner));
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
/** A visit of the extraction's type. */
async function visitOf(patientId: string) {
  const { visitId } = await draftOf({ ...w, typeId: extractionType }, w.dentist, patientId);
  return workIn(w, { visitId, patientId }, w.dentist);
}
const card = async (work: Working, quantity = 1) => {
  const input = { serviceId: w.service.extraction, quantity };
  expect((await addServiceOf(w, w.dentist.cookie, work.visitId, input)).statusCode).toBeLessThan(
    300,
  );
};

describe('a treatment an agreement charges, in a visit whose type is that very service', () => {
  it('is not charged again by the draft its other work opens', async () => {
    const { plan, patientId, records } = await planOfWork(w, [OUT, ROOT]);
    await agreed(w, plan, [itemOf(plan)], [SUM]);
    const work = await visitOf(patientId);
    await work.done(records[1] ?? '', 36);
    const molar = [w.service.root_molar, 1, '300000', 'plan'];
    expect(await linesIn(work)).toEqual([[molar]]);
    expect(await work.done(records[0] ?? '', 38)).toMatchObject([{ how: 'in_agreement' }]);
    expect(await linesIn(work)).toEqual([[molar]]);
  });

  it('nor by one opened before the agreement, or by the doctor’s card', async () => {
    const { plan, patientId, records } = await planOfWork(w, [OUT, ROOT]);
    const work = await visitOf(patientId);
    await work.done(records[1] ?? '', 36);
    const { extraction, root_molar: molar } = w.service;
    expect((await linesIn(work)).flat()).toContainEqual([extraction, 1, '80000', null]);
    const now = await planNow(w, w.dentist.cookie, patientId, plan.id);
    await agreed(w, now, [itemOf(plan)], [SUM]);
    await work.done(records[0] ?? '', 38);
    expect(await linesIn(work)).toEqual([[[molar, 1, '300000', 'plan']]]);

    const other = await agreedOne(w, OUT, { currency: 'SYP', total: '80000' });
    const next = await atWork(w, other.patientId, w.dentist);
    await card(next);
    await next.done(other.record, 38);
    expect((await linesIn(next)).flat()).toEqual([]);
  });

  it('nor by reception, before the work or after it; the next visit of the type is charged', async () => {
    const { patientId, record } = await agreedOne(w, OUT, { currency: 'SYP', total: '80000' });
    const booked = async (time: string) => {
      const asked = { patientId, itemIds: [], time };
      const { id } = await bookingOf(w, asked, { typeId: extractionType, planItemIds: undefined });
      return id;
    };
    const opened = async (appointmentId: string) => {
      const body = { patientId, appointmentId, doctorMemberId: w.dentist.membershipId };
      return linesOf(parsed(await openOf(w.money, body), 201));
    };
    expect(await opened(await booked('09:00'))).toEqual([]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(record, 38);
    expect(await opened(await booked('09:30'))).toEqual([[w.service.extraction, 1, '80000', null]]);
  });
});

describe('a service typed on the visit’s invoice, then done on the teeth', () => {
  it('gives way on a draft, count for count', async () => {
    const { patientId, records } = await planOfWork(w, [OUT, OUT_TOO]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work, 3);
    await work.done(records[0] ?? '', 38);
    const { extraction } = w.service;
    expect(await linesIn(work)).toEqual([
      [
        [extraction, 2, '160000', null],
        [extraction, 1, '80000', 'plan'],
      ],
    ]);
    await work.done(records[1] ?? '', 48);
    const { totals, lines } = await onlyInvoice(w, work.visitId);
    expect([totals.total.minor, lines.map((l) => l.quantity)]).toEqual(['240000', [1, 1, 1]]);
  });

  it('issued before the work, waits to be reviewed: as many as were typed, and no more', async () => {
    const { patientId, records } = await planOfWork(w, [OUT, OUT_TOO]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work);
    await issueNow((await onlyInvoice(w, work.visitId)).id);
    expect(await work.done(records[0] ?? '', 38)).toMatchObject([{ how: 'waits_for_review' }]);
    expect(await work.done(records[1] ?? '', 48)).toMatchObject([{ how: 'added' }]);

    const other = await planOfWork(w, [OUT, OUT_TOO]);
    const both = await atWork(w, other.patientId, w.dentist);
    await card(both, 2);
    await issueNow((await onlyInvoice(w, both.visitId)).id);
    await both.done(other.records[0] ?? '', 38);
    await both.done(other.records[1] ?? '', 48);
    expect(await reviewsOf(both.visitId)).toEqual([
      ['not_charged', 1, null],
      ['not_charged', 1, null],
    ]);
  });
});

describe('what reception took off the invoice', () => {
  const as = (serviceId: string) => ({ ask: true, charges: [{ serviceId }] });
  const keeping = async (
    work: Working,
    off: Record<string, unknown>,
    line: Record<string, unknown> = {},
  ) => {
    const draft = await onlyInvoice(w, work.visitId);
    const lines = draft.lines.map(({ id, serviceId, quantity }) => ({
      ...{ id, serviceId, quantity, ...line },
    }));
    return parsed(await putOf(w.money, draft, { lines, ...off }, w.owner));
  };
  const PART = { discount: { kind: 'amount', value: '3000' }, discountReasonCode: 'other' };

  it('stays off when the only work is corrected, and is approved again when it is a larger share', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const { crown_zirconia: zirconia, crown_metal: metal } = w.service;
    const crown = await work.chair('crown', 25, { detail: 'zirconia', ...as(zirconia) });
    const before = await keeping(work, PART);
    expect(before.totals.discount.minor).toBe('3000');
    const change = async (detail: string, serviceId: string) =>
      work.charged(
        ask('change', crown.recordId, 25, await work.versionOf(25), { detail, ...as(serviceId) }),
      );
    await change('metal', metal);
    const after = await onlyInvoice(w, work.visitId);
    expect([after.totals.discount.minor, after.totals.total.minor]).toEqual(['3000', '3000']);
    expect(after.discountReasonCode).toBe('other');
    // It is half of what is left, more than was approved: who may, saves it again.
    await setBilling(w, { discountLimitPct: '30' });
    const res = await issueOf(w.money, after);
    expect([res.statusCode, invoiceError(res).code]).toEqual([403, 'discount_above_limit']);
    await setBilling(w, { discountLimitPct: '100' });
    // Work taken back for good takes its discount with it.
    await work.charged(ask('remove', crown.recordId, 25, await work.versionOf(25)));
    expect((await onlyInvoice(w, work.visitId)).totals.discount.minor).toBe('0');
  });

  it('stays off a line that gives way to the work, but not off a price that was agreed', async () => {
    const off = { discount: { kind: 'percent', value: '25' } };
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    await card(work);
    await keeping(work, { discountReasonCode: 'other' }, off);
    const { extraction } = w.service;
    await work.chair('extracted', 38, { reasonText: 'كسر', ...as(extraction) });
    expect(await linesIn(work)).toEqual([[[extraction, 1, '60000', 'chair']]]);

    const other = await planOfWork(w, [OUT]);
    const its = await atWork(w, other.patientId, w.dentist);
    await card(its);
    await keeping(its, { discountReasonCode: 'other' }, off);
    await its.done(other.records[0] ?? '', 38);
    expect(await linesIn(its)).toEqual([[[extraction, 1, '80000', 'plan']]]);
  });
});

describe('work of an agreement taken back after its plan was stopped', () => {
  it('waits to be reviewed; done again, it waits no more and is not charged twice', async () => {
    const { plan, patientId, records } = await planOfWork(w, [OUT, ROOT]);
    const itemId = itemOf(plan);
    await agreed(w, plan, [itemId], [SUM]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 38);
    await stopCharged(w, plan.id, await previewStop(w, plan.id));
    expect(await work.undo(records[0] ?? '', 38)).toMatchObject([{ how: 'waits_for_review' }]);
    expect(await itemReviews(itemId)).toEqual([['not_done', 1, null]]);
    expect(await work.done(records[0] ?? '', 38)).toMatchObject([{ how: 'in_agreement' }]);
    expect(await itemReviews(itemId)).toEqual([['not_done', 1, 'gone']]);
    expect((await linesIn(work)).flat()).toEqual([]);
    const after = await planNow(w, w.dentist.cookie, patientId, plan.id);
    expect(after.state).toBe('stopped');
  });
});
