// Spec A-06 criteria 20, 44 and 13 (slice A-06-07; contract rows «استرداد» `refundFull`,
// `refundLine`, `refundShort`, `refundDenied`, «إلغاء فاتورة مدفوعة» `voidPaid`; OD-205). Golden
// figures at the world's rates (SYP receive 130 / give 128 per USD; cash unit SYP 10): a 1,500 SYP
// visit paid with 10 USD + 300 SYP and 100 SYP change was paid 10.00 + 2.31 − 0.78 = 11.53 USD net
// of change, 10 USD and 200 SYP per original currency. A refund gives back at today's give rates
// rounded down to cash units; what was paid falls and is owed again; allocations go negative; a
// refund to credit needs no session; the patient's credit is given back in cash; the drawer's
// shortfall is named with SYP offered; the void of a paid invoice goes through after the refund.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { activeMember } from '../team/support.ts';
import {
  allocationsOfInvoice,
  auditOf,
  creditError,
  creditOf,
  creditReason,
  creditSum,
  depositOf,
  movementsOfKind,
  refunded,
  refundOf,
  refundPreviewed,
  refundPreviewOf,
} from './credit-support.ts';
import { invoiceError, voided, voidOf } from './invoices-support.ts';
import {
  issued,
  issuedFor,
  money,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  printBody,
  printOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_92);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** The golden visit: 10 USD + 300 SYP for 1,500 SYP, 100 SYP change. */
async function goldenPaid(time: string) {
  const { patientId, invoice } = await issued(w, time, [{ serviceId: w.services.visit }]);
  const { receipt, invoices } = paid(
    await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [
        { currency: 'USD', amount: '1000' },
        { currency: 'SYP', amount: '30000' },
      ],
      changeCurrencies: ['SYP'],
    }),
  );
  // The invoice as the payment left it (its version moved on).
  return { patientId, invoice: invoices[0] ?? invoice, receipt };
}

describe('POST /billing/refunds: sessions and permissions', () => {
  it('answers 409 no_open_session to cash, 403 without billing.refund and 404 elsewhere', async () => {
    const { invoice } = await goldenPaid('09:00');
    const none = await refundOf(w, { invoiceId: invoice.id });
    expect(none.statusCode).toBe(409);
    expect(creditError(none).code).toBe('no_open_session');
    await openSession(w, w.accountant);
    const desk = await refundOf(w, { invoiceId: invoice.id }, w.desk.cookie);
    expect(desk.statusCode).toBe(403);
    const elsewhere = await activeMember(w.day.world, w.day.clinic, [
      { role: 'accountant', branchId: w.second },
    ]);
    expect((await refundPreviewOf(w, { invoiceId: invoice.id }, elsewhere.cookie)).statusCode).toBe(
      404,
    );
    expect((await refundOf(w, { invoiceId: invoice.id }, w.foreign.owner.cookie)).statusCode).toBe(
      404,
    );
  });
});

