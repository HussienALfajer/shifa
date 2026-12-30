// Spec B-02b criteria 2–4, 8 (slice B-02-07): work taken back before and after its invoice is issued,
// an invoice voided with its lines opened again or not, and what happens to them at one moment.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { currencyOf, issueOf, parsed, voided, voidOf } from '../billing/invoices-support.ts';
import { payOf } from '../billing/payments-support.ts';
import { add, ask } from '../clinical/teeth-support.ts';
import {
  atWork,
  type ChargeWorld,
  chargeRows,
  chargeWorld,
  doneRows,
  heldRows,
  invoiceNow,
  invoicesOf,
  itemOf,
  linesOf,
  onlyInvoice,
  planOfWork,
  reviewsOf,
} from './charge-support.ts';
import { answerRaw, figures, item, planNow, refusal, stopRaw } from './support.ts';

let w: ChargeWorld;
let me: string;
const tenantId = () => w.clinic.clinicId;
beforeAll(async () => {
  w = await chargeWorld(2030_04_02);
  me = w.dentist.cookie;
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

/** A root canal of a plan done in a visit, and its invoice: a draft, or issued. */
async function rootDone({ issued = false } = {}) {
  const { plan, patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
  const work = await atWork(w, patientId, w.dentist);
  const record = records[0] ?? '';
  await work.done(record, 36);
  const draft = await onlyInvoice(w, work.visitId);
  const inv = issued ? parsed(await issueOf(w.money, draft)) : draft;
  const state = async () => item(await planNow(w, me, patientId, plan.id));
  return { plan, patientId, record, work, inv, state, itemId: itemOf(plan) };
}
const voidNow = async (id: string, reopenWithLines: boolean) =>
  voided(await voidOf(w.money, await invoiceNow(w, id), { reopenWithLines }));

describe('taken back while the invoice is a draft (criterion 8)', () => {
  it('its line leaves and the treatment is accepted again', async () => {
    const { record, work, inv, state, itemId } = await rootDone();
    const [undone] = await work.undo(record, 36);
    expect(undone).toEqual({
      ...{ how: 'line_removed', planItemId: itemId, invoiceId: inv.id },
      ...{ lineId: null, amount: null },
    });
    expect((await invoiceNow(w, inv.id)).lines).toEqual([]);
    expect(await state()).toMatchObject({ state: 'accepted', doneOn: null, charged: null });
    expect(await heldRows(record)).toEqual([]);
    expect(await reviewsOf(work.visitId)).toEqual([]);
  });

  it('done again it is charged once more, on one line', async () => {
    const { record, work, itemId } = await rootDone();
    await work.undo(record, 36);
    const [again] = await work.done(record, 36);
    expect(again).toMatchObject({ how: 'added', amount: { minor: '300000' } });
    expect(linesOf(await onlyInvoice(w, work.visitId))).toEqual([
      [w.service.root_molar, 1, '300000', 'plan'],
    ]);
    const rows = await chargeRows(tenantId(), itemId);
    expect(rows.map((r) => [r.endedHow, r.lineId === null])).toEqual([
      ['undone', true],
      [null, false],
    ]);
  });

  it('done and taken back in one save leaves nothing charged', async () => {
    const { plan, patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const record = records[0] ?? '';
    const done = await work.doneSent(record, 36);
    const back = { ...ask('undo', record, 36, 1), after: [done.commandId] };
    const { applied, refused } = await work.send(done, back);
    expect([refused, applied.map((a) => a.charges.map((c) => c.how))]).toEqual([
      [],
      [['added'], ['line_removed']],
    ]);
    expect((await invoicesOf(w, work.visitId)).flatMap((i) => i.lines)).toEqual([]);
    expect(item(await planNow(w, me, patientId, plan.id)).state).toBe('accepted');
  });

  it('work found recorded by mistake is taken back like it', async () => {
    const { patientId } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const charges = [{ serviceId: w.service.filling_two }];
    const one = await work.chair('filling', 24, { surfaces: ['O'], ask: true, charges });
    const [gone] = await work.charged(ask('remove', one.recordId, 24, await work.versionOf(24)));
    expect(gone).toMatchObject({ how: 'line_removed' });
    expect((await onlyInvoice(w, work.visitId)).lines).toEqual([]);
  });
});

describe('taken back after the invoice is issued (criterion 8)', () => {
  it('the invoice stays as it is and waits to be reviewed; done again it waits no more', async () => {
    const { record, work, inv, state, itemId } = await rootDone({ issued: true });
    const [undone] = await work.undo(record, 36);
    expect(undone).toMatchObject({ how: 'waits_for_review', invoiceId: inv.id });
    expect((await invoiceNow(w, inv.id)).totals).toEqual(inv.totals);
    expect(await reviewsOf(work.visitId)).toEqual([['not_done', 1, null]]);
    expect(await state()).toMatchObject({ state: 'accepted', charged: { invoiceId: inv.id } });

    const [again] = await work.done(record, 36);
    expect(again).toMatchObject({ how: 'added', invoiceId: inv.id });
    expect(await reviewsOf(work.visitId)).toEqual([['not_done', 1, 'gone']]);
    expect(await chargeRows(tenantId(), itemId)).toHaveLength(1);
    expect(await doneRows(work.visitId)).toHaveLength(1);
    expect(await invoicesOf(w, work.visitId)).toHaveLength(1);
  });

  it('what comes next goes on a new draft (criterion 4)', async () => {
    const { patientId, records } = await planOfWork(w, [
      ['root_canal', 36, 'root_molar'],
      ['extracted', 38, 'extraction'],
    ]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    const first = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
    await work.done(records[1] ?? '', 38);
    const all = await invoicesOf(w, work.visitId);
    expect(all.map((i) => [i.state, linesOf(i).map((l) => l[0])])).toEqual([
      ['issued', [w.service.root_molar]],
      ['draft', [w.service.extraction]],
    ]);
    expect(all[0]?.id).toBe(first.id);
  });

  it('a treatment on an invoice is neither stopped nor answered: the invoice is first', async () => {
    const { plan, patientId, record, work, itemId } = await rootDone({ issued: true });
    await work.undo(record, 36);
    const now = await planNow(w, me, patientId, plan.id);
    const stop = await stopRaw(w, me, now, { items: [itemId], reason: 'لا حاجة' });
    expect(refusal(stop)).toEqual([409, 'item_charged']);
    expect(figures(stop)).toMatchObject({ itemIds: [itemId] });
    const no = await answerRaw(w, me, now, [[itemId, 'no']]);
    expect(refusal(no)).toEqual([409, 'item_charged']);
  });
});

describe('an invoice voided', () => {
  it('and opened again charges the work on its new draft', async () => {
    const { inv, itemId, state, work } = await rootDone({ issued: true });
    const { replacement } = await voidNow(inv.id, true);
    expect(linesOf(replacement ?? undefined)).toEqual([
      [w.service.root_molar, 1, '300000', 'plan'],
    ]);
    const [charge] = await chargeRows(tenantId(), itemId);
    expect(charge).toMatchObject({
      invoiceId: replacement?.id,
      lineId: replacement?.lines[0]?.id,
      endedAt: null,
    });
    expect(await state()).toMatchObject({ charged: { invoiceId: replacement?.id } });
    expect(await reviewsOf(work.visitId)).toEqual([]);
  });

  it('and opened again leaves out what was taken back since', async () => {
    const { inv, record, work, state } = await rootDone({ issued: true });
    await work.undo(record, 36);
    const { replacement } = await voidNow(inv.id, true);
    expect(replacement?.lines).toEqual([]);
    expect(await state()).toMatchObject({ state: 'accepted', charged: null });
    expect(await reviewsOf(work.visitId)).toEqual([['not_done', 1, 'gone']]);
    const [again] = await work.done(record, 36);
    expect(again).toMatchObject({ how: 'added', invoiceId: replacement?.id });
  });

  it('for good leaves the work waiting for a charge', async () => {
    const { inv, itemId, record, work, state } = await rootDone({ issued: true });
    await voidNow(inv.id, false);
    expect(await reviewsOf(work.visitId)).toEqual([['not_charged', 1, null]]);
    expect(await state()).toMatchObject({ state: 'done', charged: null });
    expect((await chargeRows(tenantId(), itemId)).map((r) => r.endedHow)).toEqual(['voided']);
    // Taken back then, nothing of it waits.
    expect(await work.undo(record, 36)).toEqual([]);
    expect(await reviewsOf(work.visitId)).toEqual([['not_charged', 1, 'gone']]);
    expect(await state()).toMatchObject({ state: 'accepted' });
  });

  it('for good after the work was taken back leaves nothing', async () => {
    const { inv, record, work, state } = await rootDone({ issued: true });
    await work.undo(record, 36);
    await voidNow(inv.id, false);
    expect(await reviewsOf(work.visitId)).toEqual([['not_done', 1, 'gone']]);
    expect(await state()).toMatchObject({ state: 'accepted', charged: null });
    const [again] = await work.done(record, 36);
    expect(again).toMatchObject({ how: 'added', amount: { minor: '300000' } });
  });
});

describe('reception’s draft that holds a treatment (criterion 3)', () => {
  it('keeps its currency', async () => {
    const { inv } = await rootDone();
    const res = await currencyOf(w.money, inv, 'USD');
    expect(refusal(res)).toEqual([409, 'line_of_plan']);
  });
});

describe('at one moment', () => {
  it('a void and an undo: one waits for the other, and nothing stays charged by mistake', async () => {
    for (const reopen of [true, false, true, false]) {
      const { inv, record, work, itemId } = await rootDone({ issued: true });
      const [gone] = await Promise.all([
        voidOf(w.money, inv, { reopenWithLines: reopen }),
        work.undo(record, 36),
      ]);
      const { replacement } = voided(gone);
      // The undo may have come second, and taken the line off the new draft.
      const now = replacement && (await invoiceNow(w, replacement.id));
      expect(now?.lines ?? []).toEqual([]);
      expect((await chargeRows(tenantId(), itemId)).filter((r) => r.endedAt === null)).toEqual([]);
      const open = (await reviewsOf(work.visitId)).filter(([, , how]) => how === null);
      expect(open).toEqual([]);
    }
  }, 60_000);

  it('a payment and work that is done: both succeed', async () => {
    const { patientId, records } = await planOfWork(w, [
      ['root_canal', 36, 'root_molar'],
      ['extracted', 38, 'extraction'],
    ]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    const inv = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
    const [paid, charges] = await Promise.all([
      payOf(w.money, {
        invoiceIds: [inv.id],
        tenders: [{ currency: 'SYP', amount: '100000' }],
      }),
      work.done(records[1] ?? '', 38),
    ]);
    expect([paid.statusCode, charges.map((c) => c.how)]).toEqual([201, ['added']]);
  });

  it('two doctors who add to one patient’s two visits write two invoices', async () => {
    const { patientId, records } = await planOfWork(w, [
      ['root_canal', 36, 'root_molar'],
      ['extracted', 38, 'extraction'],
    ]);
    const [mine, theirs] = [
      await atWork(w, patientId, w.dentist),
      await atWork(w, patientId, w.other),
    ];
    const filling = add('filling', 24, 0, {
      ...{ status: 'done_here', surfaces: ['O'], ask: true },
      charges: [{ serviceId: w.service.filling_two }],
    });
    await Promise.all([mine.done(records[0] ?? '', 36), theirs.charged(filling.sent)]);
    const doctors = await Promise.all(
      [mine, theirs].map(async (v) => (await onlyInvoice(w, v.visitId)).lines[0]?.doctorMemberId),
    );
    expect(doctors).toEqual([w.dentist.membershipId, w.other.membershipId]);
  });
});

describe('a treatment that was done in another clinic (criterion 15 of B-02a)', () => {
  it('leaves the invoice, and can no longer be done here', async () => {
    const { record, work, state } = await rootDone();
    const version = await work.versionOf(36);
    const [gone] = await work.charged(ask('change', record, 36, version, { status: 'elsewhere' }));
    expect(gone).toMatchObject({ how: 'line_removed' });
    expect(await state()).toMatchObject({ state: 'impossible', charged: null });
  });
});
