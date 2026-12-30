// Spec B-02b criteria 17–21 (slice B-02-07): stopping treatments that are charged. The amounts are
// worked out by hand: what the preview says is what the act writes.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import {
  allocationsOfInvoice,
  auditOf,
  balanceBody,
  balanceOf,
  creditSum,
  movementsOfKind,
} from '../billing/credit-support.ts';
import { voidOf } from '../billing/invoices-support.ts';
import { openSession } from '../billing/payments-support.ts';
import { dentalPack } from '../clinical/teeth-support.ts';
import { bareMember, DAY } from '../queue/support.ts';
import {
  accountNow,
  agreed,
  atWork,
  type ChargeWorld,
  chargeRows,
  chargeWorld,
  heldRows,
  invoiceNow,
  itemOf,
  itemReviews,
  payIn,
  planOfWork,
  previewStop,
  previewStopRaw,
  scheduleOf,
  stopCharged,
  stopChargedRaw,
} from './charge-support.ts';
import { figures, planNow, refusal } from './support.ts';

let w: ChargeWorld;
let me: string;
const tenantId = () => w.clinic.clinicId;
beforeAll(async () => {
  w = await chargeWorld(2030_04_05);
  me = w.dentist.cookie;
  await openSession(w.money, w.accountant);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const CROWN = ['crown', 16, 'crown_zirconia'] as const;
const OUT = ['extracted', 38, 'extraction'] as const;
const syp = (minor: string) => ({ currency: 'SYP', minor });

/** A root canal of 300000 and an extraction of 80000, agreed: 100000 down, then 140000 twice. */
async function agreedTwo() {
  const { plan, patientId, records } = await planOfWork(w, [ROOT, OUT]);
  const [root = '', out = ''] = plan.items.map((i) => i.id);
  const [inv] = await agreed(w, plan, [root, out], [scheduleOf('SYP', '380000', '100000')]);
  if (!inv) throw new Error('no invoice');
  const now = () => planNow(w, me, patientId, plan.id);
  return { plan, patientId, records, root, out, inv, now };
}
/** What each line of an invoice holds, by its service. */
async function heldBy(invoiceId: string) {
  const inv = await invoiceNow(w, invoiceId);
  const rows = await allocationsOfInvoice(invoiceId);
  return inv.lines.map((l) =>
    rows.filter((r) => r.invoiceLineId === l.id).reduce((sum, r) => sum + r.amountMinor, 0n),
  );
}

describe('a treatment taken off its invoice (criteria 17, 19, 21)', () => {
  it('reduces it by its line, cuts the last installment and moves what it held', async () => {
    const { plan, inv, out, now, patientId } = await agreedTwo();
    await payIn(w, inv.id, 'SYP', '100000');
    const before = await previewStop(w, plan.id, [out]);
    expect(before).toMatchObject({
      parts: [
        {
          ...{ currency: 'SYP', before: syp('380000'), reduction: syp('80000') },
          ...{ after: syp('300000'), paid: syp('100000'), excess: syp('0'), left: syp('200000') },
        },
      ],
      schedule: [
        { dueDate: null, before: syp('100000'), after: syp('100000') },
        { dueDate: addDays(DAY, 30), before: syp('140000'), after: syp('140000') },
        { dueDate: addDays(DAY, 60), before: syp('140000'), after: syp('60000') },
      ],
      reduced: [{ id: out, teeth: [38], amount: syp('80000') }],
      ...{ cancelled: [], mayRefund: true },
      versions: { plan: (await now()).version, invoices: [{ id: inv.id }] },
    });
    // The preview wrote nothing.
    expect((await invoiceNow(w, inv.id)).reductions).toEqual([]);

    const held = await heldBy(inv.id);
    expect(held.reduce((a, b) => a + b, 0n)).toBe(100000n);
    const done = await stopCharged(w, plan.id, before, { itemIds: [out] });
    expect(done).toMatchObject({
      plan: null,
      desk: { id: plan.id, version: before.versions.plan + 1 },
      receipts: [],
      reductions: [{ invoiceId: inv.id, number: 1, reason: 'غيّر رأيه', total: syp('80000') }],
    });
    const after = await invoiceNow(w, inv.id);
    expect(after).toMatchObject({
      ...{ number: inv.number, issuedAt: inv.issuedAt, state: 'partly_paid' },
      totals: { total: syp('380000'), balance: syp('200000') },
      due: syp('300000'),
      plan: {
        installments: [{ amount: syp('140000') }, { amount: syp('60000') }],
      },
    });
    expect(after.lines).toHaveLength(2);
    expect(await heldBy(inv.id)).toEqual([100000n, 0n]);
    // The patient's account asks for the rest of what it comes to now.
    const card = balanceBody(await balanceOf(w.money, patientId));
    expect(card.openInvoices).toMatchObject([
      { id: inv.id, total: syp('300000'), balance: syp('200000') },
    ]);
    const plain = await now();
    expect(plain.items.map((i) => i.state)).toEqual(['accepted', 'cancelled']);
    expect(await chargeRows(tenantId(), out)).toMatchObject([{ endedHow: 'reduced', units: 1 }]);
    const [row] = (await auditOf(tenantId(), 'dental.plan_stopped')).slice(-1);
    expect(row).toMatchObject({
      targetId: plan.id,
      data: { patientId, whole: false, treatments: 1, treatmentIds: [out], invoiceIds: [inv.id] },
    });
    expect(JSON.stringify(row?.data)).not.toMatch(/80000|رأيه/);
  });

  it('what it was paid counts for the lines that stay, as a pair on the same receipt', async () => {
    const { plan, inv, root } = await agreedTwo();
    await payIn(w, inv.id, 'SYP', '60000');
    expect(await heldBy(inv.id)).toEqual([60000n, 0n]);
    await stopCharged(w, plan.id, await previewStop(w, plan.id, [root]), { itemIds: [root] });
    const rows = await allocationsOfInvoice(inv.id);
    const pair = rows.filter((r) => r.reductionId !== null);
    expect(pair.map((r) => r.amountMinor)).toEqual([-60000n, 60000n]);
    expect(new Set(rows.map((r) => r.receiptId)).size).toBe(1);
    expect(await heldBy(inv.id)).toEqual([0n, 60000n]);
    expect(await invoiceNow(w, inv.id)).toMatchObject({
      totals: { paid: syp('60000'), balance: syp('20000') },
    });
  });

  it('gives back in cash what was paid above what stays (criterion 18)', async () => {
    const { plan, inv, out } = await agreedTwo();
    await payIn(w, inv.id, 'SYP', '350000');
    const before = await previewStop(w, plan.id, [out]);
    expect(before.parts).toMatchObject([
      { after: syp('300000'), paid: syp('350000'), excess: syp('50000'), left: syp('0') },
    ]);
    const { receipts } = await stopCharged(w, plan.id, before, {
      ...{ itemIds: [out], excessAs: 'refund' },
    });
    expect(receipts).toHaveLength(1);
    const cash = await movementsOfKind(receipts[0]?.id ?? '', 'refund');
    expect(cash.map((m) => [m.currency, m.amountMinor])).toEqual([['SYP', -50000n]]);
    expect(await invoiceNow(w, inv.id)).toMatchObject({
      ...{ state: 'paid', totals: { balance: syp('0') } },
      reductions: [{ excess: { as: 'refund', amount: syp('50000') } }],
    });
    expect(await heldBy(inv.id)).toEqual([300000n, 0n]);
  });

  it('or keeps it as the patient’s credit, and nothing leaves the drawer', async () => {
    const { plan, inv, patientId } = await agreedTwo();
    await payIn(w, inv.id, 'SYP', '200000');
    const before = await previewStop(w, plan.id);
    const { receipts, reductions } = await stopCharged(w, plan.id, before, { excessAs: 'credit' });
    expect(await movementsOfKind(receipts[0]?.id ?? '', 'refund')).toEqual([]);
    expect(await creditSum(patientId)).toBeGreaterThan(0n);
    expect(reductions).toMatchObject([
      { total: syp('380000'), excess: { as: 'credit', amount: syp('200000') } },
    ]);
    expect(await invoiceNow(w, inv.id)).toMatchObject({
      state: 'paid',
      totals: { balance: syp('0') },
    });
    expect(await heldBy(inv.id)).toEqual([0n, 0n]);
  });
});

describe('a whole plan (criteria 17, 20)', () => {
  it('what is done stays, what is charged is reduced, what is not is cancelled', async () => {
    const { plan, patientId, records } = await planOfWork(w, [ROOT, CROWN, OUT]);
    const [root = '', crown = '', out = ''] = plan.items.map((i) => i.id);
    const [a, b] = await agreed(
      w,
      plan,
      [root, crown],
      [scheduleOf('SYP', '300000'), scheduleOf('USD', '15000')],
    );
    await (await atWork(w, patientId, w.dentist)).done(records[0] ?? '', 36);
    expect(refusal(await previewStopRaw(w, plan.id, [root]))).toEqual([409, 'item_done']);
    const before = await previewStop(w, plan.id);
    expect(before.parts.map((p) => [p.currency, p.reduction.minor])).toEqual([['USD', '15000']]);
    expect(before.reduced.map((i) => i.id)).toEqual([crown]);
    expect(before.cancelled).toMatchObject([{ id: out, amount: syp('80000') }]);
    await stopCharged(w, plan.id, before);
    const now = await planNow(w, me, patientId, plan.id);
    expect(now).toMatchObject({ state: 'stopped', stopped: { reason: 'غيّر رأيه' } });
    expect((await invoiceNow(w, a?.id ?? '')).reductions).toEqual([]);
    // Nothing was paid and nothing is asked for: it is settled.
    expect(await invoiceNow(w, b?.id ?? '')).toMatchObject({
      state: 'paid',
      totals: { balance: { minor: '0' } },
      plan: { installments: [] },
    });
    const { parts } = await accountNow(w, plan.id);
    expect(parts.map((p) => [p.currency, p.invoiced.minor, p.left.minor])).toEqual([
      ['SYP', '300000', '300000'],
    ]);
    const again = await previewStopRaw(w, plan.id);
    expect(refusal(again)).toEqual([409, 'plan_stopped']);
  });

  it('with nothing charged it is stopped from here too', async () => {
    const { plan, patientId } = await planOfWork(w, [ROOT]);
    const before = await previewStop(w, plan.id);
    expect(before).toMatchObject({ parts: [], schedule: [], reduced: [] });
    expect(before.versions.invoices).toEqual([]);
    const { reductions } = await stopCharged(w, plan.id, before);
    expect(reductions).toEqual([]);
    expect((await planNow(w, me, patientId, plan.id)).state).toBe('stopped');
  });

  it('work taken back after its invoice went out is over, with its review', async () => {
    const { plan, inv, root, records, patientId } = await agreedTwo();
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    await work.undo(records[0] ?? '', 36);
    await stopCharged(w, plan.id, await previewStop(w, plan.id, [root]), { itemIds: [root] });
    expect(await heldRows(records[0] ?? '')).toEqual([]);
    expect(await itemReviews(root)).toEqual([]);
    expect((await invoiceNow(w, inv.id)).totals.balance).toEqual(syp('80000'));
  });
});

describe('what is refused', () => {
  it('a payment since the preview, or an excess nobody was told of', async () => {
    const { plan, inv } = await agreedTwo();
    const before = await previewStop(w, plan.id);
    expect(refusal(await stopChargedRaw(w, plan.id, before, { excessAs: 'credit' }))).toEqual([
      ...[409, 'stale'],
    ]);
    await payIn(w, inv.id, 'SYP', '10000');
    expect(refusal(await stopChargedRaw(w, plan.id, before))).toEqual([409, 'stale']);
    const now = await previewStop(w, plan.id);
    expect(refusal(await stopChargedRaw(w, plan.id, now))).toEqual([409, 'stale']);
    expect((await invoiceNow(w, inv.id)).reductions).toEqual([]);
  });

  it('a treatment that is done, and says which', async () => {
    const { plan, patientId, records, root } = await agreedTwo();
    const before = await previewStop(w, plan.id, [root]);
    await (await atWork(w, patientId, w.dentist)).done(records[0] ?? '', 36);
    const res = await stopChargedRaw(w, plan.id, before, { itemIds: [root] });
    expect(refusal(res)).toEqual([409, 'item_done']);
    expect(figures(res)['itemIds']).toEqual([root]);
  });

  it('cash without an open drawer; the credit needs none', async () => {
    const { plan, inv } = await agreedTwo();
    await payIn(w, inv.id, 'SYP', '10000');
    const before = await previewStop(w, plan.id);
    const body = { excessAs: 'refund' };
    const none = await stopChargedRaw(w, plan.id, before, body, w.owner);
    expect(refusal(none)).toEqual([409, 'no_open_session']);
    await stopCharged(w, plan.id, before, { excessAs: 'credit' }, w.owner);
  });

  it('more cash than the member’s own drawer holds, and says how much it does', async () => {
    const { plan } = await planOfWork(w, [CROWN]);
    const [inv] = await agreed(w, plan, [itemOf(plan)], [scheduleOf('USD', '15000')]);
    // At reception’s drawer; the accountant’s own holds its float of 10000.
    await payIn(w, inv?.id ?? '', 'USD', '15000');
    const before = await previewStop(w, plan.id);
    const res = await stopChargedRaw(w, plan.id, before, { excessAs: 'refund' });
    expect(refusal(res)).toEqual([409, 'drawer_short']);
    expect(figures(res)['holds']).toEqual({ currency: 'USD', minor: '10000' });
    expect((await invoiceNow(w, inv?.id ?? '')).totals.paid.minor).toBe('15000');
  });

  it('one who may not void invoices, a plan of another clinic, a clinic without the pack', async () => {
    const { plan, root } = await agreedTwo();
    const before = await previewStop(w, plan.id);
    for (const { cookie } of [w.desk, w.dentist, await bareMember(w, 'receptionist')]) {
      expect(refusal(await previewStopRaw(w, plan.id, [], cookie))).toEqual([403, 'forbidden']);
      expect((await stopChargedRaw(w, plan.id, before, {}, cookie)).statusCode).toBe(403);
    }
    const theirs = (await w.world.clinic()).owner.cookie;
    expect([403, 404]).toContain((await previewStopRaw(w, plan.id, [], theirs)).statusCode);
    expect(refusal(await previewStopRaw(w, plan.id, [randomUUID()]))).toEqual([404, 'not_found']);
    await dentalPack(w, false);
    try {
      const off = await previewStopRaw(w, plan.id, [root]);
      expect(refusal(off)).toEqual([403, 'feature_unavailable']);
    } finally {
      await dentalPack(w, true);
    }
  });

  it('voiding an invoice that was reduced (OD: its history stays)', async () => {
    const { plan, inv, out } = await agreedTwo();
    await stopCharged(w, plan.id, await previewStop(w, plan.id, [out]), { itemIds: [out] });
    const now = await invoiceNow(w, inv.id);
    const res = await voidOf(w.money, now, { reopenWithLines: false });
    expect(refusal(res)).toEqual([409, 'has_reductions']);
  });
});

describe('the same command again', () => {
  it('answers what it wrote and writes nothing more', async () => {
    const { plan, inv, out } = await agreedTwo();
    await payIn(w, inv.id, 'SYP', '350000');
    const before = await previewStop(w, plan.id, [out]);
    const body = { commandId: randomUUID(), itemIds: [out], excessAs: 'refund' };
    const first = await stopCharged(w, plan.id, before, body);
    const again = await stopCharged(w, plan.id, before, body);
    expect(again.reductions).toEqual(first.reductions);
    expect(again.receipts.map((r) => r.id)).toEqual(first.receipts.map((r) => r.id));
    expect((await invoiceNow(w, inv.id)).reductions).toHaveLength(1);
    const other = await stopChargedRaw(w, plan.id, before, { ...body, reason: 'سبب آخر' });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
    const theirs = await stopChargedRaw(w, plan.id, before, body, w.owner);
    expect(refusal(theirs)).toEqual([409, 'command_id_taken']);
  });

  it('two of them at one moment stop it once', async () => {
    const { plan, inv } = await agreedTwo();
    const before = await previewStop(w, plan.id);
    const all = await Promise.all([1, 2].map(() => stopChargedRaw(w, plan.id, before)));
    expect(all.map((r) => r.statusCode).toSorted()).toEqual([200, 409]);
    expect((await invoiceNow(w, inv.id)).reductions).toHaveLength(1);
    expect(itemOf(plan)).toBeDefined();
  });
});
