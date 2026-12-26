// Audit BIL-7 and BIL-8 (spec A-06 criteria 14, 20; A-12 criteria 3, 9, 14): what a rate entered or
// moved between two writes leaves in the books. A draft opened before the day's rate takes its base
// total when it is issued; a refund after the pound fell keeps an exchange difference, never a
// rounding, and the revenue report still adds up.
import { exchangeRate } from '@shifa/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { figures, reportOf, rewritten } from '../reports/reports-support.ts';
import { post } from '../scheduling/support.ts';
import { refunded, refundOf } from './credit-support.ts';
import { issueOf, openedFor, parsed } from './invoices-support.ts';
import {
  issued,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_264);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('a refund after the pound fell (BIL-8)', () => {
  it('stores what it kept as an exchange difference and the reports say so', async () => {
    const { app } = w.day.world;
    const who = { app, cookie: w.owner };
    const today = { period: 'today', currency: 'USD' };
    const { invoice } = await issued(w, '09:00', [{ serviceId: w.services.visit }]);
    const tenders = [{ currency: 'SYP', amount: '150000' }];
    paid(await payOf(w, { invoiceIds: [invoice.id], tenders }));
    const rate = await post(
      app,
      '/billing/rates',
      {
        currency: 'SYP',
        scope: 'clinic',
        receive: '260',
        give: '256',
        confirmLargeChange: true,
        reason: 'قفزة في السوق',
      },
      w.owner,
    );
    expect(rate.statusCode).toBe(201);
    await openSession(w, w.accountant);
    const { receipt, invoice: after } = refunded(await refundOf(w, { invoiceId: invoice.id }));
    // 1,500.00 SYP back, worth 5.86 USD of the 11.54 it was paid: the 5.68 is no rounding.
    expect(receipt.lines.map((l) => l.amount)).toEqual([{ currency: 'SYP', minor: '150000' }]);
    expect(receipt.rounding).toBeNull();
    expect(after).toMatchObject({ state: 'issued', totals: { paid: { minor: '0' } } });
    expect(figures(await reportOf(who, 'rounding', today))).toEqual({
      rounding: '0',
      rateGain: '568',
    });
    expect((await reportOf(who, 'revenue', today)).reconciliation).toMatchObject({
      difference: { minor: '0' },
      ok: true,
    });
    // Nothing is left to give back.
    expect((await refundOf(w, { invoiceId: invoice.id })).statusCode).toBe(409);
  });
});

describe('a draft opened before its currency has a rate (BIL-7)', () => {
  it('takes its base total when it is issued', async () => {
    await rewritten((tx) => tx.delete(exchangeRate));
    const { invoice } = await openedFor(w, '09:20');
    expect(invoice).toMatchObject({ currency: 'SYP', totals: { baseTotal: null } });
    const rate = { currency: 'SYP', scope: 'clinic', receive: '130' };
    expect((await post(w.day.world.app, '/billing/rates', rate, w.owner)).statusCode).toBe(201);
    const issue = parsed(await issueOf(w, invoice));
    expect(issue.totals.baseTotal).toEqual({ currency: 'USD', minor: '1154' });
  });
});
