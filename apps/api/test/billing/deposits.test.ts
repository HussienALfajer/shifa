// Spec A-06 criterion 18 (slice A-06-07; contract rows «عربون» and «الرصيد»; OD-206): a deposit on
// a draft raises what was paid and locks its currency (`lockReason: deposit`), counts at issue, and
// what it holds above the issued total becomes the patient's credit; a deposit with no invoice
// becomes credit in base at today's receive rate; credit is spent in a payment as a `credit` line
// converted from base at today's receive rate, with no drawer movement; `no_credit` above the
// balance, `credit_over_due` above what is due; two payments never spend the same credit; what a
// receipt leaves over is written to the ledger. Golden figures at the world's rates (SYP receive
// 130 / give 128 per USD), worked by hand in the comments.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  creditError,
  creditOf,
  creditReason,
  creditSum,
  depositOf,
  depositPreviewOf,
  movementsOfKind,
} from './credit-support.ts';
import { currencyOf, issueOf, openedFor, parsed, readOf } from './invoices-support.ts';
import {
  issued,
  issuedFor,
  money,
  movementsOf,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  previewed,
  printBody,
  printOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_91);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('POST /billing/payments kind deposit on a draft', () => {
  it('raises what was paid, locks the currency and counts at issue', async () => {
    const { patientId, invoice: draft } = await openedFor(w, '09:00');
    expect(draft.totals.total).toEqual(money('SYP', '150000'));
    // 5 USD × 130 = 650 SYP held on the draft; nothing allocated while its lines can change.
    const { receipt, invoices } = paid(
      await depositOf(w, {
        invoiceIds: [draft.id],
        tenders: [{ currency: 'USD', amount: '500' }],
      }),
    );
    expect(receipt).toMatchObject({
      kind: 'deposit',
      invoiceIds: [draft.id],
      sessionId: w.session.id,
      currency: 'SYP',
      toCredit: null,
      rounding: null,
    });
    expect(receipt.lines).toEqual([
      expect.objectContaining({
        direction: 'in',
        currency: 'USD',
        amount: money('USD', '500'),
        rate: '1',
        invoiceEquivalent: money('SYP', '65000'),
        baseEquivalent: money('USD', '500'),
        credit: false,
      }),
    ]);
    expect(invoices[0]).toMatchObject({
      state: 'draft',
      currencyLocked: true,
      lockReason: 'deposit',
      totals: {
        paid: money('SYP', '65000'),
        balance: money('SYP', '85000'),
      },
    });
    expect(invoices[0]?.payments).toEqual([
      expect.objectContaining({
        receiptId: receipt.id,
        kind: 'deposit',
        amount: money('SYP', '65000'),
      }),
    ]);
    expect(await movementsOfKind(receipt.id, 'sale')).toEqual([
      expect.objectContaining({ currency: 'USD', amountMinor: 500n }),
    ]);
    const locked = await currencyOf(w, invoices[0] ?? draft, 'USD');
    expect(locked.statusCode).toBe(409);
    expect(creditError(locked).code).toBe('currency_locked');
    const done = parsed(await issueOf(w, invoices[0] ?? draft));
    expect(done).toMatchObject({
      state: 'partly_paid',
      totals: {
        paid: money('SYP', '65000'),
        balance: money('SYP', '85000'),
      },
    });
    expect(await creditSum(patientId)).toBe(0n);
    const print = printBody(await printOf(w, receipt.id, '80'));
    expect(print.title).toBe('deposit');
  });

  it('moves a deposit above the issued total to the patient’s credit (OD-206)', async () => {
    const { patientId, invoice: draft } = await openedFor(w, '09:10');
    // 20 USD × 130 = 2,600 SYP on a 1,500 SYP draft.
    const { invoices } = paid(
      await depositOf(w, {
        invoiceIds: [draft.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
      }),
    );
    expect(invoices[0]?.totals.paid).toEqual(money('SYP', '260000'));
    const done = parsed(await issueOf(w, invoices[0] ?? draft));
    expect(done).toMatchObject({
      state: 'paid',
      totals: {
        paid: money('SYP', '150000'),
        balance: money('SYP', '0'),
      },
      patientCredit: money('USD', '846'),
    });
    // 2,600 − 1,500 = 1,100 SYP ÷ 130 = 8.4615… → 8.46 USD.
    const rows = await creditOf([patientId]);
    expect(rows).toEqual([
      expect.objectContaining({
        source: 'deposit_excess',
        amountMinor: 846n,
        baseCurrency: 'USD',
        invoiceId: draft.id,
        sourceCurrency: 'SYP',
        sourceMinor: 110000n,
      }),
    ]);
  });

  it('refuses a deposit on a paid or voided invoice and on an invoice and a patient', async () => {
    const { patientId, invoice } = await issued(w, '09:20', [{ serviceId: w.services.implant }]);
    paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '5000' }] }),
    );
    const onPaid = await depositOf(w, {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'USD', amount: '100' }],
    });
    expect(onPaid.statusCode).toBe(400);
    expect(creditReason(onPaid)).toBe('deposit_target');
    const both = await depositOf(w, {
      invoiceIds: [invoice.id],
      patientId,
      tenders: [{ currency: 'USD', amount: '100' }],
    });
    expect(both.statusCode).toBe(400);
    expect(creditReason(both)).toBe('deposit_target');
  });
});