describe('POST /billing/refunds/preview and /billing/refunds: the cap (criterion 20, gap 22)', () => {
  it('caps at what was paid net of change and defaults to the original currencies', async () => {
    const { receipt } = await goldenPaid('09:10');
    const preview = refundPreviewed(await refundPreviewOf(w, { receiptId: receipt.id }));
    expect(preview.cap.base).toEqual(money('USD', '1153'));
    expect(preview.cap.perCurrency).toEqual(
      expect.arrayContaining([money('USD', '1000'), money('SYP', '20000')]),
    );
    expect(preview.cap.perCurrency).toHaveLength(2);
    // 10 USD back as it came; 1.53 USD left × 128 = 195.84 SYP → 190 SYP down to the cash unit.
    expect(preview.lines).toEqual([
      expect.objectContaining({
        direction: 'out',
        currency: 'USD',
        amount: money('USD', '1000'),
        rateKind: 'give',
        baseEquivalent: money('USD', '1000'),
        credit: false,
      }),
      expect.objectContaining({
        direction: 'out',
        currency: 'SYP',
        amount: money('SYP', '19000'),
        rate: '128',
        rateKind: 'give',
        how: 'nearest_unit',
      }),
    ]);
    expect(preview).toMatchObject({ to: 'cash', toCredit: null, drawerShort: [], sypOffer: null });
  });

  it('answers 409 refund_exceeds_paid with the cap and writes nothing', async () => {
    const { receipt } = await goldenPaid('09:20');
    // 10 USD + 200 SYP ÷ 128 = 1.56 USD: 11.56 USD is over 11.53.
    const res = await refundOf(w, {
      receiptId: receipt.id,
      lines: [
        { currency: 'USD', amount: '1000' },
        { currency: 'SYP', amount: '20000' },
      ],
    });
    expect(res.statusCode).toBe(409);
    expect(creditError(res)).toMatchObject({
      code: 'refund_exceeds_paid',
      cap: { base: money('USD', '1153') },
    });
    const twice = await refundOf(w, {
      receiptId: receipt.id,
      lines: [
        { currency: 'USD', amount: '500' },
        { currency: 'USD', amount: '500' },
      ],
    });
    expect(twice.statusCode).toBe(400);
    expect(creditReason(twice)).toBe('refund_currency');
  });

  it('refuses a receipt of two invoices as the target (refund_target)', async () => {
    const { patientId, invoice: a } = await issued(w, '09:30', [{ serviceId: w.services.implant }]);
    const b = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [a.id, b.id],
        tenders: [{ currency: 'USD', amount: '10000' }],
      }),
    );
    const res = await refundPreviewOf(w, { receiptId: receipt.id });
    expect(res.statusCode).toBe(400);
    expect(creditReason(res)).toBe('refund_target');
  });
});

describe('POST /billing/refunds to cash (criterion 44, OD-205)', () => {
  it('gives it all back, moves the state back, owes it again and then voids', async () => {
    const { invoice, receipt } = await goldenPaid('09:40');
    const blocked = await voidOf(w, invoice, {});
    expect(blocked.statusCode).toBe(409);
    expect(invoiceError(blocked).code).toBe('has_payments');
    const body = { receiptId: receipt.id, note: 'سبب الاسترداد', commandId: randomUUID() };
    const first = refunded(await refundOf(w, body));
    expect(first.receipt).toMatchObject({
      kind: 'refund',
      refundsReceiptId: receipt.id,
      reasonCode: 'patient_request',
      invoiceIds: [invoice.id],
    });
    expect(first.receipt.lines.map((l) => [l.direction, l.amount])).toEqual([
      ['out', money('USD', '1000')],
      ['out', money('SYP', '19000')],
    ]);
    expect(first.invoice).toMatchObject({
      state: 'issued',
      totals: {
        paid: money('SYP', '0'),
        balance: money('SYP', '150000'),
      },
    });
    expect(first.invoice?.payments.map((p) => p.kind)).toEqual(['payment', 'refund']);
    expect(
      (await movementsOfKind(first.receipt.id, 'refund')).map((m) => [m.currency, m.amountMinor]),
    ).toEqual([
      ['SYP', -19000n],
      ['USD', -1000n],
    ]);
    expect((await allocationsOfInvoice(invoice.id)).map((a) => a.amountMinor)).toEqual([
      150000n,
      -150000n,
    ]);
    const replay = refunded(await refundOf(w, body));
    expect(replay.receipt).toEqual(first.receipt);
    const rows = (await auditOf(w.day.clinic.clinicId, 'billing.refund_issued')).filter(
      (r) => r.targetId === first.receipt.id,
    );
    expect(rows.map((r) => r.data)).toEqual([{ reasonCode: 'patient_request', to: 'cash' }]);
    expect(JSON.stringify(rows)).not.toContain('سبب');
    const print = printBody(await printOf(w, first.receipt.id, '80', w.accountant.cookie));
    expect(print).toMatchObject({ title: 'refund', reasonCode: 'patient_request' });
    const again = await refundOf(w, {
      receiptId: receipt.id,
      lines: [{ currency: 'USD', amount: '1' }],
    });
    expect(again.statusCode).toBe(409);
    expect(creditError(again).code).toBe('refund_exceeds_paid');
    const done = voided(await voidOf(w, first.invoice ?? invoice, {}));
    expect(done.invoice.state).toBe('voided');
  });

  it('gives part back: what was paid falls in proportion and the rest is owed', async () => {
    const { invoice } = await goldenPaid('09:50');
    // 5 USD of 11.53: 150,000 × 500 ÷ 1,153 = 65,047.7 → 650.48 SYP back off what was paid.
    const { invoice: after } = refunded(
      await refundOf(w, { invoiceId: invoice.id, lines: [{ currency: 'USD', amount: '500' }] }),
    );
    expect(after).toMatchObject({
      state: 'partly_paid',
      totals: {
        paid: money('SYP', '84952'),
        balance: money('SYP', '65048'),
      },
    });
    expect((await allocationsOfInvoice(invoice.id)).map((a) => a.amountMinor)).toEqual([
      150000n,
      -65048n,
    ]);
    const over = await refundOf(w, {
      invoiceId: invoice.id,
      lines: [{ currency: 'USD', amount: '700' }],
    });
    expect(over.statusCode).toBe(409);
    expect(creditError(over).cap?.base).toEqual(money('USD', '653'));
  });

  it('names the currencies the drawer cannot cover and offers SYP (gap 24)', async () => {
    const { invoice } = await issued(w, '10:00', [{ serviceId: w.services.implant, quantity: 8 }]);
    paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '40000' }] }),
    );
    // The accountant's drawer holds 100 USD; 400 USD × 128 = 51,200 SYP offered.
    const preview = refundPreviewed(await refundPreviewOf(w, { invoiceId: invoice.id }));
    expect(preview.drawerShort).toContain('USD');
    expect(preview.sypOffer).toEqual(money('SYP', '5120000'));
  });
});

