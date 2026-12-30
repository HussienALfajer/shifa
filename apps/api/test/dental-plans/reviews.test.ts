// Spec B-02b criteria 5, 8, 11, 13, 15 (slice B-02-07): «حسابات تحتاج مراجعة», who reads it, and the
// three ends of a row.
import { randomUUID } from 'node:crypto';
import { dentalPlan } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditOf } from '../billing/credit-support.ts';
import { issueOf, parsed, voided, voidOf } from '../billing/invoices-support.ts';
import { add, dentalPack } from '../clinical/teeth-support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { rewritten } from '../reports/reports-support.ts';
import { activeMember } from '../team/support.ts';
import {
  agreedOne,
  atWork,
  type ChargeWorld,
  chargeRows,
  chargeWorld,
  doneRows,
  ended,
  endRaw,
  heldRows,
  invoiceNow,
  itemOf,
  itemReviews,
  linesOf,
  onlyInvoice,
  payIn,
  planOfWork,
  reviewsFor,
  reviewsNow,
  reviewsOf,
  reviewsRaw,
} from './charge-support.ts';
import { figures, planNow, refusal, setBilling } from './support.ts';

let w: ChargeWorld;
let me: string;
const tenantId = () => w.clinic.clinicId;
beforeAll(async () => {
  w = await chargeWorld(2030_04_07);
  me = w.dentist.cookie;
  await setBilling(w, { discountLimitPct: '10' });
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const syp = (minor: string) => ({ currency: 'SYP', minor });
const SYP = { currency: 'SYP', total: '300000' };
const ROOT = ['root_canal', 36, 'root_molar'] as const;
/** Work nothing priced fits: a veneer. */
async function veneer() {
  const { patientId } = await planOfWork(w, [ROOT]);
  const work = await atWork(w, patientId, w.dentist);
  const { recordId } = await work.chair('veneer', 21);
  const [row] = await reviewsFor(w, patientId);
  if (!row) throw new Error('nothing to review');
  return { patientId, work, recordId, row };
}
/** A treatment of a plan done, its invoice issued, then voided for good. */
async function voidedRoot() {
  const { plan, patientId, records } = await planOfWork(w, [ROOT]);
  const work = await atWork(w, patientId, w.dentist);
  await work.done(records[0] ?? '', 36);
  const inv = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
  voided(await voidOf(w.money, inv, { reopenWithLines: false }));
  const [row] = await reviewsFor(w, patientId);
  if (!row) throw new Error('nothing to review');
  return { plan, patientId, work, record: records[0] ?? '', inv, row };
}
/** The same, taken back once its invoice was issued. */
async function takenBack({ paid }: { paid?: string } = {}) {
  const { plan, patientId, records } = await planOfWork(w, [ROOT]);
  const work = await atWork(w, patientId, w.dentist);
  const record = records[0] ?? '';
  await work.done(record, 36);
  const inv = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
  if (paid !== undefined) await payIn(w, inv.id, 'SYP', paid);
  await work.undo(record, 36);
  const [row] = await reviewsFor(w, patientId);
  if (!row) throw new Error('nothing to review');
  return { plan, patientId, work, record, inv, row };
}

describe('the list', () => {
  it('says what each row is about, what it is worth and how it may end', async () => {
    const [a, b, c] = [await veneer(), await voidedRoot(), await takenBack()];
    const impossible = await agreedOne(w, ROOT, SYP);
    const work = await atWork(w, impossible.patientId, w.dentist);
    await work.chair('extracted', 36, { ends: [impossible.record], reasonText: 'كُسر' });
    expect(a.row).toMatchObject({
      ...{ cause: 'no_price', invoice: null, amount: null, allowed: ['charge', 'leave'] },
      treatment: { serviceId: null, name: 'وجه', teeth: [21], count: 1, planId: null },
      patient: { id: a.patientId, name: expect.any(String) as unknown },
    });
    expect(b.row).toMatchObject({
      ...{ cause: 'not_charged', invoice: null, amount: syp('300000') },
      treatment: {
        ...{ serviceId: w.service.root_molar, teeth: [36], planId: b.plan.id },
        planName: b.plan.name,
      },
    });
    expect(c.row).toMatchObject({
      ...{ cause: 'not_done', amount: syp('300000'), allowed: ['reduce', 'leave'] },
      invoice: { id: c.inv.id, number: c.inv.number, state: 'issued' },
    });
    const gone = await reviewsFor(w, impossible.patientId);
    expect(gone.find((r) => r.cause === 'impossible')).toMatchObject({
      ...{ invoice: { id: impossible.inv.id }, amount: syp('300000') },
      treatment: { doctorName: expect.any(String) as unknown, planId: impossible.plan.id },
    });
    const { rows, count } = await reviewsNow(w);
    expect(count).toBe(rows.length);
    const of = [a, b, c].map((x) => x.row.id);
    expect(rows.map((r) => r.id).filter((id) => of.includes(id))).toEqual(of);
  });

  it('waits where the work was done, whatever branch its plan is of', async () => {
    const of = (branchId: string) =>
      activeMember(w.world, w.clinic, [{ role: 'accountant', branchId }]);
    const here = await of(w.clinic.branchId);
    const beside = await of(w.money.second);
    const { patientId, plan, row } = await voidedRoot();
    await rewritten((tx) =>
      tx.update(dentalPlan).set({ branchId: w.money.second }).where(eq(dentalPlan.id, plan.id)),
    );
    expect((await reviewsFor(w, patientId, here.cookie)).map((r) => r.id)).toEqual([row.id]);
    expect(await reviewsFor(w, patientId, beside.cookie)).toEqual([]);
    expect(refusal(await endRaw(w, row.id, leave, beside.cookie))).toEqual([404, 'not_found']);
  });

  it('is of who charges invoices, a dentist of their own patients', async () => {
    const { patientId, row } = await takenBack();
    const [desk] = await reviewsFor(w, patientId, w.desk.cookie);
    // Reducing is of who voids invoices.
    expect(desk?.allowed).toEqual(['leave']);
    expect((await reviewsFor(w, patientId, me)).map((r) => r.id)).toEqual([row.id]);
    expect(await reviewsFor(w, patientId, w.other.cookie)).toEqual([]);
    expect(refusal(await endRaw(w, row.id, leave, w.other.cookie))).toEqual([404, 'not_found']);
    const assistant = await w.member('assistant');
    expect(refusal(await reviewsRaw(w, '', assistant.cookie))).toEqual([403, 'forbidden']);
    const branchId = w.money.second;
    const there = await activeMember(w.world, w.clinic, [{ role: 'accountant', branchId }]);
    expect((await reviewsNow(w, '', there.cookie)).rows).toEqual([]);
    const other = await reviewsRaw(w, `?branchId=${w.clinic.branchId}`, there.cookie);
    expect(refusal(other)).toEqual([403, 'branch_not_held']);
    expect((await endRaw(w, row.id, leave, there.cookie)).statusCode).toBe(404);
  });

  it('is one row of the read log a day for each patient, and names nobody to support', async () => {
    const { patientId, row } = await veneer();
    const cookie = (await w.member('accountant')).cookie;
    await reviewsNow(w, '', cookie);
    await reviewsNow(w, '', cookie);
    const views = (await auditOf(tenantId(), 'dental.chart_viewed')).filter(
      (v) => v.targetId === patientId && (v.data as { part?: string }).part === 'reviews',
    );
    // The accountant of the clinic read it to find the row.
    expect(new Set(views.map((v) => v.actorId)).size).toBe(views.length);
    expect(views).toHaveLength(2);
    const { tab } = await supportTabOn(w.world, w.clinic);
    const theirs = (await reviewsNow(w, '', tab)).rows.find((r) => r.id === row.id);
    expect(theirs).toMatchObject({ patient: { name: null }, allowed: [] });
    expect((await endRaw(w, row.id, leave, tab)).statusCode).toBe(403);
  });

  it('is read without the pack, where nothing can be ended', async () => {
    const { patientId, row } = await veneer();
    await dentalPack(w, false);
    try {
      expect(await reviewsFor(w, patientId)).toMatchObject([{ id: row.id, allowed: [] }]);
      expect(refusal(await endRaw(w, row.id, leave))).toEqual([403, 'feature_unavailable']);
    } finally {
      await dentalPack(w, true);
    }
  });
});

const leave = { how: 'leave', reason: 'هدية للمريض' };
const charge = (serviceId: string, price: string, currency = 'SYP') => ({
  ...{ how: 'charge', serviceId, price, currency },
});

describe('charged', () => {
  it('at the price agreed, on the visit’s draft, for the dentist who did it', async () => {
    const { row, plan, patientId, work, record } = await voidedRoot();
    const body = { ...charge(w.service.root_molar, '300000'), commandId: randomUUID() };
    const done = await ended(w, row.id, body, w.desk.cookie);
    expect(done).toMatchObject({
      ended: { how: 'charge', byName: expect.any(String) as unknown },
      ...{ reduction: null, receipt: null },
      invoice: { state: 'draft', doctor: { memberId: w.dentist.membershipId } },
    });
    expect(linesOf(done.invoice ?? undefined)).toEqual([
      [w.service.root_molar, 1, '300000', 'plan'],
    ]);
    expect((await planNow(w, me, patientId, plan.id)).items[0]).toMatchObject({
      ...{ state: 'done', charged: { invoiceId: done.invoice?.id, by: 'visit' } },
    });
    expect((await doneRows(work.visitId)).map((d) => d.how)).toEqual(['added']);
    expect(await reviewsFor(w, patientId)).toEqual([]);
    const [log] = (await auditOf(tenantId(), 'dental.review_ended')).slice(-1);
    expect(log).toMatchObject({
      targetId: row.id,
      data: { patientId, cause: 'not_charged', how: 'charge', invoiceId: done.invoice?.id },
    });
    expect(JSON.stringify(log?.data)).not.toContain('300000');
    // The same command answers the same; another finds it ended, and by whom.
    const again = await ended(w, row.id, body, w.desk.cookie);
    expect(again.invoice?.id).toBe(done.invoice?.id);
    expect(await chargeRows(tenantId(), itemOf(plan))).toHaveLength(2);
    const late = await endRaw(w, row.id, leave);
    expect(refusal(late)).toEqual([409, 'ended']);
    expect(figures(late)).toMatchObject({ reviewEnded: done.ended });
    // Taken back while it is a draft, it leaves it as any other.
    expect(await work.undo(record, 36)).toMatchObject([{ how: 'line_removed' }]);
  });

  it('below the price it is a discount under the clinic’s limit, above it a higher price', async () => {
    const [low, high] = [await voidedRoot(), await voidedRoot()];
    const tooLow = await endRaw(
      w,
      low.row.id,
      charge(w.service.root_molar, '269999'),
      w.desk.cookie,
    );
    expect(refusal(tooLow)).toEqual([403, 'discount_above_limit']);
    expect(figures(tooLow)['limitPct']).toBe('10');
    const less = await ended(w, low.row.id, charge(w.service.root_molar, '270000'), w.desk.cookie);
    expect(less.invoice?.lines).toMatchObject([
      { unitPrice: syp('300000'), total: syp('270000'), treatment: 'chair' },
    ]);
    const more = await ended(w, high.row.id, charge(w.service.root_molar, '320000'));
    expect(more.invoice?.lines).toMatchObject([{ unitPrice: syp('320000'), total: syp('320000') }]);
  });

  it('as a treatment of the list that nothing priced fitted; one without a price is refused', async () => {
    const { row, work } = await veneer();
    const gone = await endRaw(w, row.id, charge(randomUUID(), '1000'));
    expect(refusal(gone)).toEqual([400, 'validation_failed', 'no_price']);
    // The price was typed in the currency the row was read with; the service has another by now.
    const old = await endRaw(w, row.id, charge(w.service.crown_zirconia, '15000'));
    expect(refusal(old)).toEqual([409, 'stale']);
    const done = await ended(w, row.id, charge(w.service.crown_zirconia, '15000', 'USD'));
    expect(linesOf(done.invoice ?? undefined)).toEqual([
      [w.service.crown_zirconia, 1, '15000', 'chair'],
    ]);
    expect(await doneRows(work.visitId)).toMatchObject([
      { how: 'added', serviceId: w.service.crown_zirconia },
    ]);
    expect(await reviewsOf(work.visitId)).toEqual([['no_price', 1, 'charge']]);
  });
});

describe('reduced', () => {
  it('its invoice asks for nothing more, and what was paid goes to the credit', async () => {
    const { row, inv, record, plan, patientId, work } = await takenBack({ paid: '100000' });
    expect(refusal(await endRaw(w, row.id, charge(w.service.root_molar, '1')))).toEqual([
      ...[403, 'forbidden'],
    ]);
    const body = { how: 'reduce', reason: 'لم يُنجز', excessAs: null as string | null };
    expect(refusal(await endRaw(w, row.id, body))).toEqual([409, 'stale']);
    expect(refusal(await endRaw(w, row.id, body, w.desk.cookie))).toEqual([403, 'forbidden']);
    const done = await ended(w, row.id, { ...body, excessAs: 'credit' });
    expect(done).toMatchObject({
      ended: { how: 'reduce' },
      invoice: { id: inv.id, state: 'paid', totals: { balance: syp('0') } },
      reduction: { number: 1, total: syp('300000'), excess: { as: 'credit' } },
      receipt: { id: expect.any(String) as unknown },
    });
    expect(await heldRows(record)).toEqual([]);
    // Accepted as before the work, on no invoice: done again it is charged anew.
    expect((await planNow(w, me, patientId, plan.id)).items[0]).toMatchObject({
      ...{ state: 'accepted', charged: null },
    });
    expect(await work.done(record, 36)).toMatchObject([{ how: 'added' }]);
    const all = await chargeRows(tenantId(), itemOf(plan));
    expect(all.map((c) => c.endedHow)).toEqual(['reduced', null]);
  });

  it('an agreement whose tooth is gone', async () => {
    const { patientId, record, itemId, inv } = await agreedOne(w, ROOT, SYP);
    const work = await atWork(w, patientId, w.dentist);
    await work.chair('extracted', 36, { ends: [record], reasonText: 'كُسر' });
    const row = (await reviewsFor(w, patientId)).find((r) => r.cause === 'impossible');
    await ended(w, row?.id ?? '', { how: 'reduce', reason: 'خُلع السن', excessAs: null });
    expect((await invoiceNow(w, inv.id)).totals.balance).toEqual(syp('0'));
    expect(await itemReviews(itemId)).toEqual([['impossible', 1, 'reduce']]);
  });
});

describe('left with a reason', () => {
  it('work is «دون حساب», and an invoice stays as it is', async () => {
    const [one, other] = [await veneer(), await takenBack()];
    expect(await ended(w, one.row.id, leave)).toMatchObject({
      ...{ ended: { how: 'leave' }, invoice: null, reduction: null, receipt: null },
    });
    expect((await doneRows(one.work.visitId)).map((d) => d.how)).toEqual(['free']);
    await ended(w, other.row.id, leave, w.desk.cookie);
    expect(await invoiceNow(w, other.inv.id)).toMatchObject({ state: 'issued', reductions: [] });
    const [log] = (await auditOf(tenantId(), 'dental.review_ended')).slice(-1);
    expect(JSON.stringify(log?.data)).not.toContain('هدية');
  });

  it('a tooth that is gone is not asked about again at the next command', async () => {
    const { patientId, record, itemId } = await agreedOne(w, ROOT, SYP);
    const work = await atWork(w, patientId, w.dentist);
    await work.chair('extracted', 36, { ends: [record], reasonText: 'كُسر' });
    const row = (await reviewsFor(w, patientId)).find((r) => r.cause === 'impossible');
    await ended(w, row?.id ?? '', leave);
    await work.send(add('missing', 25, 0).sent);
    expect(await itemReviews(itemId)).toEqual([['impossible', 1, 'leave']]);
  });

  it('two at one moment end it once', async () => {
    const { row } = await veneer();
    const all = await Promise.all([1, 2].map(() => endRaw(w, row.id, leave)));
    expect(all.map((r) => r.statusCode).toSorted()).toEqual([200, 409]);
  });
});