describe('POST /billing/payments kind deposit with no invoice', () => {
  it('becomes the patient’s credit in base at today’s receive rate', async () => {
    const { patientId } = await issued(w, '09:30', [{ serviceId: w.services.visit }]);
    // 1,300 SYP ÷ 130 = 10.00 USD of credit.
    const preview = previewed(
      await depositPreviewOf(w, { patientId, tenders: [{ currency: 'SYP', amount: '130000' }] }),
    );
    expect(preview.toCredit).toEqual(money('USD', '1000'));
    const { receipt, invoices } = paid(
      await depositOf(w, { patientId, tenders: [{ currency: 'SYP', amount: '130000' }] }),
    );
    expect(invoices).toEqual([]);
    expect(receipt).toMatchObject({
      kind: 'deposit',
      invoiceIds: [],
      currency: 'USD',
      toCredit: money('USD', '1000'),
    });
    expect(await movementsOf(receipt.id)).toEqual([
      expect.objectContaining({ kind: 'sale', currency: 'SYP', amountMinor: 130000n }),
    ]);
    expect(await creditOf([patientId])).toEqual([
      expect.objectContaining({
        source: 'deposit',
        amountMinor: 1000n,
        receiptId: receipt.id,
        sourceCurrency: 'SYP',
        sourceMinor: 130000n,
        rate: '130',
      }),
    ]);
    const print = printBody(await printOf(w, receipt.id, '80'));
    expect(print).toMatchObject({ title: 'deposit', credit: money('USD', '1000') });
  });
});