describe('POST /billing/refunds to credit and out of credit (gap 23)', () => {
  it('keeps the refund as credit with no session, no lines and no drawer movement', async () => {
    const { patientId, invoice, receipt } = await goldenPaid('10:10');
    const { receipt: back, invoice: after } = refunded(
      await refundOf(w, { receiptId: receipt.id, to: 'credit' }),
    );
    expect(back).toMatchObject({
      kind: 'refund',
      sessionId: null,
      lines: [],
      toCredit: money('USD', '1153'),
    });
    expect(after?.state).toBe('issued');
    expect(await movementsOfKind(back.id, 'refund')).toEqual([]);
    expect(await creditOf([patientId])).toEqual([
      expect.objectContaining({
        source: 'refund_to_credit',
        amountMinor: 1153n,
        receiptId: back.id,
        invoiceId: invoice.id,
      }),
    ]);
    expect(voided(await voidOf(w, after ?? invoice, {})).invoice.state).toBe('voided');
  });

  it('gives the patient’s credit back in cash within the balance', async () => {
    const { patientId } = await issued(w, '10:20', [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'SYP', amount: '130000' }] }));
    const preview = refundPreviewed(await refundPreviewOf(w, { patientId }));
    expect(preview.cap.base).toEqual(money('USD', '1000'));
    const toCredit = await refundOf(w, { patientId, to: 'credit' });
    expect(toCredit.statusCode).toBe(400);
    expect(creditReason(toCredit)).toBe('refund_target');
    // 10 USD × 128 = 1,280 SYP.
    const { receipt, invoice } = refunded(
      await refundOf(w, { patientId, lines: [{ currency: 'SYP', amount: '128000' }] }),
    );
    expect(invoice).toBeNull();
    expect(receipt).toMatchObject({ kind: 'refund', invoiceIds: [] });
    expect(await creditSum(patientId)).toBe(0n);
    expect((await creditOf([patientId])).map((r) => [r.source, r.amountMinor])).toEqual([
      ['deposit', 1000n],
      ['refunded', -1000n],
    ]);
  });
});
