// What a receipt is worth, when it was taken and what its page must not hide (spec A-12 criteria 4,
// 9, 14, edge cases; slice A-12-02), worked out by hand: change in the receipt's own currency, a
// receipt taken offline on the last day of a month and uploaded in the next, and receipts whose
// allocations are gone. Receive rates SYP 130, TRY 40 per USD, give 128 and 39.5.
import { Logger } from '@nestjs/common';
import { billingCommand, paymentAllocation, receipt as receiptTable } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { monthSpan, shiftMonth } from '../../src/modules/reports/periods.ts';
import { refunded, refundOf } from '../billing/credit-support.ts';
import {
  issued,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  setKey,
} from '../billing/payments-support.ts';
import { at, DAY } from '../queue/support.ts';
import {
  type Asked,
  allRows,
  figure,
  figures,
  reportOf,
  rewritten,
  table,
} from './reports-support.ts';

const TODAY = { period: 'today', currency: 'USD' };
let w: PaymentWorld;
let who: Asked;

/** An invoice of 1,500 SYP paid whole by `tender`, with its change in SYP. */
async function paidInSyp(time: string, tender: { currency: string; amount: string }) {
  const { invoice } = await issued(w, time, [{ serviceId: w.services.visit }]);
  const { receipt } = paid(
    await payOf(w, { invoiceIds: [invoice.id], tenders: [tender], changeCurrencies: ['SYP'] }),
  );
  return { invoice, receipt };
}

beforeAll(async () => {
  w = await paymentWorld(2027_12_07);
  who = { app: w.day.world.app, cookie: w.owner };
  await setKey(w, w.accountant, 'billing.refund', true);
  await openSession(w, w.accountant);
}, 240_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('change in the receipt’s own currency', () => {
  it('collects what was issued and gains nothing, whatever was tendered', async () => {
    // 2,000 SYP and 500 back; 20 USD (2,600 SYP) and 1,100 back.
    const own = await paidInSyp('09:00', { currency: 'SYP', amount: '200000' });
    const other = await paidInSyp('09:10', { currency: 'USD', amount: '2000' });
    expect(
      [own, other].map((x) => x.receipt.lines.map((l) => [l.direction, l.amount.minor])),
    ).toEqual([
      [
        ['in', '200000'],
        ['out', '50000'],
      ],
      [
        ['in', '2000'],
        ['out', '110000'],
      ],
    ]);
    // Each invoice: 150,000 ÷ 130 = 1,154 cents.
    const r = await reportOf(who, 'revenue', TODAY);
    expect(figures(r)).toMatchObject({ issued: '2308', collected: '2308', received: '2308' });
    expect(r.reconciliation).toMatchObject({ rounding: { minor: '0' }, ok: true });
    expect(figures(await reportOf(who, 'rounding', TODAY))).toEqual({
      rounding: '0',
      rateGain: '0',
    });
  });
});

describe('a receipt taken offline', () => {
  it('belongs to the moment the desk took it, not to its upload', async () => {
    const last = shiftMonth(DAY.slice(0, 7), -1);
    const { to } = monthSpan(last);
    const taken = at(to, '20:00');
    const { receipt } = await paidInSyp('09:20', { currency: 'SYP', amount: '150000' });
    // Uploaded the next morning, on the 1st.
    await rewritten(async (tx) => {
      const [row] = await tx
        .update(receiptTable)
        .set({ offline: true, createdAt: new Date(at(`${DAY.slice(0, 7)}-01`, '08:00')) })
        .where(eq(receiptTable.id, receipt.id))
        .returning({ commandId: receiptTable.commandId });
      await tx
        .update(billingCommand)
        .set({ deviceTime: new Date(taken) })
        .where(eq(billingCommand.id, row?.commandId ?? ''));
    });
    const before = { period: 'last_month', currency: 'USD' };
    const r = await reportOf(who, 'revenue', { ...before, groupBy: 'day' });
    expect(table(r)).toMatchObject({ [to]: { collected: '1154', received: '1154' } });
    const rows = await allRows(who, 'revenue', { ...before, rowsKey: 'received' });
    expect(rows.items.map((x) => x.at)).toEqual([taken]);
    const first = `${DAY.slice(0, 7)}-01`;
    const next = await reportOf(who, 'revenue', { from: first, to: first, currency: 'USD' });
    expect(figures(next)).toMatchObject({ collected: '0', received: '0' });
    expect(figure(next, 'collected').previous).toEqual({
      money: { currency: 'USD', minor: '1154' },
    });
  });

  it('a device ahead of the server counts as the server’s moment', async () => {
    const { receipt } = await paidInSyp('09:30', { currency: 'SYP', amount: '150000' });
    const uploaded = at(DAY, '08:30');
    await rewritten(async (tx) => {
      const [row] = await tx
        .update(receiptTable)
        .set({ offline: true, createdAt: new Date(uploaded) })
        .where(eq(receiptTable.id, receipt.id))
        .returning({ commandId: receiptTable.commandId });
      await tx
        .update(billingCommand)
        .set({ deviceTime: new Date(at(DAY, '23:30')) })
        .where(eq(billingCommand.id, row?.commandId ?? ''));
    });
    const rows = await allRows(who, 'revenue', { ...TODAY, rowsKey: 'received' });
    expect(rows.items.map((x) => x.at)).toContain(uploaded);
  });
});

describe('what does not add up', () => {
  it('shows as the difference and is logged, a payment’s and a refund’s', async () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { invoice, receipt } = await paidInSyp('09:40', { currency: 'SYP', amount: '150000' });
    const back = refunded(
      await refundOf(w, { invoiceId: invoice.id, lines: [{ currency: 'SYP', amount: '13000' }] }),
    ).receipt;
    expect((await reportOf(who, 'revenue', TODAY)).reconciliation?.ok).toBe(true);
    expect(error).not.toHaveBeenCalled();
    const without = (id: string) =>
      rewritten((tx) => tx.delete(paymentAllocation).where(eq(paymentAllocation.receiptId, id)));
    await without(back.id);
    const one = await reportOf(who, 'revenue', TODAY);
    // 130 SYP ÷ 128 (a refund goes out at the give rate): given back, and taken from no line.
    expect(one.reconciliation).toMatchObject({ difference: { minor: '-102' }, ok: false });
    await without(receipt.id);
    const both = await reportOf(who, 'revenue', TODAY);
    expect(both.reconciliation).toMatchObject({ difference: { minor: '1052' }, ok: false });
    expect(error).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(error.mock.calls)).not.toMatch(/1052|minor/);
    error.mockRestore();
  });
});