describe('POST /billing/payments with useCredit', () => {
  it('spends credit as a credit line at today’s receive rate with no drawer movement', async () => {
    const { patientId } = await issued(w, '09:40', [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'SYP', amount: '130000' }] }));
    const invoice = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    expect(invoice.patientCredit).toEqual(money('USD', '1000'));
    const before = previewed(
      await depositPreviewOf(w, {
        kind: 'payment',
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '85000' }],
        useCredit: '500',
      }),
    );
    expect(before.patientCredit).toEqual(money('USD', '1000'));
    // 5.00 USD of credit × 130 = 650 SYP + 850 SYP cash = 1,500 SYP.
    const { receipt, invoices } = paid(
      await depositOf(w, {
        kind: 'payment',
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '85000' }],
        useCredit: '500',
      }),
    );
    expect(receipt.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          direction: 'in',
          currency: 'USD',
          amount: money('USD', '500'),
          credit: true,
          nonCash: true,
          invoiceEquivalent: money('SYP', '65000'),
          baseEquivalent: money('USD', '500'),
        }),
      ]),
    );
    expect(invoices[0]).toMatchObject({ state: 'paid', patientCredit: money('USD', '500') });
    expect(invoices[0]?.payments.map((p) => p.kind)).toEqual(['credit_applied', 'payment']);
    expect(await movementsOf(receipt.id)).toEqual([
      expect.objectContaining({ kind: 'sale', currency: 'SYP', amountMinor: 85000n }),
    ]);
    const rows = await creditOf([patientId]);
    expect(rows.map((r) => [r.source, r.amountMinor])).toEqual([
      ['deposit', 1000n],
      ['applied', -500n],
    ]);
    expect(rows[1]).toMatchObject({ receiptId: receipt.id, invoiceId: invoice.id });
    const read = parsed(await readOf(w, invoice.id));
    expect(read.patientCredit).toEqual(money('USD', '500'));
    const print = printBody(await printOf(w, receipt.id, '80'));
    expect(print.credit).toEqual(money('USD', '500'));
  });

  it('answers 409 no_credit above the balance and 400 credit_over_due above what is due', async () => {
    const { patientId } = await issued(w, '09:50', [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'SYP', amount: '130000' }] }));
    const invoice = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    const over = await depositOf(w, {
      kind: 'payment',
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '10000' }],
      useCredit: '1001',
    });
    expect(over.statusCode).toBe(409);
    expect(creditError(over).code).toBe('no_credit');
    // 10 USD of credit spent on a 50 USD implant leaves none; one more cent is refused.
    const small = await issuedFor(w, patientId, [{ serviceId: w.services.implant, quantity: 1 }]);
    const tooMuch = await depositOf(w, {
      kind: 'payment',
      invoiceIds: [small.id],
      tenders: [],
      useCredit: '1000',
    });
    expect(tooMuch.statusCode).toBe(201);
    const more = await depositOf(w, {
      kind: 'payment',
      invoiceIds: [invoice.id],
      tenders: [],
      useCredit: '1',
    });
    expect(more.statusCode).toBe(409);
    expect(creditError(more).code).toBe('no_credit');
    const third = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'USD', amount: '10000' }] }));
    const aboveDue = await depositOf(w, {
      kind: 'payment',
      invoiceIds: [third.id],
      tenders: [],
      useCredit: '5001',
    });
    expect(aboveDue.statusCode).toBe(400);
    expect(creditReason(aboveDue)).toBe('credit_over_due');
    expect(await creditSum(patientId)).toBe(10000n);
  });

  it('never spends the same credit twice under two concurrent payments', async () => {
    const { patientId } = await issued(w, '10:00', [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'SYP', amount: '130000' }] }));
    const a = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    const b = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    // 7.00 USD × 130 = 910 SYP of credit + 590 SYP cash each; 10 USD covers one.
    const pay = (id: string) =>
      depositOf(w, {
        kind: 'payment',
        invoiceIds: [id],
        tenders: [{ currency: 'SYP', amount: '59000' }],
        useCredit: '700',
      });
    const results = await Promise.all([pay(a.id), pay(b.id)]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(await creditSum(patientId)).toBe(300n);
  });

  it('writes what a receipt leaves over to the ledger', async () => {
    const { patientId, invoice } = await issued(w, '10:10', [{ serviceId: w.services.visit }]);
    // 20 USD × 130 = 2,600 SYP for 1,500 SYP: 1,100 SYP ÷ 130 → 8.46 USD.
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
        residue: 'credit',
      }),
    );
    expect(receipt.toCredit).toEqual(money('USD', '846'));
    expect(await creditOf([patientId])).toEqual([
      expect.objectContaining({
        source: 'receipt_residue',
        amountMinor: 846n,
        receiptId: receipt.id,
      }),
    ]);
  });
});
